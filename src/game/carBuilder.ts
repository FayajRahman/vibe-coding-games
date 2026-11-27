import * as THREE from 'three';
import { CarSpec } from '../types/game';

export interface BuiltPlayerCar {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  paintMaterial: THREE.MeshPhysicalMaterial;
  tailLightMaterial: THREE.MeshStandardMaterial;
  headLightMaterial: THREE.MeshStandardMaterial;
  headLightBeams: THREE.Mesh[];
  nitroFlames: THREE.Mesh[];
  wheelSpins: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  halfWidth: number;
  halfLength: number;
}

export type TrafficKind = 'sedan' | 'suv' | 'coupe' | 'truck';

export interface BuiltTrafficCar {
  root: THREE.Group;
  wheelSpins: THREE.Group[];
  tailLightMaterial: THREE.MeshStandardMaterial;
  leftBlinker: THREE.Mesh;
  rightBlinker: THREE.Mesh;
  halfWidth: number;
  halfLength: number;
}

function createWheelAssembly(
  radius: number,
  width: number,
  caliperColor: number,
): { pivot: THREE.Group; spin: THREE.Group } {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.85,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4dbe6,
    roughness: 0.22,
    metalness: 0.92,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2a303c,
    roughness: 0.45,
    metalness: 0.85,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: caliperColor,
    roughness: 0.35,
    metalness: 0.6,
  });

  // Main tire cylinder (aligned along X axis)
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 22);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  spin.add(tire);

  // Inner alloy barrel
  const rimRadius = radius * 0.68;
  const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width * 0.82, 18);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, darkMetalMat);
  spin.add(barrel);

  // 5-spoke star rim on both outer faces
  const spokeGeo = new THREE.BoxGeometry(width * 0.88, rimRadius * 1.85, radius * 0.13);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 5;
    spin.add(spoke);
  }

  // Center hub nut
  const hubGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width * 0.94, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, rimMat);
  spin.add(hub);

  // Stationary brake caliper inside pivot (does not spin)
  const caliperGeo = new THREE.BoxGeometry(width * 0.35, radius * 0.48, radius * 0.34);
  const caliper = new THREE.Mesh(caliperGeo, caliperMat);
  caliper.position.set(0, 0, radius * 0.34);
  pivot.add(caliper);

  return { pivot, spin };
}

function createExtrudedProfile(
  points: [number, number][],
  width: number,
  bevelSize = 0.06,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    steps: 1,
  });

  // Extrude is in XY plane along +Z. Rotate so profile X becomes Z (length) and depth becomes X (width)
  geo.center();
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function buildPlayerCar(
  spec: CarSpec,
  paintHex: string,
  contactShadowTex: THREE.Texture,
): BuiltPlayerCar {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintHex),
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161a22,
    metalness: 0.3,
    roughness: 0.58,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.95,
    roughness: 0.14,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.accentColor),
    metalness: 0.5,
    roughness: 0.25,
  });

  const headLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });

  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  // Contact shadow grounded at y = 0.02
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.65, 5.2),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const isMuscle = spec.bodyStyle === 'muscle_classic' || spec.bodyStyle === 'muscle_modern';
  const isRace = spec.bodyStyle === 'race_lmp' || spec.bodyStyle === 'race_gt3';

  const bodyWidth = isRace ? 1.94 : 1.88;
  const bodyLength = isRace ? 4.55 : isMuscle ? 4.45 : 4.35;

  // Profile coordinates in (Z_front_to_back, Y_height) before rotateY(PI/2)
  // After rotateY(PI/2), +X in shape becomes -Z (front of car)!
  let profilePts: [number, number][];
  if (spec.bodyStyle === 'race_lmp') {
    profilePts = [
      [-2.2, 0.22],
      [2.25, 0.18],
      [2.28, 0.42],
      [1.35, 0.62],
      [0.55, 0.68],
      [-0.6, 0.72],
      [-1.7, 0.76],
      [-2.22, 0.66],
    ];
  } else if (isMuscle) {
    profilePts = [
      [-2.18, 0.26],
      [2.2, 0.24],
      [2.22, 0.68],
      [0.95, 0.76],
      [-1.2, 0.8],
      [-2.2, 0.75],
    ];
  } else {
    profilePts = [
      [-2.15, 0.22],
      [2.22, 0.19],
      [2.24, 0.48],
      [1.15, 0.68],
      [-1.1, 0.74],
      [-2.16, 0.68],
    ];
  }

  const chassisGeo = createExtrudedProfile(profilePts, bodyWidth - 0.12, 0.07);
  const chassis = new THREE.Mesh(chassisGeo, paintMaterial);
  chassis.position.y = 0.52;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Lower carbon splitter + side skirts + rear diffuser
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth + 0.08, 0.08, bodyLength + 0.14),
    carbonMat,
  );
  splitter.position.set(0, 0.22, 0);
  splitter.castShadow = true;
  bodyGroup.add(splitter);

  // Sculpted cabin / cockpit canopy
  const cabinProfile: [number, number][] = isMuscle
    ? [
        [-1.35, 0.0],
        [0.85, 0.0],
        [0.25, 0.44],
        [-0.75, 0.44],
      ]
    : spec.bodyStyle === 'race_lmp'
      ? [
          [-1.05, 0.0],
          [0.95, 0.0],
          [0.35, 0.42],
          [-0.45, 0.42],
        ]
      : [
          [-1.15, 0.0],
          [0.98, 0.0],
          [0.25, 0.41],
          [-0.58, 0.41],
        ];

  const cabinGeo = createExtrudedProfile(cabinProfile, isRace ? 1.18 : 1.38, 0.05);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 0.92, isMuscle ? 0.18 : -0.05);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Roof cap on paint or carbon
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(isRace ? 0.96 : 1.18, 0.05, isMuscle ? 0.95 : 0.78),
    isRace ? carbonMat : paintMaterial,
  );
  roofCap.position.set(0, 1.16, isMuscle ? 0.25 : 0.04);
  bodyGroup.add(roofCap);

  // Racing stripe / muscle blower / hood louver detail
  if (isMuscle) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.02, 2.2),
      accentMat,
    );
    stripe.position.set(0, 0.85, -1.0);
    bodyGroup.add(stripe);

    if (spec.bodyStyle === 'muscle_classic') {
      const blower = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.22, 0.62),
        chromeMat,
      );
      blower.position.set(0, 0.92, -1.12);
      bodyGroup.add(blower);
    }
  } else {
    const louver = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.03, 0.72),
      carbonMat,
    );
    louver.position.set(0, 0.76, -1.25);
    bodyGroup.add(louver);
  }

  // Rear Wing / Spoiler
  if (spec.bodyStyle !== 'muscle_classic') {
    const wingY = isRace ? 1.18 : 0.98;
    const wingBlade = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth + 0.06, 0.05, 0.34),
      isRace ? carbonMat : paintMaterial,
    );
    wingBlade.position.set(0, wingY, bodyLength * 0.44);
    wingBlade.rotation.x = -0.12;
    wingBlade.castShadow = true;
    bodyGroup.add(wingBlade);

    for (const sx of [-0.48, 0.48]) {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, wingY - 0.72, 0.18),
        carbonMat,
      );
      strut.position.set(sx, (wingY + 0.72) * 0.5, bodyLength * 0.43);
      bodyGroup.add(strut);
    }

    // Wing endplates
    for (const ex of [-(bodyWidth * 0.5 + 0.02), bodyWidth * 0.5 + 0.02]) {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.22, 0.42),
        accentMat,
      );
      plate.position.set(ex, wingY - 0.02, bodyLength * 0.44);
      bodyGroup.add(plate);
    }
  } else {
    // Muscle ducktail spoiler
    const ducktail = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth - 0.14, 0.14, 0.18),
      carbonMat,
    );
    ducktail.position.set(0, 0.86, bodyLength * 0.46);
    ducktail.rotation.x = 0.35;
    bodyGroup.add(ducktail);
  }

  // Side mirrors
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.09, 0.12),
      carbonMat,
    );
    mirror.position.set(side * (bodyWidth * 0.5 + 0.05), 0.84, -0.58);
    bodyGroup.add(mirror);
  }

  // Headlights (front is -Z)
  const headLightBeams: THREE.Mesh[] = [];
  const beamGeo = new THREE.ConeGeometry(1.1, 7.5, 12, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.1, 0.08),
      headLightMaterial,
    );
    hl.position.set(side * 0.62, 0.52, -bodyLength * 0.49);
    bodyGroup.add(hl);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(side * 0.62, 0.48, -bodyLength * 0.5 - 3.75);
    bodyGroup.add(beam);
    headLightBeams.push(beam);
  }

  // Taillights (rear is +Z)
  const tailBar = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth - 0.28, 0.1, 0.07),
    tailLightMaterial,
  );
  tailBar.position.set(0, 0.62, bodyLength * 0.495);
  bodyGroup.add(tailBar);

  // Twin Exhaust Tips + Nitro Flame Cones
  const nitroFlames: THREE.Mesh[] = [];
  const flameGeo = new THREE.ConeGeometry(0.11, 0.95, 10);
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.45);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const exhaustGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.22, 12);
  exhaustGeo.rotateX(Math.PI / 2);

  for (const ex of [-0.52, -0.36, 0.36, 0.52]) {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.position.set(ex, 0.28, bodyLength * 0.49);
    bodyGroup.add(pipe);
  }

  for (const ex of [-0.44, 0.44]) {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, 0.28, bodyLength * 0.52);
    flame.visible = false;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  }

  // 4 Detailed Wheel Assemblies (planted on y = wheelRadius so bottom touches y = 0)
  const wheelRadius = 0.35;
  const wheelWidth = 0.28;
  const trackHalf = bodyWidth * 0.48;
  const frontZ = -1.36;
  const rearZ = 1.38;
  const caliperColor = spec.carClass === 'Racing' ? 0xf59e0b : 0xef4444;

  const wheelSpins: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const wheelPositions: [number, number, boolean][] = [
    [-trackHalf, frontZ, true],
    [trackHalf, frontZ, true],
    [-trackHalf, rearZ, false],
    [trackHalf, rearZ, false],
  ];

  for (const [wx, wz, isFront] of wheelPositions) {
    const { pivot, spin } = createWheelAssembly(wheelRadius, wheelWidth, caliperColor);
    pivot.position.set(wx, wheelRadius, wz);
    root.add(pivot);
    wheelSpins.push(spin);
    if (isFront) {
      frontSteerPivots.push(pivot);
    }
  }

  return {
    root,
    bodyGroup,
    paintMaterial,
    tailLightMaterial,
    headLightMaterial,
    headLightBeams,
    nitroFlames,
    wheelSpins,
    frontSteerPivots,
    halfWidth: bodyWidth * 0.5,
    halfLength: bodyLength * 0.5,
  };
}

export function buildTrafficCar(
  kind: TrafficKind,
  colorHex: number,
  contactShadowTex: THREE.Texture,
): BuiltTrafficCar {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: kind === 'truck' ? 0.2 : 0.65,
    roughness: kind === 'truck' ? 0.55 : 0.28,
    clearcoat: kind === 'truck' ? 0.1 : 0.85,
  });

  const cargoMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.65,
    metalness: 0.1,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.4,
  });

  const bumperMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.2,
  });

  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.4,
  });

  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.6,
  });

  const width = kind === 'truck' ? 2.15 : kind === 'suv' ? 1.92 : 1.8;
  const length = kind === 'truck' ? 6.4 : kind === 'suv' ? 4.5 : 4.25;

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.6, length + 0.7),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  if (kind === 'truck') {
    // Cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 1.55, 1.85), bodyMat);
    cab.position.set(0, 1.15, -length * 0.5 + 1.0);
    cab.castShadow = true;
    root.add(cab);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.28, 0.72, 0.1),
      glassMat,
    );
    windshield.position.set(0, 1.42, -length * 0.5 + 0.07);
    root.add(windshield);

    // Cargo Box
    const box = new THREE.Mesh(new THREE.BoxGeometry(width, 2.25, 4.1), cargoMat);
    box.position.set(0, 1.56, 1.0);
    box.castShadow = true;
    root.add(box);
  } else {
    const bodyHeight = kind === 'suv' ? 0.74 : 0.56;
    const lowerBody = new THREE.Mesh(
      new THREE.BoxGeometry(width, bodyHeight, length),
      bodyMat,
    );
    lowerBody.position.set(0, 0.34 + bodyHeight * 0.5, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    root.add(lowerBody);

    const cabinHeight = kind === 'suv' ? 0.62 : 0.48;
    const cabinLength = kind === 'suv' ? 2.55 : kind === 'coupe' ? 1.85 : 2.15;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.32, cabinHeight, cabinLength),
      glassMat,
    );
    cabin.position.set(0, 0.34 + bodyHeight + cabinHeight * 0.45, 0.18);
    cabin.castShadow = true;
    root.add(cabin);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.36, 0.07, cabinLength - 0.12),
      bodyMat,
    );
    roof.position.set(0, 0.34 + bodyHeight + cabinHeight * 0.9, 0.18);
    root.add(roof);
  }

  // Front & Rear bumpers
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.2, 0.14), bumperMat);
  fBumper.position.set(0, 0.3, -length * 0.5 - 0.02);
  root.add(fBumper);

  const rBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.2, 0.14), bumperMat);
  rBumper.position.set(0, 0.3, length * 0.5 + 0.02);
  root.add(rBumper);

  // Headlights & Taillights
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.06), headLightMat);
    hl.position.set(side * (width * 0.34), 0.58, -length * 0.5 - 0.01);
    root.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.06), tailLightMaterial);
    tl.position.set(side * (width * 0.34), 0.62, length * 0.5 + 0.01);
    root.add(tl);
  }

  // Turn signal blinkers
  const blinkerMatL = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const blinkerMatR = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const leftBlinker = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.08), blinkerMatL);
  leftBlinker.position.set(-width * 0.46, 0.62, length * 0.5 + 0.02);
  leftBlinker.visible = false;
  root.add(leftBlinker);

  const rightBlinker = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.08), blinkerMatR);
  rightBlinker.position.set(width * 0.46, 0.62, length * 0.5 + 0.02);
  rightBlinker.visible = false;
  root.add(rightBlinker);

  // 4 Wheels
  const wheelRadius = kind === 'truck' ? 0.42 : 0.34;
  const wheelSpins: THREE.Group[] = [];
  const wzOffset = length * 0.32;
  const wxOffset = width * 0.46;

  for (const [wx, wz] of [
    [-wxOffset, -wzOffset],
    [wxOffset, -wzOffset],
    [-wxOffset, wzOffset],
    [wxOffset, wzOffset],
  ]) {
    const { pivot, spin } = createWheelAssembly(wheelRadius, 0.24, 0x475569);
    pivot.position.set(wx, wheelRadius, wz);
    root.add(pivot);
    wheelSpins.push(spin);
  }

  return {
    root,
    wheelSpins,
    tailLightMaterial,
    leftBlinker,
    rightBlinker,
    halfWidth: width * 0.5,
    halfLength: length * 0.5,
  };
}
