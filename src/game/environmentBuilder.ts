import * as THREE from 'three';
import { EnvironmentId } from '../types/game';
import { ProceduralTextureSet } from './textures';

export const ROAD_WIDTH = 14.4; // 4 lanes * 3.6m
export const LANE_X = [-5.4, -1.8, 1.8, 5.4];
export const CHUNK_LENGTH = 60;
export const CHUNK_COUNT = 8; // 480m visible highway ahead

export interface EnvironmentChunk {
  group: THREE.Group;
  zCenter: number;
}

export interface EnvironmentHandles {
  chunks: EnvironmentChunk[];
  lampBulbMat: THREE.MeshStandardMaterial;
  buildingMat: THREE.MeshStandardMaterial;
  skyDomeMat: THREE.ShaderMaterial;
  sunDisc: THREE.Mesh;
  moonDisc: THREE.Mesh;
  starsPoints: THREE.Points;
  mountainsGroup: THREE.Group;
  dispose: () => void;
}

function createTreeGroup(envId: EnvironmentId, seed: number): THREE.Group {
  const tree = new THREE.Group();
  const scale = 0.85 + (seed % 5) * 0.12;

  if (envId === 'canyon') {
    // Tall Palm Tree (curved segmented trunk + frond crown)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.9 });
    const frondMat = new THREE.MeshStandardMaterial({
      color: 0x3f7d3a,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 5.2 * scale, 7), trunkMat);
    trunk.position.y = 2.6 * scale;
    trunk.rotation.z = ((seed % 3) - 1) * 0.06;
    trunk.castShadow = true;
    tree.add(trunk);

    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 4), frondMat);
      frond.position.set(0, 5.1 * scale, 0);
      frond.rotation.y = (i * Math.PI) / 3;
      frond.rotation.x = 1.15;
      frond.translateY(1.0);
      tree.add(frond);
    }
  } else if (envId === 'alpine') {
    // Layered Pine Evergreen
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: seed % 2 === 0 ? 0x1e4d3b : 0x265c45,
      roughness: 0.8,
    });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2 * scale, 7), trunkMat);
    trunk.position.y = 1.1 * scale;
    tree.add(trunk);

    const tiers = [
      { r: 1.9, h: 2.8, y: 2.8 },
      { r: 1.45, h: 2.4, y: 4.3 },
      { r: 0.95, h: 2.0, y: 5.6 },
    ];
    for (const t of tiers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r * scale, t.h * scale, 7), foliageMat);
      cone.position.y = t.y * scale;
      cone.castShadow = true;
      tree.add(cone);
    }

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.56 * scale, 1.0 * scale, 7), snowCapMat);
    cap.position.y = 6.15 * scale;
    tree.add(cap);
  } else {
    // Urban / Boulevard Deciduous Tree
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x574133, roughness: 0.9 });
    const crownMat = new THREE.MeshStandardMaterial({
      color: seed % 2 === 0 ? 0x2f6e3e : 0x3b7d45,
      roughness: 0.78,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2.6 * scale, 7), trunkMat);
    trunk.position.y = 1.3 * scale;
    tree.add(trunk);

    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 * scale, 1), crownMat);
    crown1.position.set(0, 3.3 * scale, 0);
    crown1.castShadow = true;
    tree.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05 * scale, 1), crownMat);
    crown2.position.set(0.55 * scale, 3.8 * scale, 0.25);
    tree.add(crown2);
  }

  return tree;
}

function createStreetLight(bulbMat: THREE.MeshStandardMaterial, side: -1 | 1): THREE.Group {
  const poleGroup = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.75,
    roughness: 0.35,
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 7.2, 8), poleMat);
  shaft.position.y = 3.6;
  poleGroup.add(shaft);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.12), poleMat);
  arm.position.set(-side * 1.0, 7.1, 0);
  poleGroup.add(arm);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.32), poleMat);
  housing.position.set(-side * 1.9, 7.05, 0);
  poleGroup.add(housing);

  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.24), bulbMat);
  bulb.position.set(-side * 1.9, 6.96, 0);
  poleGroup.add(bulb);

  return poleGroup;
}

function createRoadSign(signTex: THREE.Texture, side: -1 | 1): THREE.Group {
  const signGroup = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.8,
    roughness: 0.35,
  });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.6, 8), postMat);
  post.position.y = 2.3;
  signGroup.add(post);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 1.4, 0.1),
    [
      postMat,
      postMat,
      postMat,
      postMat,
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4, metalness: 0.1 }),
      postMat,
    ],
  );
  board.position.set(-side * 0.4, 4.1, 0);
  signGroup.add(board);

  return signGroup;
}

function createCanyonMesa(seed: number): THREE.Group {
  const mesa = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: seed % 2 === 0 ? 0xa14d31 : 0x8c3f27,
    roughness: 0.92,
    metalness: 0.04,
  });
  const w = 10 + (seed % 4) * 3.5;
  const h = 8 + (seed % 5) * 4.2;
  const d = 12 + (seed % 3) * 4;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.65, h, 7), rockMat);
  base.position.y = h * 0.5;
  mesa.add(base);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, h * 0.28, d * 0.45), rockMat);
  cap.position.set(w * 0.12, h * 0.92, 0);
  mesa.add(cap);
  return mesa;
}

export function buildEnvironment(
  scene: THREE.Scene,
  envId: EnvironmentId,
  textures: ProceduralTextureSet,
): EnvironmentHandles {
  const disposables: { dispose: () => void }[] = [];

  // Shared materials
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadMap,
    roughnessMap: textures.roadRoughnessMap,
    roughness: 0.72,
    metalness: 0.08,
  });
  disposables.push(roadMat);

  const shoulderColor =
    envId === 'canyon' ? 0xb47b52 : envId === 'alpine' ? 0x2c4738 : 0x263142;
  const terrainMat = new THREE.MeshStandardMaterial({
    color: shoulderColor,
    roughness: 0.94,
    metalness: 0.02,
  });
  disposables.push(terrainMat);

  const railMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.78,
    roughness: 0.35,
  });
  disposables.push(railMat);

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.85,
  });
  disposables.push(curbMat);

  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  disposables.push(lampBulbMat);

  const buildingMat = new THREE.MeshStandardMaterial({
    map: textures.buildingAlbedo,
    emissiveMap: textures.buildingEmissive,
    emissive: new THREE.Color(0xffe8a3),
    emissiveIntensity: 0.0,
    roughness: 0.45,
    metalness: 0.25,
  });
  disposables.push(buildingMat);

  // Sky Dome Shader
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1d4ed8) },
      horizonColor: { value: new THREE.Color(0x93c5fd) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y * 1.4, 0.0, 1.0);
        gl_FragColor = vec4(mix(horizonColor, topColor, pow(h, 0.65)), 1.0);
      }
    `,
  });
  disposables.push(skyDomeMat);

  const skyGeo = new THREE.SphereGeometry(520, 24, 16);
  const skyDome = new THREE.Mesh(skyGeo, skyDomeMat);
  scene.add(skyDome);
  disposables.push(skyGeo);

  // Sun & Moon Discs
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false });
  const sunGeo = new THREE.SphereGeometry(14, 16, 16);
  const sunDisc = new THREE.Mesh(sunGeo, sunMat);
  sunDisc.position.set(120, 140, -360);
  scene.add(sunDisc);
  disposables.push(sunMat, sunGeo);

  const moonMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false });
  const moonGeo = new THREE.SphereGeometry(10, 16, 16);
  const moonDisc = new THREE.Mesh(moonGeo, moonMat);
  moonDisc.position.set(-140, 130, -360);
  scene.add(moonDisc);
  disposables.push(moonMat, moonGeo);

  // Starfield for night sky
  const starCount = 380;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.45;
    const r = 460;
    starPositions[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
    starPositions[i * 3 + 1] = Math.cos(phi) * r + 25;
    starPositions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 2.2,
    transparent: true,
    opacity: 0.0,
    fog: false,
  });
  const starsPoints = new THREE.Points(starGeo, starMat);
  scene.add(starsPoints);
  disposables.push(starGeo, starMat);

  // Distant Horizon Mountain Ring (moves with camera Z in engine)
  const mountainsGroup = new THREE.Group();
  const mountainColor =
    envId === 'canyon' ? 0x7c3621 : envId === 'alpine' ? 0x334155 : 0x1e293b;
  const mountainMat = new THREE.MeshStandardMaterial({
    color: mountainColor,
    roughness: 0.92,
    metalness: 0.04,
  });
  disposables.push(mountainMat);

  for (let i = 0; i < 18; i++) {
    const angle = (i / 18) * Math.PI * 2;
    const dist = 255 + (i % 3) * 35;
    const radius = 38 + (i % 4) * 14;
    const height = envId === 'alpine' ? 75 + (i % 5) * 24 : 44 + (i % 4) * 18;
    const peakGeo = new THREE.ConeGeometry(radius, height, 6);
    const peak = new THREE.Mesh(peakGeo, mountainMat);
    peak.position.set(Math.cos(angle) * dist, height * 0.45 - 2, Math.sin(angle) * dist);
    mountainsGroup.add(peak);
    disposables.push(peakGeo);

    if (envId === 'alpine') {
      const capGeo = new THREE.ConeGeometry(radius * 0.38, height * 0.36, 6);
      const capMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(peak.position.x, peak.position.y + height * 0.34, peak.position.z);
      mountainsGroup.add(cap);
      disposables.push(capGeo, capMat);
    }
  }
  scene.add(mountainsGroup);

  // Shared Geometries for Road Chunks
  const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LENGTH);
  roadGeo.rotateX(-Math.PI / 2);

  const terrainGeo = new THREE.PlaneGeometry(180, CHUNK_LENGTH);
  terrainGeo.rotateX(-Math.PI / 2);

  const curbGeo = new THREE.BoxGeometry(1.1, 0.2, CHUNK_LENGTH);
  const railBeamGeo = new THREE.BoxGeometry(0.14, 0.34, CHUNK_LENGTH);
  const railPostGeo = new THREE.BoxGeometry(0.14, 0.72, 0.14);
  const gantryPillarGeo = new THREE.CylinderGeometry(0.22, 0.26, 8.2, 8);
  const gantryCrossGeo = new THREE.BoxGeometry(ROAD_WIDTH + 3.2, 0.9, 0.4);
  disposables.push(roadGeo, terrainGeo, curbGeo, railBeamGeo, railPostGeo, gantryPillarGeo, gantryCrossGeo);

  const chunks: EnvironmentChunk[] = [];

  for (let i = 0; i < CHUNK_COUNT; i++) {
    const group = new THREE.Group();
    const zCenter = -i * CHUNK_LENGTH;
    group.position.z = zCenter;

    // Main 4-lane Asphalt Road
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.position.y = 0.0;
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // Outer Ground Terrain (lowered by 0.04 to eliminate Z-fighting)
    const groundLeft = new THREE.Mesh(terrainGeo, terrainMat);
    groundLeft.position.set(-90 - ROAD_WIDTH * 0.5, -0.04, 0);
    groundLeft.receiveShadow = true;
    group.add(groundLeft);

    const groundRight = new THREE.Mesh(terrainGeo, terrainMat);
    groundRight.position.set(90 + ROAD_WIDTH * 0.5, -0.04, 0);
    groundRight.receiveShadow = true;
    group.add(groundRight);

    // Shoulder Curbs + Steel Guardrails
    for (const side of [-1, 1] as const) {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * (ROAD_WIDTH * 0.5 + 0.55), 0.08, 0);
      group.add(curb);

      const railX = side * (ROAD_WIDTH * 0.5 + 0.85);
      const beam = new THREE.Mesh(railBeamGeo, railMat);
      beam.position.set(railX, 0.62, 0);
      beam.castShadow = true;
      group.add(beam);

      for (let pz = -CHUNK_LENGTH * 0.45; pz <= CHUNK_LENGTH * 0.45; pz += 10) {
        const post = new THREE.Mesh(railPostGeo, railMat);
        post.position.set(railX, 0.36, pz);
        group.add(post);
      }

      // Streetlights every 30m
      for (const lz of [-CHUNK_LENGTH * 0.25, CHUNK_LENGTH * 0.25]) {
        const light = createStreetLight(lampBulbMat, side);
        light.position.set(side * (ROAD_WIDTH * 0.5 + 1.35), 0, lz);
        group.add(light);
      }
    }

    // Highway Road Signs or Overhead Gantry
    if (i % 2 === 0) {
      const side = i % 4 === 0 ? 1 : -1;
      const signTex = textures.signTextures[i % textures.signTextures.length];
      const sign = createRoadSign(signTex, side);
      sign.position.set(side * (ROAD_WIDTH * 0.5 + 2.2), 0, -10);
      group.add(sign);
    }

    if (envId === 'metro' && i % 3 === 1) {
      // Overhead highway gantry bridge
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(gantryPillarGeo, railMat);
        pillar.position.set(side * (ROAD_WIDTH * 0.5 + 1.5), 4.1, 0);
        group.add(pillar);
      }
      const cross = new THREE.Mesh(gantryCrossGeo, railMat);
      cross.position.set(0, 7.6, 0);
      group.add(cross);

      const gantryBoard = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 1.5, 0.16),
        new THREE.MeshStandardMaterial({
          map: textures.signTextures[i % textures.signTextures.length],
          roughness: 0.4,
        }),
      );
      gantryBoard.position.set(0, 7.6, 0.24);
      group.add(gantryBoard);
    }

    // Roadside Scenery per Environment
    if (envId === 'metro') {
      // City Skyline Buildings + Boulevard Trees
      for (const side of [-1, 1]) {
        for (let bz = -CHUNK_LENGTH * 0.36; bz <= CHUNK_LENGTH * 0.36; bz += 22) {
          const bw = 11 + ((i * 7 + Math.abs(bz)) % 7);
          const bd = 12 + ((i * 5) % 6);
          const bh = 22 + ((i * 13 + Math.abs(bz) * 3) % 38);
          const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), buildingMat);
          bMesh.position.set(side * (ROAD_WIDTH * 0.5 + 9 + bw * 0.5), bh * 0.5 - 0.04, bz);
          bMesh.castShadow = true;
          bMesh.receiveShadow = true;
          group.add(bMesh);

          // Second row taller skyline silhouette
          const bh2 = bh + 18;
          const bMesh2 = new THREE.Mesh(new THREE.BoxGeometry(bw * 1.15, bh2, bd * 1.2), buildingMat);
          bMesh2.position.set(
            side * (ROAD_WIDTH * 0.5 + 26 + bw * 0.5),
            bh2 * 0.5 - 0.04,
            bz + 8,
          );
          group.add(bMesh2);
        }

        const tree = createTreeGroup(envId, i + (side > 0 ? 3 : 1));
        tree.position.set(side * (ROAD_WIDTH * 0.5 + 3.4), -0.04, 14);
        group.add(tree);
      }
    } else if (envId === 'canyon') {
      // Red Sandstone Mesas & Palm Trees
      for (const side of [-1, 1]) {
        for (let pz = -CHUNK_LENGTH * 0.35; pz <= CHUNK_LENGTH * 0.35; pz += 18) {
          const palm = createTreeGroup(envId, i + Math.abs(pz));
          palm.position.set(side * (ROAD_WIDTH * 0.5 + 3.8), -0.04, pz);
          group.add(palm);
        }
        const mesa = createCanyonMesa(i + (side > 0 ? 2 : 5));
        mesa.position.set(side * (ROAD_WIDTH * 0.5 + 22), -0.04, (i % 2) * 10 - 5);
        group.add(mesa);
      }
    } else {
      // Alpine Pass: Dense Evergreen Groves & Guard Rocks
      for (const side of [-1, 1]) {
        for (let tz = -CHUNK_LENGTH * 0.4; tz <= CHUNK_LENGTH * 0.4; tz += 12) {
          const pine = createTreeGroup(envId, i * 3 + Math.abs(tz));
          pine.position.set(
            side * (ROAD_WIDTH * 0.5 + 4.2 + ((Math.abs(tz) + i) % 5) * 1.4),
            -0.04,
            tz,
          );
          group.add(pine);

          const deepPine = createTreeGroup(envId, i * 5 + Math.abs(tz) + 2);
          deepPine.position.set(
            side * (ROAD_WIDTH * 0.5 + 14 + ((Math.abs(tz) * 2 + i) % 7) * 1.6),
            -0.04,
            tz + 5,
          );
          group.add(deepPine);
        }
      }
    }

    scene.add(group);
    chunks.push({ group, zCenter });
  }

  return {
    chunks,
    lampBulbMat,
    buildingMat,
    skyDomeMat,
    sunDisc,
    moonDisc,
    starsPoints,
    mountainsGroup,
    dispose: () => {
      scene.remove(skyDome, sunDisc, moonDisc, starsPoints, mountainsGroup);
      chunks.forEach((c) => scene.remove(c.group));
      disposables.forEach((d) => d.dispose());
    },
  };
}
