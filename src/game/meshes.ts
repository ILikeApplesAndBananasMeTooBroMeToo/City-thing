import * as THREE from 'three';
import { GRID_SIZE, TILE_SIZE } from './catalog';
import { BuildingType, NeedKey } from './types';

export interface RoadNeighbors {
  n: boolean;
  e: boolean;
  s: boolean;
  w: boolean;
}

export interface PaletteMaterials {
  asphalt: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  roadStripe: THREE.MeshStandardMaterial;
  plazaStone: THREE.MeshStandardMaterial;
  plazaBorder: THREE.MeshStandardMaterial;
  stuccoCream: THREE.MeshStandardMaterial;
  brickWarm: THREE.MeshStandardMaterial;
  brickSlate: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  tealRoof: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  solarGlass: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  foliageLight: THREE.MeshStandardMaterial;
  foliageDark: THREE.MeshStandardMaterial;
  foliagePine: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  clinicRed: THREE.MeshStandardMaterial;
  awningOrange: THREE.MeshStandardMaterial;
  smoke: THREE.MeshStandardMaterial;
  needTextures: Record<NeedKey, THREE.CanvasTexture>;
}

function makeMat(
  color: number,
  roughness: number,
  metalness = 0,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
    ...extra,
  });
}

function createNeedIconTexture(need: NeedKey, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const palette: Record<NeedKey, { bg: string; ring: string; fg: string; glyph: string }> = {
    road: { bg: '#1e293b', ring: '#94a3b8', fg: '#f8fafc', glyph: 'ROAD' },
    power: { bg: '#422006', ring: '#facc15', fg: '#fef08a', glyph: 'PWR' },
    water: { bg: '#082f49', ring: '#38bdf8', fg: '#bae6fd', glyph: 'H2O' },
    jobs: { bg: '#431407', ring: '#fb923c', fg: '#fed7aa', glyph: 'JOB' },
    health: { bg: '#4c0519', ring: '#fb7185', fg: '#fecdd3', glyph: '+' },
    joy: { bg: '#022c22', ring: '#34d399', fg: '#a7f3d0', glyph: 'PARK' },
  };

  const p = palette[need];

  // Soft drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.arc(64, 68, 46, 0, Math.PI * 2);
  ctx.fill();

  // Circle badge
  ctx.fillStyle = p.bg;
  ctx.beginPath();
  ctx.arc(64, 62, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = p.ring;
  ctx.stroke();

  // Pointer triangle
  ctx.fillStyle = p.ring;
  ctx.beginPath();
  ctx.moveTo(52, 102);
  ctx.lineTo(76, 102);
  ctx.lineTo(64, 118);
  ctx.closePath();
  ctx.fill();

  // Vector icon inside
  ctx.fillStyle = p.fg;
  ctx.strokeStyle = p.fg;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (need === 'power') {
    ctx.beginPath();
    ctx.moveTo(68, 34);
    ctx.lineTo(46, 65);
    ctx.lineTo(62, 65);
    ctx.lineTo(57, 90);
    ctx.lineTo(82, 57);
    ctx.lineTo(66, 57);
    ctx.closePath();
    ctx.fill();
  } else if (need === 'water') {
    ctx.beginPath();
    ctx.moveTo(64, 34);
    ctx.bezierCurveTo(84, 58, 84, 86, 64, 88);
    ctx.bezierCurveTo(44, 86, 44, 58, 64, 34);
    ctx.fill();
  } else if (need === 'health') {
    ctx.fillRect(57, 40, 14, 44);
    ctx.fillRect(42, 55, 44, 14);
  } else if (need === 'road') {
    ctx.fillRect(46, 38, 36, 48);
    ctx.fillStyle = p.bg;
    ctx.fillRect(61, 43, 6, 10);
    ctx.fillRect(61, 58, 6, 10);
    ctx.fillRect(61, 73, 6, 10);
  } else if (need === 'jobs') {
    ctx.lineWidth = 5;
    ctx.strokeRect(43, 49, 42, 30);
    ctx.strokeRect(55, 41, 18, 8);
  } else {
    // Leaf / park
    ctx.beginPath();
    ctx.ellipse(64, 56, 18, 22, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(64, 62);
    ctx.lineTo(64, 86);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createMaterialPalette(maxAnisotropy: number): PaletteMaterials {
  return {
    asphalt: makeMat(0x334155, 0.92, 0.02),
    sidewalk: makeMat(0x94a3b8, 0.85, 0.02),
    roadStripe: makeMat(0xfde047, 0.75, 0.0),
    plazaStone: makeMat(0xcbd5e1, 0.86, 0.03),
    plazaBorder: makeMat(0x64748b, 0.82, 0.05),
    stuccoCream: makeMat(0xf5efe6, 0.88, 0.0),
    brickWarm: makeMat(0xc26d53, 0.86, 0.02),
    brickSlate: makeMat(0x475569, 0.82, 0.08),
    terracotta: makeMat(0xd96b43, 0.76, 0.04),
    slateRoof: makeMat(0x3b4a5e, 0.72, 0.12),
    tealRoof: makeMat(0x0f766e, 0.65, 0.15),
    timber: makeMat(0x7c5338, 0.88, 0.0),
    whiteTrim: makeMat(0xf8fafc, 0.68, 0.04),
    steel: makeMat(0xe2e8f0, 0.28, 0.78),
    darkSteel: makeMat(0x334155, 0.38, 0.72),
    solarGlass: makeMat(0x1d4ed8, 0.16, 0.65),
    water: makeMat(0x38bdf8, 0.14, 0.25, { transparent: true, opacity: 0.88 }),
    foliageLight: makeMat(0x4ade80, 0.88, 0.0),
    foliageDark: makeMat(0x16a34a, 0.9, 0.0),
    foliagePine: makeMat(0x15803d, 0.88, 0.0),
    trunk: makeMat(0x6b4423, 0.94, 0.0),
    windowGlow: new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xffc875,
      emissiveIntensity: 0.12,
      roughness: 0.18,
      metalness: 0.35,
    }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.15,
      roughness: 0.25,
      metalness: 0.1,
    }),
    clinicRed: makeMat(0xef4444, 0.48, 0.05),
    awningOrange: makeMat(0xf97316, 0.78, 0.02),
    smoke: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.95,
      transparent: true,
      opacity: 0.65,
      flatShading: true,
    }),
    needTextures: {
      road: createNeedIconTexture('road', maxAnisotropy),
      power: createNeedIconTexture('power', maxAnisotropy),
      water: createNeedIconTexture('water', maxAnisotropy),
      jobs: createNeedIconTexture('jobs', maxAnisotropy),
      health: createNeedIconTexture('health', maxAnisotropy),
      joy: createNeedIconTexture('joy', maxAnisotropy),
    },
  };
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

export function buildTreeGroup(
  mats: PaletteMaterials,
  variant: number,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  if (variant === 0) {
    // Low-poly Pine
    addPart(g, new THREE.CylinderGeometry(0.08, 0.13, 0.45, 6), mats.trunk, 0, 0.225, 0);
    addPart(g, new THREE.ConeGeometry(0.46, 0.72, 6), mats.foliagePine, 0, 0.7, 0);
    addPart(g, new THREE.ConeGeometry(0.36, 0.62, 6), mats.foliageDark, 0, 1.05, 0, 0, 0.5, 0);
    addPart(g, new THREE.ConeGeometry(0.24, 0.48, 6), mats.foliageLight, 0, 1.35, 0);
  } else if (variant === 1) {
    // Rounded Oak
    addPart(g, new THREE.CylinderGeometry(0.09, 0.14, 0.5, 6), mats.trunk, 0, 0.25, 0);
    addPart(g, new THREE.IcosahedronGeometry(0.42, 0), mats.foliageDark, 0, 0.8, 0);
    addPart(g, new THREE.IcosahedronGeometry(0.3, 0), mats.foliageLight, 0.16, 0.96, 0.12);
  } else {
    // Double-crown Birch/Maple
    addPart(g, new THREE.CylinderGeometry(0.07, 0.11, 0.48, 6), mats.trunk, 0, 0.24, 0);
    addPart(g, new THREE.DodecahedronGeometry(0.35, 0), mats.foliageLight, -0.1, 0.78, 0);
    addPart(g, new THREE.DodecahedronGeometry(0.32, 0), mats.foliageDark, 0.15, 0.7, 0.08);
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildRoadMesh(
  mats: PaletteMaterials,
  nb: RoadNeighbors
): THREE.Group {
  const g = new THREE.Group();
  const s = TILE_SIZE;
  const roadW = s * 0.64;

  // Raised sidewalk slab
  addPart(g, new THREE.BoxGeometry(s, 0.07, s), mats.sidewalk, 0, 0.035, 0, 0, 0, 0, false, true);

  // Center asphalt square
  addPart(g, new THREE.BoxGeometry(roadW, 0.04, roadW), mats.asphalt, 0, 0.065, 0, 0, 0, 0, false, true);

  // Connect arms to N (-Z), S (+Z), E (+X), W (-X)
  const armLen = (s - roadW) * 0.5 + 0.02;
  const armOffset = roadW * 0.5 + armLen * 0.5 - 0.01;

  if (nb.n) {
    addPart(g, new THREE.BoxGeometry(roadW, 0.04, armLen), mats.asphalt, 0, 0.065, -armOffset, 0, 0, 0, false, true);
    addPart(g, new THREE.BoxGeometry(0.08, 0.01, armLen * 0.75), mats.roadStripe, 0, 0.09, -armOffset, 0, 0, 0, false, false);
  }
  if (nb.s) {
    addPart(g, new THREE.BoxGeometry(roadW, 0.04, armLen), mats.asphalt, 0, 0.065, armOffset, 0, 0, 0, false, true);
    addPart(g, new THREE.BoxGeometry(0.08, 0.01, armLen * 0.75), mats.roadStripe, 0, 0.09, armOffset, 0, 0, 0, false, false);
  }
  if (nb.e) {
    addPart(g, new THREE.BoxGeometry(armLen, 0.04, roadW), mats.asphalt, armOffset, 0.065, 0, 0, 0, 0, false, true);
    addPart(g, new THREE.BoxGeometry(armLen * 0.75, 0.01, 0.08), mats.roadStripe, armOffset, 0.09, 0, 0, 0, 0, false, false);
  }
  if (nb.w) {
    addPart(g, new THREE.BoxGeometry(armLen, 0.04, roadW), mats.asphalt, -armOffset, 0.065, 0, 0, 0, 0, false, true);
    addPart(g, new THREE.BoxGeometry(armLen * 0.75, 0.01, 0.08), mats.roadStripe, -armOffset, 0.09, 0, 0, 0, 0, false, false);
  }

  // Straight center dash if only 2 opposite neighbors
  if (nb.n && nb.s && !nb.e && !nb.w) {
    addPart(g, new THREE.BoxGeometry(0.08, 0.01, 0.45), mats.roadStripe, 0, 0.09, 0, 0, 0, 0, false, false);
  } else if (nb.e && nb.w && !nb.n && !nb.s) {
    addPart(g, new THREE.BoxGeometry(0.45, 0.01, 0.08), mats.roadStripe, 0, 0.09, 0, 0, 0, 0, false, false);
  }

  // Streetlamp on corner sidewalk
  const lx = s * 0.41;
  const lz = s * 0.41;
  addPart(g, new THREE.CylinderGeometry(0.03, 0.045, 0.65, 6), mats.darkSteel, lx, 0.36, lz);
  addPart(g, new THREE.BoxGeometry(0.14, 0.05, 0.08), mats.lampGlow, lx - 0.05, 0.68, lz, 0, 0, 0, false, false);

  return g;
}

export function buildStructureMesh(
  type: BuildingType,
  mats: PaletteMaterials,
  level = 1,
  roadNeighbors: RoadNeighbors = { n: true, e: false, s: true, w: false }
): THREE.Group {
  if (type === 'road') {
    return buildRoadMesh(mats, roadNeighbors);
  }

  const g = new THREE.Group();
  const s = TILE_SIZE;

  switch (type) {
    case 'plaza': {
      addPart(g, new THREE.BoxGeometry(s * 0.96, 0.08, s * 0.96), mats.plazaStone, 0, 0.04, 0, 0, 0, 0, false, true);
      addPart(g, new THREE.BoxGeometry(s * 0.88, 0.04, s * 0.88), mats.plazaBorder, 0, 0.09, 0, 0, 0, 0, false, true);
      addPart(g, new THREE.BoxGeometry(s * 0.78, 0.05, s * 0.78), mats.plazaStone, 0, 0.105, 0, 0, 0, 0, false, true);
      // Central sundial / obelisk planter
      addPart(g, new THREE.CylinderGeometry(0.36, 0.42, 0.16, 8), mats.plazaBorder, 0, 0.2, 0);
      addPart(g, new THREE.CylinderGeometry(0.08, 0.14, 0.62, 6), mats.whiteTrim, 0, 0.56, 0);
      addPart(g, new THREE.OctahedronGeometry(0.14, 0), mats.lampGlow, 0, 0.95, 0);
      // Corner planters
      [[-0.72, -0.72], [0.72, -0.72], [-0.72, 0.72], [0.72, 0.72]].forEach(([px, pz]) => {
        addPart(g, new THREE.BoxGeometry(0.28, 0.18, 0.28), mats.timber, px, 0.19, pz);
        addPart(g, new THREE.IcosahedronGeometry(0.16, 0), mats.foliageLight, px, 0.35, pz);
      });
      break;
    }

    case 'cottage': {
      // Base lawn & stone plinth
      addPart(g, new THREE.BoxGeometry(s * 0.92, 0.06, s * 0.92), mats.foliageLight, 0, 0.03, 0, 0, 0, 0, false, true);
      addPart(g, new THREE.BoxGeometry(1.38, 0.12, 1.18), mats.plazaBorder, 0, 0.12, -0.05);
      // Main cottage body
      addPart(g, new THREE.BoxGeometry(1.28, 0.72, 1.06), mats.stuccoCream, 0, 0.54, -0.05);
      // Pitched terracotta roof (4-sided pyramid stretched as gable)
      const roof = addPart(g, new THREE.ConeGeometry(0.95, 0.64, 4), mats.terracotta, 0, 1.22, -0.05, 0, Math.PI / 4, 0);
      roof.scale.set(1.12, 1, 0.95);
      // Stone chimney
      addPart(g, new THREE.BoxGeometry(0.22, 0.6, 0.22), mats.brickWarm, 0.36, 1.25, -0.25);
      // Front porch canopy + door + lit windows
      addPart(g, new THREE.BoxGeometry(0.52, 0.08, 0.32), mats.timber, 0, 0.66, 0.62, 0.18, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.26, 0.44, 0.05), mats.timber, 0, 0.38, 0.49);
      addPart(g, new THREE.BoxGeometry(0.22, 0.22, 0.05), mats.windowGlow, -0.38, 0.56, 0.49);
      addPart(g, new THREE.BoxGeometry(0.22, 0.22, 0.05), mats.windowGlow, 0.38, 0.56, 0.49);
      // Garden hedge & tree if thriving level 2
      addPart(g, new THREE.BoxGeometry(0.42, 0.18, 0.16), mats.foliageDark, -0.58, 0.15, 0.65);
      if (level >= 2) {
        const tree = buildTreeGroup(mats, 1, 0.58);
        tree.position.set(0.75, 0.06, 0.58);
        g.add(tree);
      }
      break;
    }

    case 'townhouse': {
      addPart(g, new THREE.BoxGeometry(s * 0.94, 0.07, s * 0.94), mats.sidewalk, 0, 0.035, 0, 0, 0, 0, false, true);
      // Left & right twin townhouses with staggered heights
      addPart(g, new THREE.BoxGeometry(0.86, 1.45, 1.22), mats.brickWarm, -0.45, 0.79, -0.08);
      addPart(g, new THREE.BoxGeometry(0.86, 1.65, 1.22), mats.stuccoCream, 0.45, 0.89, -0.08);
      // Slate pitched roofs
      const r1 = addPart(g, new THREE.ConeGeometry(0.72, 0.5, 4), mats.slateRoof, -0.45, 1.76, -0.08, 0, Math.PI / 4, 0);
      r1.scale.set(0.95, 1, 1.3);
      const r2 = addPart(g, new THREE.ConeGeometry(0.72, 0.52, 4), mats.terracotta, 0.45, 1.97, -0.08, 0, Math.PI / 4, 0);
      r2.scale.set(0.95, 1, 1.3);
      // Windows across 2 floors
      [-0.45, 0.45].forEach((bx, idx) => {
        const floors = idx === 0 ? [0.65, 1.15] : [0.65, 1.15, 1.52];
        floors.forEach((fy) => {
          addPart(g, new THREE.BoxGeometry(0.2, 0.22, 0.05), mats.windowGlow, bx - 0.18, fy, 0.54);
          addPart(g, new THREE.BoxGeometry(0.2, 0.22, 0.05), mats.windowGlow, bx + 0.18, fy, 0.54);
        });
        addPart(g, new THREE.BoxGeometry(0.24, 0.38, 0.06), mats.darkSteel, bx, 0.26, 0.54);
      });
      // Awning
      addPart(g, new THREE.BoxGeometry(0.76, 0.08, 0.26), mats.awningOrange, -0.45, 0.46, 0.64, 0.22, 0, 0);
      break;
    }

    case 'apartment': {
      addPart(g, new THREE.BoxGeometry(s * 0.96, 0.08, s * 0.96), mats.plazaStone, 0, 0.04, 0, 0, 0, 0, false, true);
      // Main modern tower + stepped side wing
      addPart(g, new THREE.BoxGeometry(1.12, 2.35, 1.24), mats.whiteTrim, -0.24, 1.25, -0.08);
      addPart(g, new THREE.BoxGeometry(0.72, 1.72, 1.1), mats.brickSlate, 0.54, 0.94, 0.05);
      // Glass atrium strip & windows
      addPart(g, new THREE.BoxGeometry(0.32, 2.05, 0.08), mats.windowGlow, -0.24, 1.32, 0.55);
      [0.65, 1.12, 1.59, 2.06].forEach((wy) => {
        addPart(g, new THREE.BoxGeometry(0.24, 0.24, 0.06), mats.windowGlow, -0.58, wy, 0.55);
        addPart(g, new THREE.BoxGeometry(0.24, 0.24, 0.06), mats.windowGlow, 0.1, wy, 0.55);
        // Balconies
        addPart(g, new THREE.BoxGeometry(0.34, 0.08, 0.2), mats.steel, -0.58, wy - 0.14, 0.64);
      });
      // Rooftop garden & pergola
      addPart(g, new THREE.BoxGeometry(0.96, 0.1, 1.08), mats.foliageLight, -0.24, 2.46, -0.08);
      addPart(g, new THREE.BoxGeometry(0.56, 0.12, 0.92), mats.timber, 0.54, 1.84, 0.05);
      break;
    }

    case 'wind_turbine': {
      addPart(g, new THREE.BoxGeometry(1.1, 0.1, 1.1), mats.plazaBorder, 0, 0.05, 0, 0, 0, 0, false, true);
      addPart(g, new THREE.CylinderGeometry(0.26, 0.34, 0.16, 8), mats.sidewalk, 0, 0.16, 0);
      // Tapered mast
      addPart(g, new THREE.CylinderGeometry(0.08, 0.16, 2.35, 8), mats.whiteTrim, 0, 1.36, 0);
      // Transformer cabinet
      addPart(g, new THREE.BoxGeometry(0.34, 0.34, 0.28), mats.darkSteel, 0.36, 0.27, 0.24);
      // Nacelle
      addPart(g, new THREE.BoxGeometry(0.22, 0.22, 0.48), mats.whiteTrim, 0, 2.56, -0.04);
      // Spinning rotor hub + 3 blades
      const rotor = new THREE.Group();
      rotor.position.set(0, 2.56, 0.23);
      addPart(rotor, new THREE.ConeGeometry(0.11, 0.22, 8), mats.steel, 0, 0, 0.08, Math.PI / 2, 0, 0);
      for (let i = 0; i < 3; i++) {
        const bladeHolder = new THREE.Group();
        bladeHolder.rotation.z = (i * Math.PI * 2) / 3;
        addPart(bladeHolder, new THREE.BoxGeometry(0.1, 1.02, 0.03), mats.whiteTrim, 0, 0.52, 0, 0, 0.2, 0);
        rotor.add(bladeHolder);
      }
      rotor.userData.spinRotor = true;
      g.add(rotor);
      break;
    }

    case 'solar_station': {
      addPart(g, new THREE.BoxGeometry(s * 0.94, 0.08, s * 0.94), mats.plazaBorder, 0, 0.04, 0, 0, 0, 0, false, true);
      // Inverter & battery storage unit
      addPart(g, new THREE.BoxGeometry(0.6, 0.52, 0.45), mats.whiteTrim, -0.58, 0.34, -0.55);
      addPart(g, new THREE.BoxGeometry(0.36, 0.28, 0.08), mats.tealRoof, -0.58, 0.38, -0.31);
      // 3 rows of tilted solar panels
      [-0.45, 0.18, 0.72].forEach((rz) => {
        addPart(g, new THREE.CylinderGeometry(0.04, 0.04, 0.28, 6), mats.darkSteel, -0.45, 0.22, rz);
        addPart(g, new THREE.CylinderGeometry(0.04, 0.04, 0.28, 6), mats.darkSteel, 0.45, 0.22, rz);
        addPart(g, new THREE.BoxGeometry(1.58, 0.05, 0.44), mats.solarGlass, 0.05, 0.38, rz, 0.42, 0, 0);
        addPart(g, new THREE.BoxGeometry(1.62, 0.03, 0.48), mats.steel, 0.05, 0.36, rz, 0.42, 0, 0);
      });
      break;
    }

    case 'water_tower': {
      addPart(g, new THREE.BoxGeometry(1.4, 0.09, 1.4), mats.plazaBorder, 0, 0.045, 0, 0, 0, 0, false, true);
      // 4 truss legs
      const legOffsets = [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]];
      legOffsets.forEach(([lx, lz]) => {
        addPart(g, new THREE.CylinderGeometry(0.05, 0.07, 1.38, 6), mats.darkSteel, lx * 0.85, 0.74, lz * 0.85);
      });
      // Center riser pipe
      addPart(g, new THREE.CylinderGeometry(0.11, 0.11, 1.38, 8), mats.steel, 0, 0.74, 0);
      // Catwalk ring
      addPart(g, new THREE.CylinderGeometry(0.68, 0.68, 0.07, 10), mats.darkSteel, 0, 1.42, 0);
      // Elevated reservoir tank & conical roof
      addPart(g, new THREE.CylinderGeometry(0.56, 0.56, 0.72, 10), mats.whiteTrim, 0, 1.82, 0);
      addPart(g, new THREE.CylinderGeometry(0.58, 0.58, 0.14, 10), mats.water, 0, 1.82, 0);
      addPart(g, new THREE.ConeGeometry(0.64, 0.42, 10), mats.tealRoof, 0, 2.38, 0);
      break;
    }

    case 'water_plant': {
      addPart(g, new THREE.BoxGeometry(s * 0.96, 0.08, s * 0.96), mats.plazaStone, 0, 0.04, 0, 0, 0, 0, false, true);
      // Pump house
      addPart(g, new THREE.BoxGeometry(1.52, 0.65, 0.65), mats.whiteTrim, 0, 0.4, -0.58);
      addPart(g, new THREE.BoxGeometry(1.6, 0.12, 0.74), mats.tealRoof, 0, 0.76, -0.58);
      // Twin circular clarifier basins
      [-0.5, 0.5].forEach((bx) => {
        addPart(g, new THREE.CylinderGeometry(0.44, 0.46, 0.28, 12), mats.plazaBorder, bx, 0.22, 0.36);
        addPart(g, new THREE.CylinderGeometry(0.38, 0.38, 0.22, 12), mats.water, bx, 0.26, 0.36);
        addPart(g, new THREE.BoxGeometry(0.76, 0.06, 0.08), mats.steel, bx, 0.39, 0.36);
      });
      // Connecting pipes
      addPart(g, new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), mats.steel, -0.5, 0.3, -0.1, Math.PI / 2, 0, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), mats.steel, 0.5, 0.3, -0.1, Math.PI / 2, 0, 0);
      break;
    }

    case 'market': {
      addPart(g, new THREE.BoxGeometry(s * 0.94, 0.07, s * 0.94), mats.sidewalk, 0, 0.035, 0, 0, 0, 0, false, true);
      // Shop body
      addPart(g, new THREE.BoxGeometry(1.48, 0.92, 1.24), mats.stuccoCream, 0, 0.53, -0.1);
      addPart(g, new THREE.BoxGeometry(1.56, 0.18, 1.32), mats.terracotta, 0, 1.06, -0.1);
      // Striped awning & shopfront display
      addPart(g, new THREE.BoxGeometry(1.36, 0.1, 0.38), mats.awningOrange, 0, 0.68, 0.65, 0.25, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.88, 0.44, 0.06), mats.windowGlow, -0.18, 0.38, 0.53);
      addPart(g, new THREE.BoxGeometry(0.28, 0.48, 0.06), mats.timber, 0.44, 0.34, 0.53);
      // Wooden fruit/produce crates out front
      addPart(g, new THREE.BoxGeometry(0.28, 0.18, 0.22), mats.timber, -0.5, 0.16, 0.72);
      addPart(g, new THREE.BoxGeometry(0.28, 0.18, 0.22), mats.foliageLight, -0.18, 0.16, 0.72);
      // Rooftop sign
      addPart(g, new THREE.BoxGeometry(0.84, 0.26, 0.1), mats.awningOrange, 0, 1.28, 0.35);
      break;
    }

    case 'workshop': {
      addPart(g, new THREE.BoxGeometry(s * 0.96, 0.07, s * 0.96), mats.plazaBorder, 0, 0.035, 0, 0, 0, 0, false, true);
      // Industrial hall
      addPart(g, new THREE.BoxGeometry(1.58, 0.98, 1.36), mats.brickWarm, 0, 0.56, 0.05);
      // Sawtooth roof ridges
      [-0.36, 0.24].forEach((rz) => {
        const prism = addPart(g, new THREE.CylinderGeometry(0.32, 0.32, 1.56, 3), mats.darkSteel, 0, 1.18, rz, 0, 0, Math.PI / 2);
        prism.scale.set(0.8, 1, 0.9);
      });
      // Smokestack
      addPart(g, new THREE.CylinderGeometry(0.11, 0.16, 1.4, 8), mats.darkSteel, -0.52, 1.35, -0.42);
      const smokeAnchor = new THREE.Object3D();
      smokeAnchor.position.set(-0.52, 2.1, -0.42);
      smokeAnchor.userData.smokeAnchor = true;
      g.add(smokeAnchor);
      // Loading bay roll-up door
      addPart(g, new THREE.BoxGeometry(0.64, 0.58, 0.06), mats.steel, 0.26, 0.36, 0.74);
      addPart(g, new THREE.BoxGeometry(0.28, 0.22, 0.06), mats.windowGlow, -0.44, 0.65, 0.74);
      break;
    }

    case 'park': {
      addPart(g, new THREE.BoxGeometry(s * 0.96, 0.07, s * 0.96), mats.foliageLight, 0, 0.035, 0, 0, 0, 0, false, true);
      // Cross gravel paths
      addPart(g, new THREE.BoxGeometry(s * 0.94, 0.03, 0.36), mats.plazaStone, 0, 0.075, 0, 0, 0, 0, false, true);
      addPart(g, new THREE.BoxGeometry(0.36, 0.03, s * 0.94), mats.plazaStone, 0, 0.075, 0, 0, 0, 0, false, true);
      // Central stone fountain
      addPart(g, new THREE.CylinderGeometry(0.45, 0.48, 0.18, 10), mats.plazaBorder, 0, 0.16, 0);
      addPart(g, new THREE.CylinderGeometry(0.38, 0.38, 0.14, 10), mats.water, 0, 0.2, 0);
      addPart(g, new THREE.CylinderGeometry(0.08, 0.12, 0.42, 8), mats.whiteTrim, 0, 0.38, 0);
      // Benches
      addPart(g, new THREE.BoxGeometry(0.42, 0.12, 0.14), mats.timber, 0, 0.15, 0.66);
      addPart(g, new THREE.BoxGeometry(0.42, 0.12, 0.14), mats.timber, 0, 0.15, -0.66);
      // Lush trees in corners
      const t1 = buildTreeGroup(mats, 1, 0.78);
      t1.position.set(-0.68, 0.07, -0.68);
      const t2 = buildTreeGroup(mats, 0, 0.72);
      t2.position.set(0.68, 0.07, 0.68);
      const t3 = buildTreeGroup(mats, 2, 0.74);
      t3.position.set(0.66, 0.07, -0.64);
      g.add(t1, t2, t3);
      break;
    }

    case 'clinic': {
      addPart(g, new THREE.BoxGeometry(s * 0.96, 0.07, s * 0.96), mats.plazaStone, 0, 0.035, 0, 0, 0, 0, false, true);
      // Main crisp medical pavilion
      addPart(g, new THREE.BoxGeometry(1.56, 1.08, 1.18), mats.whiteTrim, 0, 0.61, -0.14);
      addPart(g, new THREE.BoxGeometry(1.64, 0.12, 1.26), mats.tealRoof, 0, 1.21, -0.14);
      // Ambulance canopy wing
      addPart(g, new THREE.BoxGeometry(0.64, 0.08, 0.56), mats.tealRoof, 0.42, 0.66, 0.68);
      addPart(g, new THREE.CylinderGeometry(0.04, 0.04, 0.58, 6), mats.steel, 0.68, 0.36, 0.9);
      addPart(g, new THREE.CylinderGeometry(0.04, 0.04, 0.58, 6), mats.steel, 0.16, 0.36, 0.9);
      // Red Cross emblem on facade & roof
      addPart(g, new THREE.BoxGeometry(0.14, 0.44, 0.06), mats.clinicRed, -0.35, 0.76, 0.46);
      addPart(g, new THREE.BoxGeometry(0.44, 0.14, 0.06), mats.clinicRed, -0.35, 0.76, 0.46);
      // Windows
      addPart(g, new THREE.BoxGeometry(0.54, 0.32, 0.06), mats.windowGlow, 0.35, 0.85, 0.46);
      addPart(g, new THREE.BoxGeometry(0.32, 0.42, 0.06), mats.windowGlow, 0.42, 0.28, 0.46);
      break;
    }

    case 'school': {
      addPart(g, new THREE.BoxGeometry(s * 0.96, 0.07, s * 0.96), mats.plazaStone, 0, 0.035, 0, 0, 0, 0, false, true);
      // Wide academic hall
      addPart(g, new THREE.BoxGeometry(1.68, 0.96, 1.08), mats.brickWarm, 0, 0.55, -0.12);
      const roof = addPart(g, new THREE.ConeGeometry(1.12, 0.54, 4), mats.slateRoof, 0, 1.3, -0.12, 0, Math.PI / 4, 0);
      roof.scale.set(1.3, 1, 0.88);
      // Central clocktower
      addPart(g, new THREE.BoxGeometry(0.48, 1.82, 0.48), mats.stuccoCream, 0, 0.98, 0.18);
      addPart(g, new THREE.ConeGeometry(0.38, 0.52, 4), mats.tealRoof, 0, 2.15, 0.18, 0, Math.PI / 4, 0);
      addPart(g, new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12), mats.lampGlow, 0, 1.62, 0.43, Math.PI / 2, 0, 0);
      // Windows
      [-0.55, 0.55].forEach((wx) => {
        addPart(g, new THREE.BoxGeometry(0.34, 0.34, 0.06), mats.windowGlow, wx, 0.65, 0.43);
      });
      // Courtyard tree
      const t = buildTreeGroup(mats, 2, 0.68);
      t.position.set(-0.72, 0.07, 0.72);
      g.add(t);
      break;
    }
  }

  return g;
}

export function buildVehicleMesh(mats: PaletteMaterials, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = makeMat(colorHex, 0.38, 0.22);
  addPart(g, new THREE.BoxGeometry(0.28, 0.14, 0.52), bodyMat, 0, 0.12, 0);
  addPart(g, new THREE.BoxGeometry(0.24, 0.12, 0.26), mats.whiteTrim, 0, 0.24, -0.02);
  // Headlights
  addPart(g, new THREE.BoxGeometry(0.06, 0.04, 0.02), mats.lampGlow, -0.08, 0.12, 0.26, 0, 0, 0, false, false);
  addPart(g, new THREE.BoxGeometry(0.06, 0.04, 0.02), mats.lampGlow, 0.08, 0.12, 0.26, 0, 0, 0, false, false);
  // Wheels
  [[-0.14, 0.16], [0.14, 0.16], [-0.14, -0.16], [0.14, -0.16]].forEach(([wx, wz]) => {
    addPart(g, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 8), mats.darkSteel, wx, 0.06, wz, 0, 0, Math.PI / 2, false, false);
  });
  return g;
}

export function buildPedestrianMesh(shirtHex: number): THREE.Group {
  const g = new THREE.Group();
  const shirtMat = makeMat(shirtHex, 0.8, 0.0);
  const skinMat = makeMat(0xfcd5b5, 0.78, 0.0);
  const pantsMat = makeMat(0x1e293b, 0.85, 0.0);
  addPart(g, new THREE.BoxGeometry(0.08, 0.12, 0.06), pantsMat, 0, 0.06, 0, 0, 0, 0, false, false);
  addPart(g, new THREE.BoxGeometry(0.11, 0.13, 0.08), shirtMat, 0, 0.18, 0, 0, 0, 0, false, false);
  addPart(g, new THREE.SphereGeometry(0.055, 6, 6), skinMat, 0, 0.29, 0, 0, 0, 0, false, false);
  return g;
}

export function buildIslandEnvironment(scene: THREE.Scene, mats: PaletteMaterials): {
  waterMesh: THREE.Mesh;
  clouds: THREE.Group[];
} {
  const boardSpan = GRID_SIZE * TILE_SIZE;

  // Main buildable grass plateau (top sits cleanly at y = 0)
  const grassMat = makeMat(0x68b664, 0.92, 0.0);
  const grassGeo = new THREE.BoxGeometry(boardSpan + 0.8, 1.2, boardSpan + 0.8);
  const grassMesh = new THREE.Mesh(grassGeo, grassMat);
  grassMesh.position.set(0, -0.6, 0);
  grassMesh.receiveShadow = true;
  scene.add(grassMesh);

  // Subtle tile grid lines slightly raised to avoid Z-fighting
  const gridHelper = new THREE.GridHelper(boardSpan, GRID_SIZE, 0x3b6e3c, 0x4c874a);
  gridHelper.position.set(0, 0.015, 0);
  const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
  gridMats.forEach((m) => {
    m.transparent = true;
    m.opacity = 0.22;
    m.depthWrite = false;
  });
  scene.add(gridHelper);

  // Sandy coastal rim & rocky cliff skirt below plateau
  const sandMat = makeMat(0xe7d2a7, 0.9, 0.0);
  const sandRim = new THREE.Mesh(
    new THREE.BoxGeometry(boardSpan + 3.4, 0.9, boardSpan + 3.4),
    sandMat
  );
  sandRim.position.set(0, -1.1, 0);
  sandRim.receiveShadow = true;
  scene.add(sandRim);

  const cliffMat = makeMat(0x7c746b, 0.92, 0.02);
  const cliffBase = new THREE.Mesh(
    new THREE.CylinderGeometry(boardSpan * 0.78, boardSpan * 0.92, 3.2, 8),
    cliffMat
  );
  cliffBase.rotation.y = Math.PI / 8;
  cliffBase.position.set(0, -2.9, 0);
  scene.add(cliffBase);

  // Distant archipelago islets so horizon feels natural and rich
  const isletPositions = [
    [-38, -28, 1.2],
    [40, -32, 1.5],
    [-42, 26, 1.1],
    [38, 30, 1.3],
    [0, -46, 1.7],
  ];
  isletPositions.forEach(([ix, iz, sc], i) => {
    const islet = new THREE.Group();
    const sand = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 7.5, 1.6, 7), sandMat);
    sand.position.y = -1.2;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(4.5, 3.8, 6), grassMat);
    hill.position.y = 0.7;
    islet.add(sand, hill);
    for (let t = 0; t < 3; t++) {
      const tr = buildTreeGroup(mats, (i + t) % 3, 1.15);
      tr.position.set((t - 1) * 1.4, 1.2, (t % 2) * 1.1);
      islet.add(tr);
    }
    islet.position.set(ix, 0, iz);
    islet.scale.setScalar(sc);
    scene.add(islet);
  });

  // Vast low-poly ocean surface extending far into the horizon fog
  const waterGeo = new THREE.PlaneGeometry(360, 360, 36, 36);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1e88b8,
    roughness: 0.22,
    metalness: 0.18,
    flatShading: true,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -1.55;
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // Drifting low-poly clouds high in the sky
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  });
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 10; i++) {
    const c = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.4 + (p === 1 ? 0.6 : 0), 0),
        cloudMat
      );
      puff.position.set((p - 1) * 1.6, p === 1 ? 0.35 : 0, (p % 2) * 0.4);
      puff.scale.set(1.25, 0.72, 0.95);
      c.add(puff);
    }
    c.position.set(
      (Math.random() - 0.5) * 90,
      15 + Math.random() * 6,
      (Math.random() - 0.5) * 85
    );
    c.userData.speed = 0.45 + Math.random() * 0.45;
    scene.add(c);
    clouds.push(c);
  }

  return { waterMesh, clouds };
}
