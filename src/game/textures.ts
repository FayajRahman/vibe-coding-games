import * as THREE from 'three';

export interface ProceduralTextureSet {
  roadMap: THREE.CanvasTexture;
  roadRoughnessMap: THREE.CanvasTexture;
  buildingAlbedo: THREE.CanvasTexture;
  buildingEmissive: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleGlow: THREE.CanvasTexture;
  signTextures: THREE.CanvasTexture[];
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Road Asphalt Albedo Texture (4-lane highway)
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 1024;
  roadCanvas.height = 1024;
  const rctx = roadCanvas.getContext('2d')!;

  rctx.fillStyle = '#242933';
  rctx.fillRect(0, 0, 1024, 1024);

  // Asphalt aggregate speckle + tire wear tracks
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const v = 26 + Math.floor(Math.random() * 34);
    rctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    rctx.fillRect(x, y, 2, 2);
  }

  // Subtle darker tire tracks in all 4 lanes
  const laneCenters = [148, 382, 642, 876];
  for (const cx of laneCenters) {
    const grad = rctx.createLinearGradient(cx - 75, 0, cx + 75, 0);
    grad.addColorStop(0, 'rgba(12,15,20,0)');
    grad.addColorStop(0.28, 'rgba(12,15,20,0.28)');
    grad.addColorStop(0.5, 'rgba(12,15,20,0.08)');
    grad.addColorStop(0.72, 'rgba(12,15,20,0.28)');
    grad.addColorStop(1, 'rgba(12,15,20,0)');
    rctx.fillStyle = grad;
    rctx.fillRect(cx - 75, 0, 150, 1024);
  }

  // Outer shoulder red/white rumble strips + solid white edge lines
  rctx.fillStyle = '#e2e8f0';
  rctx.fillRect(28, 0, 14, 1024);
  rctx.fillRect(982, 0, 14, 1024);

  // Center double amber highway divider
  rctx.fillStyle = '#f59e0b';
  rctx.fillRect(500, 0, 8, 1024);
  rctx.fillRect(516, 0, 8, 1024);

  // Dashed lane lines at X = 265 and X = 759
  rctx.fillStyle = '#f8fafc';
  for (let y = 24; y < 1024; y += 128) {
    rctx.fillRect(260, y, 10, 68);
    rctx.fillRect(754, y, 10, 68);
  }

  const roadMap = new THREE.CanvasTexture(roadCanvas);
  roadMap.colorSpace = THREE.SRGBColorSpace;
  roadMap.wrapS = THREE.ClampToEdgeWrapping;
  roadMap.wrapT = THREE.RepeatWrapping;
  roadMap.anisotropy = anisotropy;

  // Road roughness variation map (linear)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rgctx = roughCanvas.getContext('2d')!;
  rgctx.fillStyle = '#c8c8c8';
  rgctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const g = 140 + Math.floor(Math.random() * 85);
    rgctx.fillStyle = `rgb(${g},${g},${g})`;
    rgctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const roadRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  roadRoughnessMap.wrapS = THREE.RepeatWrapping;
  roadRoughnessMap.wrapT = THREE.RepeatWrapping;
  roadRoughnessMap.anisotropy = anisotropy;

  // 2. Building Facade Windows (Albedo + Night Emissive)
  const bAlbCanvas = document.createElement('canvas');
  bAlbCanvas.width = 256;
  bAlbCanvas.height = 512;
  const bactx = bAlbCanvas.getContext('2d')!;
  bactx.fillStyle = '#273244';
  bactx.fillRect(0, 0, 256, 512);

  const bEmiCanvas = document.createElement('canvas');
  bEmiCanvas.width = 256;
  bEmiCanvas.height = 512;
  const bectx = bEmiCanvas.getContext('2d')!;
  bectx.fillStyle = '#000000';
  bectx.fillRect(0, 0, 256, 512);

  const cols = 6;
  const rows = 14;
  const padX = 10;
  const padY = 10;
  const wCell = (256 - padX * (cols + 1)) / cols;
  const hCell = (512 - padY * (rows + 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = padX + c * (wCell + padX);
      const y = padY + r * (hCell + padY);
      bactx.fillStyle = '#475569';
      bactx.fillRect(x, y, wCell, hCell);
      bactx.fillStyle = '#7dd3fc';
      bactx.fillRect(x + 2, y + 2, wCell - 4, hCell - 4);

      if (Math.random() > 0.36) {
        const warm = Math.random() > 0.3;
        bectx.fillStyle = warm ? '#fde68a' : '#7dd3fc';
        bectx.fillRect(x + 2, y + 2, wCell - 4, hCell - 4);
      }
    }
  }

  const buildingAlbedo = new THREE.CanvasTexture(bAlbCanvas);
  buildingAlbedo.colorSpace = THREE.SRGBColorSpace;
  buildingAlbedo.wrapS = THREE.RepeatWrapping;
  buildingAlbedo.wrapT = THREE.RepeatWrapping;
  buildingAlbedo.anisotropy = anisotropy;

  const buildingEmissive = new THREE.CanvasTexture(bEmiCanvas);
  buildingEmissive.colorSpace = THREE.SRGBColorSpace;
  buildingEmissive.wrapS = THREE.RepeatWrapping;
  buildingEmissive.wrapT = THREE.RepeatWrapping;
  buildingEmissive.anisotropy = anisotropy;

  // 3. Soft Radial Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d')!;
  const sGrad = sctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  sGrad.addColorStop(0, 'rgba(0,0,0,0.82)');
  sGrad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
  sGrad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sGrad;
  sctx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  // 4. Particle Glow Sprite
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 64;
  pCanvas.height = 64;
  const pctx = pCanvas.getContext('2d')!;
  const pGrad = pctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255,255,255,1)');
  pGrad.addColorStop(0.4, 'rgba(255,255,255,0.65)');
  pGrad.addColorStop(1, 'rgba(255,255,255,0)');
  pctx.fillStyle = pGrad;
  pctx.fillRect(0, 0, 64, 64);
  const particleGlow = new THREE.CanvasTexture(pCanvas);

  // 5. Highway Road Sign Textures
  const signDefinitions = [
    { bg: '#065f46', border: '#ecfdf5', top: 'INTERSTATE 01', bottom: 'EXPRESSWAY' },
    { bg: '#f8fafc', border: '#0f172a', top: 'SPEED LIMIT', bottom: 'NO LIMIT' },
    { bg: '#b45309', border: '#fef3c7', top: 'CAUTION', bottom: 'HIGH SPEED' },
    { bg: '#1e3a8a', border: '#dbeafe', top: 'NEXT EXIT 4B', bottom: 'BAYSHORE' },
  ];

  const signTextures = signDefinitions.map((def) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = def.bg;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = def.border;
    ctx.lineWidth = 12;
    ctx.strokeRect(14, 14, 484, 228);

    ctx.fillStyle = def.border;
    ctx.textAlign = 'center';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(def.top, 256, 102);
    ctx.font = 'bold 62px sans-serif';
    ctx.fillText(def.bottom, 256, 184);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    return tex;
  });

  return {
    roadMap,
    roadRoughnessMap,
    buildingAlbedo,
    buildingEmissive,
    contactShadow,
    particleGlow,
    signTextures,
    dispose: () => {
      roadMap.dispose();
      roadRoughnessMap.dispose();
      buildingAlbedo.dispose();
      buildingEmissive.dispose();
      contactShadow.dispose();
      particleGlow.dispose();
      signTextures.forEach((t) => t.dispose());
    },
  };
}
