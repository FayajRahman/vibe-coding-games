import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../audio/SoundEngine';
import { getEffectiveCarStats } from '../data/cars';
import {
  CameraMode,
  CarSpec,
  CarUpgrades,
  EnvironmentId,
  GameScreen,
  HudTelemetry,
  InputState,
  RunSummary,
  TimeOfDayMode,
} from '../types/game';
import {
  BuiltPlayerCar,
  BuiltTrafficCar,
  TrafficKind,
  buildPlayerCar,
  buildTrafficCar,
} from './carBuilder';
import {
  CHUNK_COUNT,
  CHUNK_LENGTH,
  EnvironmentHandles,
  LANE_X,
  ROAD_WIDTH,
  buildEnvironment,
} from './environmentBuilder';
import { ProceduralTextureSet, createProceduralTextures } from './textures';

interface TrafficEntity {
  active: boolean;
  mesh: BuiltTrafficCar;
  kind: TrafficKind;
  lane: number;
  targetLane: number;
  x: number;
  z: number;
  speedMs: number;
  laneChangeProgress: number; // 0..1
  changingLane: boolean;
  nearMissed: boolean;
}

interface CoinEntity {
  active: boolean;
  mesh: THREE.Group;
  x: number;
  z: number;
  phase: number;
}

interface Particle {
  active: boolean;
  mesh: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

export interface EngineCallbacks {
  onTelemetry: (telemetry: HudTelemetry) => void;
  onGameOver: (summary: RunSummary) => void;
}

// Reusable scratch vectors (zero per-frame GC)
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpColorC = new THREE.Color();
const _lookTarget = new THREE.Vector3();

const TRAFFIC_COLORS = [
  0x94a3b8, 0xe2e8f0, 0x334155, 0x1d4ed8, 0xb91c1c, 0x0f766e, 0xd97706, 0x475569,
];

export class RacingEngine {
  private container: HTMLElement;
  private sound: SoundEngine;
  private callbacks: EngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envMapRT: THREE.WebGLRenderTarget;
  private textures: ProceduralTextureSet;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private envHandles: EnvironmentHandles | null = null;

  private playerCar: BuiltPlayerCar | null = null;
  private currentCarSpec: CarSpec;
  private currentUpgrades: CarUpgrades;
  private currentPaintHex: string;
  private currentEnvId: EnvironmentId;
  private timeMode: TimeOfDayMode = 'dynamic';

  // Pools
  private trafficPool: TrafficEntity[] = [];
  private coinPool: CoinEntity[] = [];
  private particles: Particle[] = [];
  private coinGeo: THREE.CylinderGeometry;
  private coinRimGeo: THREE.TorusGeometry;
  private coinMat: THREE.MeshStandardMaterial;

  // State
  private screen: GameScreen = 'menu';
  private cameraMode: CameraMode = 'chase';
  private inputs: InputState = {
    accelerate: false,
    brake: false,
    left: false,
    right: false,
    nitro: false,
  };

  // Physics & Gameplay variables
  private playerX = 0;
  private playerZ = 0;
  private lateralVel = 0;
  private speedMs = 20;
  private topSpeedReachedKmh = 0;
  private nitroAmount = 100;
  private wasNitroActive = false;
  private score = 0;
  private distanceMeters = 0;
  private runCoins = 0;
  private nearMisses = 0;
  private highScore = 0;
  private cycleProgress = 0.22; // 0.22 = bright morning/day, 0.48 = sunset, 0.8 = night
  private cameraShake = 0;
  private scrapeCooldown = 0;
  private spawnTimer = 0;
  private coinSpawnTimer = 0;
  private lastHudPush = 0;
  private eventCounter = 0;
  private lastEvent: HudTelemetry['lastEvent'] = null;
  private crashTimer = 0;

  // Garage orbit controls
  private garageYaw = 0.68;
  private garagePitch = 0.24;
  private isDraggingGarage = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Loop
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    callbacks: EngineCallbacks,
    initialCar: CarSpec,
    initialUpgrades: CarUpgrades,
    initialPaintHex: string,
    initialEnv: EnvironmentId,
    initialTimeMode: TimeOfDayMode,
    highScore: number,
  ) {
    this.container = container;
    this.sound = sound;
    this.callbacks = callbacks;
    this.currentCarSpec = initialCar;
    this.currentUpgrades = initialUpgrades;
    this.currentPaintHex = initialPaintHex;
    this.currentEnvId = initialEnv;
    this.timeMode = initialTimeMode;
    this.highScore = highScore;

    this.isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x93c5fd, 0.0032);
    this.scene.fog = this.fog;

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.15, 620);
    this.camera.position.set(0, 3.8, 7.8);

    // Mandatory studio environment reflection map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envMapRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envMapRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Lighting rig (warm sun key + cool hemisphere fill)
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x334155, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.8);
    this.sunLight.position.set(35, 58, 25);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 160;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Build initial environment & player car
    this.rebuildEnvironment(this.currentEnvId);
    this.rebuildPlayerCar(this.currentCarSpec, this.currentUpgrades, this.currentPaintHex);

    // Initialize traffic pool
    const kinds: TrafficKind[] = ['sedan', 'coupe', 'suv', 'truck', 'sedan', 'coupe', 'suv', 'sedan', 'coupe', 'truck', 'sedan', 'suv', 'coupe', 'sedan'];
    for (let i = 0; i < kinds.length; i++) {
      const kind = kinds[i];
      const color = TRAFFIC_COLORS[i % TRAFFIC_COLORS.length];
      const built = buildTrafficCar(kind, color, this.textures.contactShadow);
      built.root.visible = false;
      this.scene.add(built.root);
      this.trafficPool.push({
        active: false,
        mesh: built,
        kind,
        lane: 0,
        targetLane: 0,
        x: 0,
        z: 0,
        speedMs: 25,
        laneChangeProgress: 0,
        changingLane: false,
        nearMissed: false,
      });
    }

    // Initialize coin pool
    this.coinGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 16);
    this.coinGeo.rotateX(Math.PI / 2);
    this.coinRimGeo = new THREE.TorusGeometry(0.55, 0.06, 8, 20);
    this.coinMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      metalness: 0.9,
      roughness: 0.18,
    });

    for (let i = 0; i < 28; i++) {
      const coinGroup = new THREE.Group();
      const disc = new THREE.Mesh(this.coinGeo, this.coinMat);
      const rim = new THREE.Mesh(this.coinRimGeo, this.coinMat);
      coinGroup.add(disc, rim);
      coinGroup.visible = false;
      this.scene.add(coinGroup);
      this.coinPool.push({
        active: false,
        mesh: coinGroup,
        x: 0,
        z: 0,
        phase: i * 0.4,
      });
    }

    // Initialize particle pool
    for (let i = 0; i < 140; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.particleGlow,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.particles.push({
        active: false,
        mesh: sprite,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        startScale: 0.4,
        endScale: 0.05,
      });
    }

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Events
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.applyDayNightAtmosphere(0);
    this.clock.start();
    this.scheduleNextTick();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.screen === 'garage') {
      this.isDraggingGarage = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingGarage || this.screen !== 'garage') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.garageYaw -= dx * 0.008;
    this.garagePitch = THREE.MathUtils.clamp(this.garagePitch + dy * 0.005, 0.08, 0.65);
  };

  private handlePointerUp = (): void => {
    this.isDraggingGarage = false;
  };

  public setHighScore(score: number): void {
    this.highScore = score;
  }

  public startNewRace(): void {
    this.screen = 'playing';
    this.resetRaceState();
    this.sound.startDrivingAudio();
  }

  public setScreen(screen: GameScreen): void {
    const prev = this.screen;
    this.screen = screen;

    if (screen === 'menu' || screen === 'garage') {
      this.clearRunEntities();
      this.sound.stopDrivingAudio();
      this.playerX = 0;
      this.lateralVel = 0;
      if (this.playerCar) {
        this.playerCar.root.position.set(0, 0, this.playerZ);
        this.playerCar.root.rotation.set(0, 0, 0);
        this.playerCar.bodyGroup.rotation.set(0, 0, 0);
        this.playerCar.nitroFlames.forEach((f) => (f.visible = false));
      }
      if (screen === 'garage') {
        this.garageYaw = 0.68;
        this.garagePitch = 0.22;
      }
    } else if (screen === 'playing' && (prev === 'menu' || prev === 'garage' || prev === 'gameover')) {
      this.resetRaceState();
      this.sound.startDrivingAudio();
    } else if (screen === 'playing' && prev === 'paused') {
      this.clock.getDelta();
      this.sound.startDrivingAudio();
    } else if (screen === 'paused') {
      this.sound.stopDrivingAudio();
    }
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['chase', 'far', 'hood'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    return next;
  }

  public setInputs(next: Partial<InputState>): void {
    Object.assign(this.inputs, next);
  }

  public setTimeMode(mode: TimeOfDayMode): void {
    this.timeMode = mode;
    if (mode === 'day') this.cycleProgress = 0.22;
    else if (mode === 'sunset') this.cycleProgress = 0.49;
    else if (mode === 'night') this.cycleProgress = 0.84;
  }

  public updateCarConfig(car: CarSpec, upgrades: CarUpgrades, paintHex: string): void {
    const modelChanged = car.id !== this.currentCarSpec.id;
    this.currentCarSpec = car;
    this.currentUpgrades = upgrades;
    this.currentPaintHex = paintHex;

    if (modelChanged || !this.playerCar) {
      this.rebuildPlayerCar(car, upgrades, paintHex);
    } else {
      this.playerCar.paintMaterial.color.set(paintHex);
    }
  }

  public setEnvironment(envId: EnvironmentId): void {
    if (envId === this.currentEnvId) return;
    this.currentEnvId = envId;
    this.rebuildEnvironment(envId);
  }

  private rebuildEnvironment(envId: EnvironmentId): void {
    if (this.envHandles) {
      this.envHandles.dispose();
    }
    this.envHandles = buildEnvironment(this.scene, envId, this.textures);
    // Reposition chunks around current playerZ
    const baseChunkIdx = Math.floor(-this.playerZ / CHUNK_LENGTH);
    for (let i = 0; i < this.envHandles.chunks.length; i++) {
      const chunkZ = -(baseChunkIdx + i - 1) * CHUNK_LENGTH;
      this.envHandles.chunks[i].zCenter = chunkZ;
      this.envHandles.chunks[i].group.position.z = chunkZ;
    }
  }

  private rebuildPlayerCar(car: CarSpec, upgrades: CarUpgrades, paintHex: string): void {
    if (this.playerCar) {
      this.scene.remove(this.playerCar.root);
      this.playerCar.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    }
    this.currentCarSpec = car;
    this.currentUpgrades = upgrades;
    this.currentPaintHex = paintHex;
    this.playerCar = buildPlayerCar(car, paintHex, this.textures.contactShadow);
    this.playerCar.root.position.set(this.playerX, 0, this.playerZ);
    this.scene.add(this.playerCar.root);
  }

  private clearRunEntities(): void {
    for (const t of this.trafficPool) {
      t.active = false;
      t.mesh.root.visible = false;
    }
    for (const c of this.coinPool) {
      c.active = false;
      c.mesh.visible = false;
    }
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  public resetRaceState(): void {
    this.clearRunEntities();
    this.playerX = LANE_X[1];
    this.playerZ = 0;
    this.lateralVel = 0;
    this.speedMs = 22; // ~80 km/h rolling start
    this.topSpeedReachedKmh = 80;
    this.nitroAmount = 100;
    this.wasNitroActive = false;
    this.score = 0;
    this.distanceMeters = 0;
    this.runCoins = 0;
    this.nearMisses = 0;
    this.cameraShake = 0;
    this.scrapeCooldown = 0;
    this.spawnTimer = 0.2;
    this.coinSpawnTimer = 0.4;
    this.lastEvent = null;
    this.crashTimer = 0;

    if (this.playerCar) {
      this.playerCar.root.position.set(this.playerX, 0, this.playerZ);
      this.playerCar.root.rotation.set(0, 0, 0);
      this.playerCar.bodyGroup.rotation.set(0, 0, 0);
    }

    if (this.envHandles) {
      for (let i = 0; i < this.envHandles.chunks.length; i++) {
        const zc = -(i - 1) * CHUNK_LENGTH;
        this.envHandles.chunks[i].zCenter = zc;
        this.envHandles.chunks[i].group.position.z = zc;
      }
    }

    // Seed a couple of initial traffic cars & coins downrange so road looks alive immediately
    this.spawnTrafficWave(0);
    this.spawnCoinLine(-95);
    this.pushHud(true);
  }

  private pushEvent(text: string, tone: 'cyan' | 'amber' | 'rose'): void {
    this.eventCounter += 1;
    this.lastEvent = { id: this.eventCounter, text, tone };
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    startScale: number,
    endScale: number,
    maxLife: number,
  ): void {
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.mesh.visible = true;
        p.mesh.position.set(x, y, z);
        p.mesh.scale.setScalar(startScale);
        p.mesh.material.color.setHex(colorHex);
        p.mesh.material.opacity = 0.9;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.life = 0;
        p.maxLife = maxLife;
        p.startScale = startScale;
        p.endScale = endScale;
        return;
      }
    }
  }

  private spawnTrafficWave(difficulty: number): void {
    const maxActive = Math.min(this.trafficPool.length, 6 + Math.floor(difficulty * 1.4));
    let activeCount = 0;
    for (const t of this.trafficPool) {
      if (t.active) activeCount++;
    }
    if (activeCount >= maxActive) return;

    // Pick a free entity
    const candidate = this.trafficPool.find((t) => !t.active);
    if (!candidate) return;

    const lane = Math.floor(Math.random() * LANE_X.length);
    const spawnZ = this.playerZ - (165 + Math.random() * 110);

    // Ensure no overlap in same lane AND don't block all 4 lanes within 18m of spawnZ
    let lanesBlockedNearZ = 0;
    for (const other of this.trafficPool) {
      if (!other.active) continue;
      if (other.lane === lane && Math.abs(other.z - spawnZ) < 34) {
        return;
      }
      if (Math.abs(other.z - spawnZ) < 18) {
        lanesBlockedNearZ++;
      }
    }
    if (lanesBlockedNearZ >= 3) return;

    // Lane speed stratification: left lanes faster, right lanes slower
    const baseLaneSpeed =
      lane === 0 ? 31 : lane === 1 ? 26 : lane === 2 ? 22 : 18;
    const speedVar = (Math.random() - 0.5) * 4 + difficulty * 0.7;

    candidate.active = true;
    candidate.lane = lane;
    candidate.targetLane = lane;
    candidate.changingLane = false;
    candidate.laneChangeProgress = 0;
    candidate.nearMissed = false;
    candidate.x = LANE_X[lane];
    candidate.z = spawnZ;
    candidate.speedMs = Math.max(15, baseLaneSpeed + speedVar);
    candidate.mesh.leftBlinker.visible = false;
    candidate.mesh.rightBlinker.visible = false;
    candidate.mesh.root.position.set(candidate.x, 0, candidate.z);
    candidate.mesh.root.rotation.set(0, 0, 0);
    candidate.mesh.root.visible = true;
  }

  private spawnCoinLine(customZ?: number): void {
    const lane = Math.floor(Math.random() * LANE_X.length);
    const startZ = customZ ?? this.playerZ - (140 + Math.random() * 70);
    const count = 3 + Math.floor(Math.random() * 3);

    let spawned = 0;
    for (const c of this.coinPool) {
      if (!c.active) {
        c.active = true;
        c.x = LANE_X[lane];
        c.z = startZ - spawned * 6.5;
        c.mesh.position.set(c.x, 0.85, c.z);
        c.mesh.visible = true;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private applyDayNightAtmosphere(dt: number): void {
    if (this.timeMode === 'dynamic') {
      this.cycleProgress = (this.cycleProgress + dt * 0.011) % 1; // ~90s full day-night cycle
    } else if (this.timeMode === 'day') {
      this.cycleProgress = 0.22;
    } else if (this.timeMode === 'sunset') {
      this.cycleProgress = 0.49;
    } else {
      this.cycleProgress = 0.84;
    }

    // 0.00 = Dawn, 0.25 = Noon, 0.50 = Sunset, 0.75-0.95 = Night
    const p = this.cycleProgress;
    let nightFactor = 0;
    let sunsetFactor = 0;

    if (p < 0.12) {
      sunsetFactor = 1 - p / 0.12;
      nightFactor = Math.max(0, 0.4 - p * 3.3);
    } else if (p < 0.38) {
      sunsetFactor = 0;
      nightFactor = 0;
    } else if (p < 0.56) {
      sunsetFactor = Math.sin(((p - 0.38) / 0.18) * Math.PI);
      nightFactor = Math.max(0, (p - 0.48) / 0.08) * 0.5;
    } else if (p < 0.92) {
      nightFactor = Math.min(1, 0.5 + (p - 0.56) * 4);
      sunsetFactor = Math.max(0, 1 - (p - 0.56) * 10);
    } else {
      nightFactor = 1 - (p - 0.92) / 0.08;
      sunsetFactor = (p - 0.92) / 0.08;
    }

    const envAccent =
      this.currentEnvId === 'canyon'
        ? 0xd97706
        : this.currentEnvId === 'alpine'
          ? 0x60a5fa
          : 0x38bdf8;

    // Top Sky Color
    _tmpColorA.setHex(0x1d4ed8); // Day top
    _tmpColorB.setHex(0x4c1d95); // Sunset top
    _tmpColorC.setHex(0x040711); // Night top
    _tmpColorA.lerp(_tmpColorB, sunsetFactor * 0.85);
    _tmpColorA.lerp(_tmpColorC, nightFactor);

    // Horizon Sky Color
    const horizDay = _tmpColorB.setHex(this.currentEnvId === 'canyon' ? 0xfde68a : 0xbae6fd);
    const horizSunset = new THREE.Color(0xf97316);
    const horizNight = new THREE.Color(0x0f172a);
    horizDay.lerp(horizSunset, sunsetFactor * 0.9);
    horizDay.lerp(horizNight, nightFactor);

    if (this.envHandles) {
      this.envHandles.skyDomeMat.uniforms.topColor.value.copy(_tmpColorA);
      this.envHandles.skyDomeMat.uniforms.horizonColor.value.copy(horizDay);

      // Sun & Moon positions track playerZ
      const sunAngle = (p - 0.05) * Math.PI * 2;
      const sunY = Math.sin(sunAngle) * 170;
      const sunX = Math.cos(sunAngle) * 140;
      this.envHandles.sunDisc.position.set(sunX, sunY, this.playerZ - 360);
      this.envHandles.sunDisc.visible = sunY > -15;

      this.envHandles.moonDisc.position.set(-sunX * 0.8, -sunY * 0.85, this.playerZ - 360);
      this.envHandles.moonDisc.visible = nightFactor > 0.25;

      (this.envHandles.starsPoints.material as THREE.PointsMaterial).opacity = Math.max(0, nightFactor - 0.35) * 1.4;
      this.envHandles.starsPoints.position.z = this.playerZ;
      this.envHandles.mountainsGroup.position.z = this.playerZ;

      this.envHandles.lampBulbMat.emissiveIntensity = 0.25 + nightFactor * 2.4 + sunsetFactor * 0.9;
      this.envHandles.buildingMat.emissiveIntensity = Math.max(0, nightFactor * 1.15 + sunsetFactor * 0.45);
    }

    this.fog.color.copy(horizDay);
    this.fog.density = 0.0028 + nightFactor * 0.0014;

    // Directional Sun/Moon light
    this.sunLight.intensity = Math.max(0.42, 1.95 - nightFactor * 1.45 - sunsetFactor * 0.35);
    this.sunLight.color.setHex(0xfff5dc).lerp(new THREE.Color(0xfb923c), sunsetFactor * 0.8).lerp(new THREE.Color(0x93c5fd), nightFactor);
    this.sunLight.position.set(32, 52 - nightFactor * 16, this.playerZ + 22);
    this.sunLight.target.position.set(0, 0, this.playerZ - 12);

    this.hemiLight.intensity = 0.9 - nightFactor * 0.45;
    this.hemiLight.color.setHex(envAccent).lerp(new THREE.Color(0x1e293b), nightFactor);

    // Player car headlights glow brighter at sunset/night
    if (this.playerCar) {
      const beamOpacity = Math.max(0.02, nightFactor * 0.26 + sunsetFactor * 0.1);
      for (const beam of this.playerCar.headLightBeams) {
        (beam.material as THREE.MeshBasicMaterial).opacity = beamOpacity;
      }
      this.playerCar.headLightMaterial.emissiveIntensity = 1.4 + nightFactor * 2.5;
    }
  }

  private recycleRoadChunks(): void {
    if (!this.envHandles) return;
    const behindCutoff = this.camera.position.z + CHUNK_LENGTH * 0.9;
    let minZ = Infinity;
    for (const c of this.envHandles.chunks) {
      if (c.zCenter < minZ) minZ = c.zCenter;
    }
    for (const c of this.envHandles.chunks) {
      if (c.zCenter > behindCutoff) {
        c.zCenter = minZ - CHUNK_LENGTH;
        c.group.position.z = c.zCenter;
        minZ = c.zCenter;
      }
    }
  }

  private getTimeLabel(): string {
    const p = this.cycleProgress;
    if (p < 0.12) return 'Dawn';
    if (p < 0.38) return 'Daylight';
    if (p < 0.56) return 'Golden Dusk';
    if (p < 0.92) return 'Midnight';
    return 'Dawn';
  }

  private pushHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 50) return;
    this.lastHudPush = now;

    const eff = getEffectiveCarStats(this.currentCarSpec, this.currentUpgrades);
    const speedKmh = Math.round(this.speedMs * 3.6);
    const gearStep = eff.topSpeed / 6;
    const gear = Math.min(6, Math.max(1, Math.ceil(speedKmh / gearStep)));
    const gearMin = (gear - 1) * gearStep;
    const rpmRatio = THREE.MathUtils.clamp(
      0.28 + ((speedKmh - gearMin) / Math.max(1, gearStep)) * 0.72,
      0.2,
      1.0,
    );

    const nitroActive =
      this.screen === 'playing' && this.inputs.nitro && this.nitroAmount > 1.5;

    this.callbacks.onTelemetry({
      speedKmh,
      maxSpeedKmh: eff.topSpeed,
      rpmRatio,
      gear,
      nitro: Math.round(this.nitroAmount),
      nitroActive,
      score: Math.floor(this.score),
      distanceMeters: Math.floor(this.distanceMeters),
      runCoins: this.runCoins,
      nearMisses: this.nearMisses,
      difficultyLevel: 1 + Math.floor(this.distanceMeters / 450),
      timeLabel: this.getTimeLabel(),
      timeProgress: this.cycleProgress,
      lastEvent: this.lastEvent,
    });
  }

  private updateShowcase(dt: number, elapsed: number): void {
    if (!this.playerCar) return;

    if (this.screen === 'menu') {
      // Auto-cruise gently down the highway while menu is open
      const cruiseSpeed = 16;
      this.playerZ -= cruiseSpeed * dt;
      this.playerCar.root.position.set(0, 0, this.playerZ);

      for (const w of this.playerCar.wheelSpins) {
        w.rotation.x -= (cruiseSpeed * dt) / 0.35;
      }

      const camX = Math.sin(elapsed * 0.25) * 4.2;
      const camZ = this.playerZ + 6.4;
      this.camera.position.set(camX, 2.2, camZ);
      _lookTarget.set(0, 0.85, this.playerZ - 1.5);
      this.camera.lookAt(_lookTarget);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
      this.camera.updateProjectionMatrix();
    } else if (this.screen === 'garage') {
      if (!this.isDraggingGarage) {
        this.garageYaw += dt * 0.32;
      }
      const radius = 5.6;
      const camX = Math.sin(this.garageYaw) * Math.cos(this.garagePitch) * radius;
      const camY = 0.85 + Math.sin(this.garagePitch) * radius;
      const camZ = this.playerZ + Math.cos(this.garageYaw) * Math.cos(this.garagePitch) * radius;

      this.camera.position.set(camX, camY, camZ);
      _lookTarget.set(0, 0.72, this.playerZ);
      this.camera.lookAt(_lookTarget);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    this.recycleRoadChunks();
  }

  private updateGameplay(dt: number): void {
    if (!this.playerCar) return;

    const eff = getEffectiveCarStats(this.currentCarSpec, this.currentUpgrades);
    const baseMaxMs = eff.topSpeed / 3.6;
    const nitroBoostFactor = 1.18 + (eff.nitroPower / 100) * 0.14;
    const nitroActive = this.inputs.nitro && this.nitroAmount > 1.5;

    if (nitroActive && !this.wasNitroActive) {
      this.sound.playNitroBurst();
    }
    this.wasNitroActive = nitroActive;

    const targetMaxMs = nitroActive ? baseMaxMs * nitroBoostFactor : baseMaxMs;
    const accelRate = (14 + (eff.acceleration / 100) * 20) * (nitroActive ? 1.65 : 1.0);
    const brakeRate = 24 + (eff.braking / 100) * 34;

    if (nitroActive) {
      this.nitroAmount = Math.max(0, this.nitroAmount - dt * 24);
      this.speedMs = Math.min(targetMaxMs, this.speedMs + accelRate * dt);
      this.cameraShake = Math.max(this.cameraShake, 0.06);
    } else {
      // Passive nitro regen faster at higher speeds
      const regen = 3.2 + (this.speedMs / baseMaxMs) * 3.5;
      this.nitroAmount = Math.min(100, this.nitroAmount + regen * dt);

      if (this.inputs.accelerate) {
        if (this.speedMs < baseMaxMs) {
          this.speedMs = Math.min(baseMaxMs, this.speedMs + accelRate * dt);
        } else {
          this.speedMs = THREE.MathUtils.damp(this.speedMs, baseMaxMs, 2.5, dt);
        }
      } else if (this.inputs.brake) {
        this.speedMs = Math.max(10, this.speedMs - brakeRate * dt);
      } else {
        // Gentle engine braking toward rolling cruise
        const cruiseMs = Math.max(18, baseMaxMs * 0.42);
        this.speedMs = THREE.MathUtils.damp(this.speedMs, Math.min(this.speedMs, cruiseMs), 0.75, dt);
      }
    }

    const currentKmh = this.speedMs * 3.6;
    if (currentKmh > this.topSpeedReachedKmh) {
      this.topSpeedReachedKmh = currentKmh;
    }

    // Steering physics
    const steerDir = (this.inputs.right ? 1 : 0) - (this.inputs.left ? 1 : 0);
    const maxLatSpeed = 8.5 + (eff.handling / 100) * 7.5;
    const steerResponsiveness = 7.5 + (eff.handling / 100) * 7.5;
    const targetLatVel = steerDir * maxLatSpeed * (0.65 + 0.35 * (this.speedMs / baseMaxMs));
    this.lateralVel = THREE.MathUtils.damp(this.lateralVel, targetLatVel, steerResponsiveness, dt);

    this.playerX += this.lateralVel * dt;
    this.playerZ -= this.speedMs * dt;

    // Distance & Score accumulation
    const stepDist = this.speedMs * dt;
    this.distanceMeters += stepDist;
    const speedMultiplier = 1 + (currentKmh / 150);
    this.score += stepDist * speedMultiplier * (nitroActive ? 1.5 : 1.0);

    // Guardrail collision check
    this.scrapeCooldown = Math.max(0, this.scrapeCooldown - dt);
    const roadEdge = ROAD_WIDTH * 0.5 - this.playerCar.halfWidth - 0.12;
    if (Math.abs(this.playerX) > roadEdge) {
      const sign = Math.sign(this.playerX);
      this.playerX = sign * roadEdge;
      this.lateralVel = -sign * 3.2;
      this.speedMs = Math.max(12, this.speedMs * 0.92);
      this.cameraShake = Math.max(this.cameraShake, 0.25);

      if (this.scrapeCooldown <= 0) {
        this.sound.playScrape();
        this.scrapeCooldown = 0.22;
        for (let s = 0; s < 7; s++) {
          this.spawnParticle(
            this.playerX + sign * this.playerCar.halfWidth,
            0.45,
            this.playerZ + (Math.random() - 0.5) * 1.5,
            -sign * (2 + Math.random() * 4),
            1.5 + Math.random() * 3,
            -this.speedMs * 0.4,
            0xfbbf24,
            0.35,
            0.05,
            0.35,
          );
        }
      }
    }

    // Apply player car transforms & visual animations
    this.playerCar.root.position.set(this.playerX, 0, this.playerZ);
    const steerNorm = THREE.MathUtils.clamp(this.lateralVel / maxLatSpeed, -1, 1);
    this.playerCar.root.rotation.y = -steerNorm * 0.11;

    // Suspension roll & pitch
    const targetPitch = this.inputs.brake
      ? -0.032
      : nitroActive
        ? 0.032
        : this.inputs.accelerate
          ? 0.016
          : 0;
    this.playerCar.bodyGroup.rotation.x = THREE.MathUtils.damp(
      this.playerCar.bodyGroup.rotation.x,
      targetPitch,
      8,
      dt,
    );
    this.playerCar.bodyGroup.rotation.z = THREE.MathUtils.damp(
      this.playerCar.bodyGroup.rotation.z,
      -steerNorm * 0.045,
      10,
      dt,
    );

    // Brake taillight flare
    this.playerCar.tailLightMaterial.emissiveIntensity = this.inputs.brake ? 3.8 : 1.5;

    // Front wheel steer & 4-wheel spin
    for (const pivot of this.playerCar.frontSteerPivots) {
      pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y, -steerNorm * 0.28, 12, dt);
    }
    for (const spin of this.playerCar.wheelSpins) {
      spin.rotation.x -= (this.speedMs * dt) / 0.35;
    }

    // Nitro exhaust flames + particle trail
    for (const flame of this.playerCar.nitroFlames) {
      flame.visible = nitroActive;
      if (nitroActive) {
        const flicker = 0.85 + Math.random() * 0.45;
        flame.scale.set(1, 1, flicker);
      }
    }

    if (nitroActive && Math.random() < 0.85) {
      for (const side of [-0.44, 0.44]) {
        this.spawnParticle(
          this.playerX + side,
          0.28,
          this.playerZ + 2.35,
          (Math.random() - 0.5) * 0.6,
          0.2 + Math.random() * 0.4,
          12 + Math.random() * 6,
          Math.random() > 0.35 ? 0x38bdf8 : 0xf59e0b,
          0.55,
          0.08,
          0.32,
        );
      }
    } else if (Math.abs(steerNorm) > 0.55 && currentKmh > 140 && Math.random() < 0.45) {
      // Tire smoke on sharp high-speed turns
      for (const side of [-0.85, 0.85]) {
        this.spawnParticle(
          this.playerX + side,
          0.14,
          this.playerZ + 1.45,
          (Math.random() - 0.5) * 0.8,
          0.4 + Math.random() * 0.5,
          3,
          0xcbd5e1,
          0.45,
          0.95,
          0.42,
        );
      }
    }

    // Spawners (progressive difficulty)
    const difficulty = 1 + Math.floor(this.distanceMeters / 450);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTrafficWave(difficulty);
      this.spawnTimer = Math.max(0.26, 0.88 - difficulty * 0.065) + Math.random() * 0.25;
    }

    this.coinSpawnTimer -= dt;
    if (this.coinSpawnTimer <= 0) {
      this.spawnCoinLine();
      this.coinSpawnTimer = 1.6 + Math.random() * 1.4;
    }

    // Update Traffic AI & Collision Detection
    for (const t of this.trafficPool) {
      if (!t.active) continue;

      t.z -= t.speedMs * dt;

      // Occasional lane changing at higher difficulty
      if (!t.changingLane && difficulty >= 2 && t.z < this.playerZ - 45 && t.z > this.playerZ - 160 && Math.random() < 0.004 * difficulty) {
        const dir = Math.random() > 0.5 ? 1 : -1;
        const candLane = t.lane + dir;
        if (candLane >= 0 && candLane < LANE_X.length) {
          // Check lane clear
          const blocked = this.trafficPool.some(
            (other) =>
              other !== t &&
              other.active &&
              (other.lane === candLane || other.targetLane === candLane) &&
              Math.abs(other.z - t.z) < 22,
          );
          if (!blocked) {
            t.changingLane = true;
            t.targetLane = candLane;
            t.laneChangeProgress = 0;
          }
        }
      }

      if (t.changingLane) {
        t.laneChangeProgress += dt * 0.75;
        const startX = LANE_X[t.lane];
        const endX = LANE_X[t.targetLane];
        const ease = THREE.MathUtils.smoothstep(Math.min(1, t.laneChangeProgress), 0, 1);
        t.x = THREE.MathUtils.lerp(startX, endX, ease);
        const dir = Math.sign(endX - startX);
        t.mesh.root.rotation.y = -dir * Math.sin(ease * Math.PI) * 0.14;
        const blinkOn = Math.floor(performance.now() / 180) % 2 === 0;
        t.mesh.leftBlinker.visible = dir < 0 && blinkOn;
        t.mesh.rightBlinker.visible = dir > 0 && blinkOn;

        if (t.laneChangeProgress >= 1) {
          t.lane = t.targetLane;
          t.changingLane = false;
          t.mesh.root.rotation.y = 0;
          t.mesh.leftBlinker.visible = false;
          t.mesh.rightBlinker.visible = false;
        }
      }

      t.mesh.root.position.set(t.x, 0, t.z);
      for (const w of t.mesh.wheelSpins) {
        w.rotation.x -= (t.speedMs * dt) / 0.35;
      }

      // Recycle behind camera
      if (t.z > this.playerZ + 28) {
        t.active = false;
        t.mesh.root.visible = false;
        continue;
      }

      // Collision & Near-Miss Checks
      const dx = Math.abs(this.playerX - t.x);
      const dz = Math.abs(this.playerZ - t.z);
      const hitW = this.playerCar.halfWidth + t.mesh.halfWidth - 0.16;
      const hitL = this.playerCar.halfLength + t.mesh.halfLength - 0.28;

      if (dx < hitW && dz < hitL) {
        this.triggerCrash(t);
        return;
      }

      if (!t.nearMissed && dx < hitW + 1.05 && dz < hitL + 0.6 && this.speedMs > t.speedMs + 6) {
        t.nearMissed = true;
        this.nearMisses += 1;
        this.score += 100;
        this.nitroAmount = Math.min(100, this.nitroAmount + 14);
        this.pushEvent('Near Miss! +100 · +14% Nitro', 'cyan');
        this.sound.playNearMiss();
      }
    }

    // Update Coins
    for (const c of this.coinPool) {
      if (!c.active) continue;
      c.phase += dt * 3.8;
      c.mesh.rotation.y = c.phase;
      c.mesh.position.y = 0.82 + Math.sin(c.phase * 1.5) * 0.12;

      if (c.z > this.playerZ + 18) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }

      const dx = Math.abs(this.playerX - c.x);
      const dz = Math.abs(this.playerZ - c.z);
      if (dx < 1.55 && dz < 2.2) {
        c.active = false;
        c.mesh.visible = false;
        this.runCoins += 1;
        this.score += 50;
        this.sound.playCoinPickup();
        for (let k = 0; k < 8; k++) {
          this.spawnParticle(
            c.x,
            0.9,
            c.z,
            (Math.random() - 0.5) * 5,
            1.5 + Math.random() * 4,
            -this.speedMs * 0.5 + (Math.random() - 0.5) * 4,
            0xfbbf24,
            0.42,
            0.04,
            0.38,
          );
        }
      }
    }

    // Update Audio
    const speedRatio = THREE.MathUtils.clamp(this.speedMs / baseMaxMs, 0, 1.2);
    const gearStep = eff.topSpeed / 6;
    const gear = Math.min(6, Math.max(1, Math.ceil(currentKmh / gearStep)));
    const gearMin = (gear - 1) * gearStep;
    const rpmRatio = THREE.MathUtils.clamp(
      0.28 + ((currentKmh - gearMin) / Math.max(1, gearStep)) * 0.72,
      0.2,
      1.0,
    );
    this.sound.updateDrivingAudio(
      rpmRatio,
      speedRatio,
      steerNorm,
      nitroActive,
      this.currentCarSpec.engineTone,
    );

    // Camera Follow Choreography
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.65;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.45;

    let targetCamX = this.playerX * 0.82;
    let targetCamY = 3.1;
    let targetCamZ = this.playerZ + 7.1;
    let targetFov = 62 + speedRatio * 10 + (nitroActive ? 9 : 0);
    let lookZ = this.playerZ - 18;

    if (this.cameraMode === 'far') {
      targetCamX = this.playerX * 0.72;
      targetCamY = 4.4;
      targetCamZ = this.playerZ + 9.6;
      targetFov = 65 + speedRatio * 10 + (nitroActive ? 8 : 0);
    } else if (this.cameraMode === 'hood') {
      targetCamX = this.playerX;
      targetCamY = 1.26;
      targetCamZ = this.playerZ - 0.45;
      targetFov = 70 + speedRatio * 11 + (nitroActive ? 9 : 0);
      lookZ = this.playerZ - 32;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 12, dt) + shakeX;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 12, dt) + shakeY;
    this.camera.position.z = targetCamZ;

    _lookTarget.set(this.playerX * 0.88, this.cameraMode === 'hood' ? 1.15 : 1.05, lookZ);
    this.camera.lookAt(_lookTarget);
    this.camera.rotation.z = THREE.MathUtils.damp(this.camera.rotation.z, -steerNorm * 0.035, 8, dt);

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();

    this.recycleRoadChunks();
    this.pushHud(false);
  }

  private triggerCrash(hitTraffic: TrafficEntity): void {
    this.screen = 'gameover';
    this.sound.stopDrivingAudio();
    this.sound.playCrash();
    this.cameraShake = 0.9;
    this.crashTimer = 0;

    if (this.playerCar) {
      this.playerCar.nitroFlames.forEach((f) => (f.visible = false));
      for (let i = 0; i < 28; i++) {
        this.spawnParticle(
          this.playerX + (Math.random() - 0.5) * 1.4,
          0.6 + Math.random() * 0.8,
          this.playerZ - 1.2,
          (Math.random() - 0.5) * 12,
          2 + Math.random() * 7,
          (Math.random() - 0.5) * 10,
          Math.random() > 0.4 ? 0xf97316 : 0xfef08a,
          0.65,
          0.08,
          0.7,
        );
      }
    }

    const finalScore = Math.floor(this.score);
    const isNewHigh = finalScore > this.highScore;
    if (isNewHigh) this.highScore = finalScore;

    const labelMap: Record<TrafficKind, string> = {
      sedan: 'Traffic Sedan',
      coupe: 'Sports Coupe',
      suv: 'Highway SUV',
      truck: 'Cargo Box Truck',
    };

    this.pushHud(true);
    this.callbacks.onGameOver({
      score: finalScore,
      isNewHighScore: isNewHigh,
      highScore: Math.max(this.highScore, finalScore),
      distanceMeters: Math.floor(this.distanceMeters),
      topSpeedKmh: Math.round(this.topSpeedReachedKmh),
      coinsEarned: this.runCoins,
      nearMisses: this.nearMisses,
      crashReason: `Collided with ${labelMap[hitTraffic.kind]}`,
    });
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(THREE.MathUtils.lerp(p.startScale, p.endScale, t));
      p.mesh.material.opacity = (1 - t) * 0.85;
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.screen !== 'paused') {
      this.applyDayNightAtmosphere(dt);
      this.updateParticles(dt);
    }

    if (this.screen === 'menu' || this.screen === 'garage') {
      this.updateShowcase(dt, elapsed);
    } else if (this.screen === 'playing') {
      this.updateGameplay(dt);
    } else if (this.screen === 'gameover') {
      this.crashTimer += dt;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
      if (this.playerCar && this.crashTimer < 1.2) {
        this.playerCar.root.rotation.y += dt * 0.65;
        this.playerCar.root.position.z -= Math.max(0, 12 * (1 - this.crashTimer)) * dt;
      }
      const sx = (Math.random() - 0.5) * this.cameraShake * 0.6;
      const sy = (Math.random() - 0.5) * this.cameraShake * 0.4;
      this.camera.position.x += sx;
      this.camera.position.y += sy;
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    if (this.envHandles) {
      this.envHandles.dispose();
    }
    this.textures.dispose();
    this.envMapRT.dispose();
    this.coinGeo.dispose();
    this.coinRimGeo.dispose();
    this.coinMat.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
