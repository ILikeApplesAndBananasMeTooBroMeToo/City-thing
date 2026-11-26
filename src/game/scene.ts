import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BUILDINGS, GRID_SIZE, TILE_SIZE, isResidential } from './catalog';
import {
  PaletteMaterials,
  RoadNeighbors,
  buildIslandEnvironment,
  buildPedestrianMesh,
  buildStructureMesh,
  buildTreeGroup,
  buildVehicleMesh,
  createMaterialPalette,
} from './meshes';
import { keyFor } from './simulation';
import { BuildingType, PlacedBuilding, TimeOfDay, ToolMode, WeatherType } from './types';

export interface SceneCallbacks {
  onTileClick: (x: number, z: number) => void;
  onTileHover: (x: number | null, z: number | null) => void;
  onContextLost: (lost: boolean) => void;
}

interface BuildingVisual {
  uid: string;
  type: BuildingType;
  x: number;
  z: number;
  rotation: number;
  level: number;
  roadMask: string;
  group: THREE.Group;
  needSprite: THREE.Sprite | null;
  spawnAnim: number; // 0..1
}

interface VehicleAgent {
  mesh: THREE.Group;
  tileX: number;
  tileZ: number;
  nextX: number;
  nextZ: number;
  prevX: number;
  prevZ: number;
  progress: number;
  speed: number;
}

interface PedAgent {
  mesh: THREE.Group;
  cx: number;
  cz: number;
  angle: number;
  radius: number;
  speed: number;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  driftX: number;
  driftZ: number;
}

// Module-scope reusable scratch objects (zero GC in animation loop)
const _mouse = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();
const _targetSky = new THREE.Color();
const _targetSun = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();
const _smokeGeo = new THREE.DodecahedronGeometry(0.14, 0);

const RAIN_COUNT = 850;
const RAIN_SPAN = GRID_SIZE * TILE_SIZE + 16;
const RAIN_HEIGHT = 24;

export function gridToWorld(gx: number, gz: number): { x: number; z: number } {
  const half = (GRID_SIZE - 1) * 0.5;
  return {
    x: (gx - half) * TILE_SIZE,
    z: (gz - half) * TILE_SIZE,
  };
}

export function worldToGrid(wx: number, wz: number): { x: number; z: number } | null {
  const half = (GRID_SIZE - 1) * 0.5;
  const gx = Math.round(wx / TILE_SIZE + half);
  const gz = Math.round(wz / TILE_SIZE + half);
  if (gx < 0 || gx >= GRID_SIZE || gz < 0 || gz >= GRID_SIZE) return null;
  return { x: gx, z: gz };
}

export class CitySceneController {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private mats: PaletteMaterials;

  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private waterMesh: THREE.Mesh;
  private clouds: THREE.Group[];

  private rainLines: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private rainPositions: Float32Array;
  private lightningBoost = 0;
  private nextLightningTimer = 4;

  private buildingsGroup = new THREE.Group();
  private treesGroup = new THREE.Group();
  private agentsGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private previewGroup = new THREE.Group();

  private buildingVisuals = new Map<string, BuildingVisual>();
  private treeVisuals = new Map<string, THREE.Group>();
  private vehicles: VehicleAgent[] = [];
  private peds: PedAgent[] = [];
  private smokePuffs: SmokePuff[] = [];
  private smokeEmitTimer = 0;

  // Hover / Ghost / Radius Ring / Selection Ring
  private tileHighlight: THREE.Mesh;
  private tileHighlightMat: THREE.MeshBasicMaterial;
  private selectionRing: THREE.Mesh;
  private radiusRing: THREE.Mesh;
  private radiusFill: THREE.Mesh;
  private ghostMesh: THREE.Group | null = null;
  private ghostType: BuildingType | null = null;
  private ghostMaterials: THREE.MeshStandardMaterial[] = [];

  private raycaster = new THREE.Raycaster();
  private keys = new Set<string>();
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Interactive & simulation visual state
  private toolMode: ToolMode = { kind: 'build', buildingType: 'cottage' };
  private buildRotation = 0;
  private hoveredTile: { x: number; z: number } | null = null;
  private selectedTile: { x: number; z: number } | null = null;
  private currentBuildings: PlacedBuilding[] = [];
  private currentTreasury = 0;
  private timeOfDay: TimeOfDay = 'day';
  private weather: WeatherType = 'clear';
  private currentRainAlpha = 0;

  // Camera smooth focus target
  private focusTarget: THREE.Vector3 | null = null;

  // Pointer gesture tracking
  private pointerDownPos = { x: 0, y: 0 };
  private isPaintingDrag = false;
  private lastPaintedKey = '';

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bd2f2);
    this.scene.fog = new THREE.FogExp2(0x9bd2f2, 0.0085);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 320);
    this.camera.position.set(24, 24, 30);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0, 4);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI / 2.22;
    this.controls.minDistance = 13;
    this.controls.maxDistance = 70;
    this.controls.screenSpacePanning = false;
    this.controls.addEventListener('start', () => {
      this.focusTarget = null;
    });

    // 3-point warm/cool lighting rig (<= 1 shadow caster)
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x4d7c47, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.sunLight.position.set(28, 36, 22);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 110;
    const d = 30;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    this.rimLight.position.set(-24, 18, -22);
    this.scene.add(this.rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.mats = createMaterialPalette(maxAniso);

    const env = buildIslandEnvironment(this.scene, this.mats);
    this.waterMesh = env.waterMesh;
    this.clouds = env.clouds;

    this.scene.add(this.treesGroup, this.buildingsGroup, this.agentsGroup, this.fxGroup, this.previewGroup);

    // Tile highlight mesh
    this.tileHighlightMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.tileHighlight = new THREE.Mesh(
      new THREE.PlaneGeometry(TILE_SIZE * 0.96, TILE_SIZE * 0.96),
      this.tileHighlightMat
    );
    this.tileHighlight.rotation.x = -Math.PI / 2;
    this.tileHighlight.position.y = 0.03;
    this.tileHighlight.visible = false;
    this.previewGroup.add(this.tileHighlight);

    // Selection ring for inspected building
    this.selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(TILE_SIZE * 0.48, TILE_SIZE * 0.56, 4),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.rotation.z = Math.PI / 4;
    this.selectionRing.position.y = 0.04;
    this.selectionRing.visible = false;
    this.previewGroup.add(this.selectionRing);

    // Service coverage radius ring + soft fill
    this.radiusRing = new THREE.Mesh(
      new THREE.RingGeometry(0.97, 1.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    this.radiusRing.rotation.x = -Math.PI / 2;
    this.radiusRing.position.y = 0.035;
    this.radiusRing.visible = false;
    this.previewGroup.add(this.radiusRing);

    this.radiusFill = new THREE.Mesh(
      new THREE.CircleGeometry(1.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
      })
    );
    this.radiusFill.rotation.x = -Math.PI / 2;
    this.radiusFill.position.y = 0.025;
    this.radiusFill.visible = false;
    this.previewGroup.add(this.radiusFill);

    // Rain streak geometry
    this.rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * RAIN_SPAN;
      const ry = Math.random() * RAIN_HEIGHT;
      const rz = (Math.random() - 0.5) * RAIN_SPAN;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.14;
      this.rainPositions[idx + 4] = ry - 0.72;
      this.rainPositions[idx + 5] = rz - 0.06;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe7ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.clock.start();
    this.tick();
  }

  private bindEvents() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
  }

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private updateRayTile(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_mouse, this.camera);
    const hit = this.raycaster.ray.intersectPlane(_groundPlane, _hitPoint);
    if (!hit) return null;
    return worldToGrid(_hitPoint.x, _hitPoint.z);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (e.button === 0 && !e.shiftKey) {
      const isPaintTool =
        (this.toolMode.kind === 'build' && this.toolMode.buildingType === 'road') ||
        this.toolMode.kind === 'bulldoze';
      if (isPaintTool) {
        const tile = this.updateRayTile(e.clientX, e.clientY);
        if (tile) {
          this.isPaintingDrag = true;
          this.controls.enabled = false;
          this.lastPaintedKey = keyFor(tile.x, tile.z);
          this.callbacks.onTileClick(tile.x, tile.z);
        }
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const tile = this.updateRayTile(e.clientX, e.clientY);
    const prev = this.hoveredTile;
    if (tile?.x !== prev?.x || tile?.z !== prev?.z) {
      this.hoveredTile = tile;
      this.callbacks.onTileHover(tile ? tile.x : null, tile ? tile.z : null);
      this.refreshPreview();
    }

    if (this.isPaintingDrag && tile) {
      const k = keyFor(tile.x, tile.z);
      if (k !== this.lastPaintedKey) {
        this.lastPaintedKey = k;
        this.callbacks.onTileClick(tile.x, tile.z);
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.isPaintingDrag) {
      this.isPaintingDrag = false;
      this.controls.enabled = true;
      return;
    }

    if (e.button !== 0 || e.shiftKey) return;
    // Only treat as click if pointer didn't drag orbit camera
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return;

    // Ignore clicks that originated on HUD overlay elements
    if (e.target !== this.renderer.domElement) return;

    const tile = this.updateRayTile(e.clientX, e.clientY);
    if (tile) {
      this.callbacks.onTileClick(tile.x, tile.z);
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
  };

  public setToolMode(mode: ToolMode, rotation: number, treasury: number) {
    this.toolMode = mode;
    this.buildRotation = rotation;
    this.currentTreasury = treasury;
    this.refreshPreview();
  }

  public setSelectedTile(tile: { x: number; z: number } | null) {
    this.selectedTile = tile;
    this.refreshSelectionRing();
  }

  public setEnvironmentState(timeOfDay: TimeOfDay, weather: WeatherType) {
    this.timeOfDay = timeOfDay;
    this.weather = weather;
  }

  public focusTile(gx: number, gz: number) {
    const w = gridToWorld(gx, gz);
    this.focusTarget = new THREE.Vector3(w.x, 0, w.z);
  }

  public resetCamera() {
    this.focusTarget = new THREE.Vector3(0, 0, 4);
  }

  public syncWorld(
    buildings: PlacedBuilding[],
    naturalTrees: Array<{ x: number; z: number; variant: number }>,
    treasury: number
  ) {
    this.currentBuildings = buildings;
    this.currentTreasury = treasury;

    // Build road occupancy lookup for auto-tiling roads
    const roadSet = new Set<string>();
    for (const b of buildings) {
      if (b.type === 'road') roadSet.add(keyFor(b.x, b.z));
    }

    const getRoadNeighbors = (x: number, z: number): RoadNeighbors => ({
      n: roadSet.has(keyFor(x, z - 1)) || z === GRID_SIZE - 1 && x === 9,
      s: roadSet.has(keyFor(x, z + 1)) || z === GRID_SIZE - 1 && x === 9,
      e: roadSet.has(keyFor(x + 1, z)),
      w: roadSet.has(keyFor(x - 1, z)),
    });

    const nextIds = new Set(buildings.map((b) => b.uid));

    // Remove demolished visuals
    for (const [uid, vis] of this.buildingVisuals.entries()) {
      if (!nextIds.has(uid)) {
        this.buildingsGroup.remove(vis.group);
        this.buildingVisuals.delete(uid);
      }
    }

    // Add or update buildings
    for (const b of buildings) {
      const roadNb = b.type === 'road' ? getRoadNeighbors(b.x, b.z) : { n: false, e: false, s: false, w: false };
      const roadMask = b.type === 'road' ? `${roadNb.n}${roadNb.e}${roadNb.s}${roadNb.w}` : '';
      const existing = this.buildingVisuals.get(b.uid);

      const needsRebuild =
        !existing ||
        existing.type !== b.type ||
        existing.level !== b.level ||
        existing.roadMask !== roadMask;

      if (needsRebuild) {
        if (existing) {
          this.buildingsGroup.remove(existing.group);
        }
        const group = buildStructureMesh(b.type, this.mats, b.level, roadNb);
        const worldPos = gridToWorld(b.x, b.z);
        group.position.set(worldPos.x, 0, worldPos.z);
        group.rotation.y = (b.rotation * Math.PI) / 2;

        const isBrandNew = !existing && Date.now() - b.createdAt < 1500;
        const vis: BuildingVisual = {
          uid: b.uid,
          type: b.type,
          x: b.x,
          z: b.z,
          rotation: b.rotation,
          level: b.level,
          roadMask,
          group,
          needSprite: null,
          spawnAnim: isBrandNew ? 0.15 : 1,
        };
        if (isBrandNew) {
          group.scale.set(1, 0.15, 1);
        }
        this.buildingsGroup.add(group);
        this.buildingVisuals.set(b.uid, vis);
      }

      // Sync floating missing-need badge sprite
      const vis = this.buildingVisuals.get(b.uid)!;
      const missing = b.needs.primaryMissingNeed;
      if (missing && b.type !== 'road' && b.type !== 'plaza') {
        const tex = this.mats.needTextures[missing];
        if (!vis.needSprite) {
          const spMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
          const sprite = new THREE.Sprite(spMat);
          sprite.scale.set(0.9, 0.9, 1);
          sprite.position.set(0, b.type === 'apartment' ? 3.2 : 2.3, 0);
          vis.group.add(sprite);
          vis.needSprite = sprite;
        } else if (vis.needSprite.material.map !== tex) {
          vis.needSprite.material.map = tex;
          vis.needSprite.material.needsUpdate = true;
        }
        vis.needSprite.visible = true;
      } else if (vis.needSprite) {
        vis.needSprite.visible = false;
      }
    }

    // Sync natural perimeter trees
    const treeKeys = new Set(naturalTrees.map((t) => keyFor(t.x, t.z)));
    for (const [tk, grp] of this.treeVisuals.entries()) {
      if (!treeKeys.has(tk)) {
        this.treesGroup.remove(grp);
        this.treeVisuals.delete(tk);
      }
    }
    for (const t of naturalTrees) {
      const tk = keyFor(t.x, t.z);
      if (!this.treeVisuals.has(tk)) {
        const tree = buildTreeGroup(this.mats, t.variant, 0.95);
        const wp = gridToWorld(t.x, t.z);
        tree.position.set(wp.x, 0, wp.z);
        this.treesGroup.add(tree);
        this.treeVisuals.set(tk, tree);
      }
    }

    this.syncAgents(buildings);
    this.refreshPreview();
    this.refreshSelectionRing();
  }

  private syncAgents(buildings: PlacedBuilding[]) {
    const roadTiles = buildings.filter((b) => b.type === 'road');
    const desiredCars = Math.min(14, Math.floor(roadTiles.length / 3));

    while (this.vehicles.length < desiredCars && roadTiles.length > 0) {
      const start = roadTiles[Math.floor(Math.random() * roadTiles.length)];
      const carColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x10b981, 0xf97316, 0x94a3b8];
      const mesh = buildVehicleMesh(this.mats, carColors[this.vehicles.length % carColors.length]);
      const wp = gridToWorld(start.x, start.z);
      mesh.position.set(wp.x, 0.08, wp.z);
      this.agentsGroup.add(mesh);
      this.vehicles.push({
        mesh,
        tileX: start.x,
        tileZ: start.z,
        nextX: start.x,
        nextZ: start.z,
        prevX: start.x,
        prevZ: start.z,
        progress: 1,
        speed: 0.9 + Math.random() * 0.45,
      });
    }
    while (this.vehicles.length > desiredCars) {
      const removed = this.vehicles.pop()!;
      this.agentsGroup.remove(removed.mesh);
    }

    // Pedestrians around parks, plazas, and cottages
    const hubs = buildings.filter(
      (b) => b.type === 'plaza' || b.type === 'park' || b.type === 'market' || isResidential(b.type)
    );
    const desiredPeds = Math.min(20, hubs.length * 2);
    while (this.peds.length < desiredPeds && hubs.length > 0) {
      const hub = hubs[this.peds.length % hubs.length];
      const wp = gridToWorld(hub.x, hub.z);
      const colors = [0x38bdf8, 0xf472b6, 0xfbbf24, 0x34d399, 0xa78bfa];
      const mesh = buildPedestrianMesh(colors[this.peds.length % colors.length]);
      this.agentsGroup.add(mesh);
      this.peds.push({
        mesh,
        cx: wp.x,
        cz: wp.z,
        angle: Math.random() * Math.PI * 2,
        radius: 0.55 + Math.random() * 0.45,
        speed: 0.65 + Math.random() * 0.5,
      });
    }
    while (this.peds.length > desiredPeds) {
      const removed = this.peds.pop()!;
      this.agentsGroup.remove(removed.mesh);
    }
  }

  private refreshSelectionRing() {
    if (!this.selectedTile) {
      this.selectionRing.visible = false;
      if (this.toolMode.kind !== 'build') {
        this.radiusRing.visible = false;
        this.radiusFill.visible = false;
      }
      return;
    }

    const wp = gridToWorld(this.selectedTile.x, this.selectedTile.z);
    this.selectionRing.position.set(wp.x, 0.045, wp.z);
    this.selectionRing.visible = true;

    const b = this.currentBuildings.find(
      (item) => item.x === this.selectedTile!.x && item.z === this.selectedTile!.z
    );
    if (b && this.toolMode.kind !== 'build') {
      const def = BUILDINGS[b.type];
      if (def.serviceRadius > 0) {
        const r = def.serviceRadius * TILE_SIZE;
        this.radiusRing.position.set(wp.x, 0.035, wp.z);
        this.radiusRing.scale.setScalar(r);
        this.radiusRing.visible = true;
        this.radiusFill.position.set(wp.x, 0.025, wp.z);
        this.radiusFill.scale.setScalar(r);
        this.radiusFill.visible = true;
      } else {
        this.radiusRing.visible = false;
        this.radiusFill.visible = false;
      }
    }
  }

  private refreshPreview() {
    if (!this.hoveredTile || this.toolMode.kind === 'inspect') {
      this.tileHighlight.visible = false;
      if (this.ghostMesh) this.ghostMesh.visible = false;
      if (this.toolMode.kind === 'build') {
        this.radiusRing.visible = false;
        this.radiusFill.visible = false;
      }
      return;
    }

    const { x, z } = this.hoveredTile;
    const wp = gridToWorld(x, z);
    const occupied = this.currentBuildings.find((b) => b.x === x && b.z === z);

    this.tileHighlight.position.set(wp.x, 0.03, wp.z);
    this.tileHighlight.visible = true;

    if (this.toolMode.kind === 'bulldoze') {
      this.tileHighlightMat.color.setHex(occupied ? 0xf43f5e : 0x64748b);
      if (this.ghostMesh) this.ghostMesh.visible = false;
      return;
    }

    const bType = this.toolMode.buildingType;
    const def = BUILDINGS[bType];
    const canAfford = this.currentTreasury >= def.cost;
    const valid = !occupied && canAfford;

    this.tileHighlightMat.color.setHex(valid ? 0x34d399 : 0xf43f5e);

    if (this.ghostType !== bType) {
      if (this.ghostMesh) {
        this.previewGroup.remove(this.ghostMesh);
      }
      this.ghostMaterials = [];
      const ghost = buildStructureMesh(bType, this.mats, 1, { n: true, e: false, s: true, w: false });
      ghost.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          const m = (mesh.material as THREE.MeshStandardMaterial).clone();
          m.transparent = true;
          m.opacity = 0.62;
          mesh.material = m;
          this.ghostMaterials.push(m);
        }
      });
      this.ghostMesh = ghost;
      this.ghostType = bType;
      this.previewGroup.add(ghost);
    }

    if (this.ghostMesh) {
      this.ghostMesh.position.set(wp.x, 0.02, wp.z);
      this.ghostMesh.rotation.y = (this.buildRotation * Math.PI) / 2;
      this.ghostMesh.visible = !occupied;
      const tint = valid ? 0xffffff : 0xff7b89;
      this.ghostMaterials.forEach((m) => m.emissive.setHex(valid ? 0x000000 : 0x7f1d1d).multiplyScalar(valid ? 0 : 1));
      if (!valid) {
        this.ghostMaterials.forEach((m) => m.color.setHex(tint));
      }
    }

    if (def.serviceRadius > 0) {
      const r = def.serviceRadius * TILE_SIZE;
      this.radiusRing.position.set(wp.x, 0.035, wp.z);
      this.radiusRing.scale.setScalar(r);
      this.radiusRing.visible = true;
      this.radiusFill.position.set(wp.x, 0.025, wp.z);
      this.radiusFill.scale.setScalar(r);
      this.radiusFill.visible = true;
      const ringCol = def.serviceType === 'pollution' ? 0xf59e0b : 0x38bdf8;
      (this.radiusRing.material as THREE.MeshBasicMaterial).color.setHex(ringCol);
      (this.radiusFill.material as THREE.MeshBasicMaterial).color.setHex(ringCol);
    } else {
      this.radiusRing.visible = false;
      this.radiusFill.visible = false;
    }
  }

  private updateAtmosphere(dt: number, elapsed: number) {
    // Base target colors from TimeOfDay
    let skyHex = 0x9bd2f2;
    let sunHex = 0xfff1d6;
    let sunInt = 1.85;
    let hemiSkyHex = 0xdbeafe;
    let hemiGndHex = 0x4d7c47;
    let hemiInt = 0.72;
    let windowEmissive = 0.1;
    let lampEmissive = 0.1;
    let sunPos: [number, number, number] = [28, 36, 22];

    if (this.timeOfDay === 'golden') {
      skyHex = 0xf4a882;
      sunHex = 0xffa654;
      sunInt = 1.75;
      hemiSkyHex = 0xfde68a;
      hemiGndHex = 0x574c3f;
      hemiInt = 0.62;
      windowEmissive = 0.85;
      lampEmissive = 1.1;
      sunPos = [34, 15, -18];
    } else if (this.timeOfDay === 'night') {
      skyHex = 0x11192e;
      sunHex = 0x8bb8ff;
      sunInt = 0.72;
      hemiSkyHex = 0x334155;
      hemiGndHex = 0x0f172a;
      hemiInt = 0.48;
      windowEmissive = 1.65;
      lampEmissive = 1.9;
      sunPos = [-22, 28, -20];
    }

    // Weather atmosphere modifiers
    const isRain = this.weather === 'rain';
    const isStorm = this.weather === 'storm';

    _targetSky.setHex(skyHex);
    _targetSun.setHex(sunHex);
    _targetHemiSky.setHex(hemiSkyHex);
    _targetHemiGround.setHex(hemiGndHex);

    if (isRain) {
      _targetSky.lerp(new THREE.Color(0x5b6e82), 0.58);
      sunInt *= 0.62;
      hemiInt *= 0.85;
      windowEmissive = Math.max(windowEmissive, 0.75);
      lampEmissive = Math.max(lampEmissive, 0.85);
    } else if (isStorm) {
      _targetSky.lerp(new THREE.Color(0x283548), 0.78);
      sunInt *= 0.42;
      hemiInt *= 0.7;
      windowEmissive = Math.max(windowEmissive, 1.15);
      lampEmissive = Math.max(lampEmissive, 1.25);

      this.nextLightningTimer -= dt;
      if (this.nextLightningTimer <= 0) {
        this.lightningBoost = 2.6;
        this.nextLightningTimer = 4.5 + Math.random() * 7;
      }
    }

    this.lightningBoost = THREE.MathUtils.damp(this.lightningBoost, 0, 12, dt);

    const bg = this.scene.background as THREE.Color;
    bg.lerp(_targetSky, 1 - Math.exp(-2.2 * dt));
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(bg);
      const targetFogDensity = isStorm ? 0.0155 : isRain ? 0.0125 : 0.0082;
      this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, targetFogDensity, 2.5, dt);
    }

    this.sunLight.color.lerp(_targetSun, 1 - Math.exp(-2.5 * dt));
    this.sunLight.intensity = THREE.MathUtils.damp(
      this.sunLight.intensity,
      sunInt + this.lightningBoost,
      3.5,
      dt
    );
    this.sunLight.position.x = THREE.MathUtils.damp(this.sunLight.position.x, sunPos[0], 2.2, dt);
    this.sunLight.position.y = THREE.MathUtils.damp(this.sunLight.position.y, sunPos[1], 2.2, dt);
    this.sunLight.position.z = THREE.MathUtils.damp(this.sunLight.position.z, sunPos[2], 2.2, dt);

    this.hemiLight.color.lerp(_targetHemiSky, 1 - Math.exp(-2.5 * dt));
    this.hemiLight.groundColor.lerp(_targetHemiGround, 1 - Math.exp(-2.5 * dt));
    this.hemiLight.intensity = THREE.MathUtils.damp(
      this.hemiLight.intensity,
      hemiInt + this.lightningBoost * 0.35,
      3,
      dt
    );

    this.mats.windowGlow.emissiveIntensity = THREE.MathUtils.damp(
      this.mats.windowGlow.emissiveIntensity,
      windowEmissive,
      3,
      dt
    );
    this.mats.lampGlow.emissiveIntensity = THREE.MathUtils.damp(
      this.mats.lampGlow.emissiveIntensity,
      lampEmissive,
      3,
      dt
    );

    // Wet glossy asphalt during rain/storm
    const targetAsphaltRoughness = isRain || isStorm ? 0.28 : 0.92;
    this.mats.asphalt.roughness = THREE.MathUtils.damp(
      this.mats.asphalt.roughness,
      targetAsphaltRoughness,
      1.8,
      dt
    );

    // Rain particle transition & movement
    const targetRainAlpha = isStorm ? 0.85 : isRain ? 0.55 : 0;
    this.currentRainAlpha = THREE.MathUtils.damp(this.currentRainAlpha, targetRainAlpha, 2.5, dt);
    this.rainMat.opacity = this.currentRainAlpha;
    this.rainLines.visible = this.currentRainAlpha > 0.02;

    if (this.rainLines.visible) {
      const fallSpeed = isStorm ? 26 : 19;
      const windDrift = isStorm ? 5.2 : 2.6;
      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const idx = i * 6;
        arr[idx] -= windDrift * dt;
        arr[idx + 1] -= fallSpeed * dt;
        arr[idx + 2] -= windDrift * 0.4 * dt;

        if (arr[idx + 1] < 0) {
          arr[idx] = (Math.random() - 0.5) * RAIN_SPAN;
          arr[idx + 1] = RAIN_HEIGHT;
          arr[idx + 2] = (Math.random() - 0.5) * RAIN_SPAN;
        }
        arr[idx + 3] = arr[idx] - (isStorm ? 0.24 : 0.13);
        arr[idx + 4] = arr[idx + 1] - (isStorm ? 0.95 : 0.68);
        arr[idx + 5] = arr[idx + 2] - (isStorm ? 0.1 : 0.05);
      }
      posAttr.needsUpdate = true;
    }

    // Gentle cloud drift
    const windSpeedMult = this.weather === 'breeze' || isStorm ? 2.4 : isRain ? 1.5 : 1.0;
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * windSpeedMult * dt;
      if (c.position.x > 52) c.position.x = -52;
    }

    // Subtle ocean bob
    this.waterMesh.position.y = -1.55 + Math.sin(elapsed * 1.1) * 0.05;
  }

  private updateBuildingsAndAgents(dt: number, elapsed: number) {
    const turbineSpeed =
      this.weather === 'breeze' || this.weather === 'storm'
        ? 4.6
        : this.weather === 'rain'
        ? 3.3
        : 2.3;

    this.smokeEmitTimer += dt;
    const emitSmoke = this.smokeEmitTimer > 0.55;
    if (emitSmoke) this.smokeEmitTimer = 0;

    for (const vis of this.buildingVisuals.values()) {
      // Pop-in spawn animation
      if (vis.spawnAnim < 1) {
        vis.spawnAnim = Math.min(1, vis.spawnAnim + dt * 5.2);
        const s = 1 - Math.pow(1 - vis.spawnAnim, 3);
        vis.group.scale.set(1, Math.max(0.15, s), 1);
      }

      // Bob need sprite gently
      if (vis.needSprite && vis.needSprite.visible) {
        const baseH = vis.type === 'apartment' ? 3.25 : 2.35;
        vis.needSprite.position.y = baseH + Math.sin(elapsed * 3.1 + vis.x) * 0.12;
      }

      // Spin turbine blades & emit workshop smoke
      vis.group.traverse((child) => {
        if (child.userData.spinRotor) {
          child.rotation.z -= turbineSpeed * dt;
        }
        if (emitSmoke && child.userData.smokeAnchor && this.smokePuffs.length < 36) {
          const worldAnchor = new THREE.Vector3();
          child.getWorldPosition(worldAnchor);
          const puff = new THREE.Mesh(_smokeGeo, this.mats.smoke.clone());
          puff.position.copy(worldAnchor);
          this.fxGroup.add(puff);
          this.smokePuffs.push({
            mesh: puff,
            age: 0,
            maxAge: 2.2,
            driftX: (Math.random() - 0.3) * 0.4,
            driftZ: (Math.random() - 0.5) * 0.3,
          });
        }
      });
    }

    // Update smoke puffs
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.fxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.smokePuffs.splice(i, 1);
      } else {
        const t = p.age / p.maxAge;
        p.mesh.position.y += dt * 0.85;
        p.mesh.position.x += p.driftX * dt;
        p.mesh.position.z += p.driftZ * dt;
        p.mesh.scale.setScalar(1 + t * 1.8);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - t) * 0.6;
      }
    }

    // Move vehicles along road network
    const roadSet = new Set<string>();
    for (const b of this.currentBuildings) {
      if (b.type === 'road') roadSet.add(keyFor(b.x, b.z));
    }
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const v of this.vehicles) {
      v.progress += dt * v.speed;
      if (v.progress >= 1) {
        v.progress = 0;
        const curX = v.nextX;
        const curZ = v.nextZ;
        const options: Array<[number, number]> = [];
        for (const [dx, dz] of dirs) {
          const nx = curX + dx;
          const nz = curZ + dz;
          if (roadSet.has(keyFor(nx, nz))) {
            options.push([nx, nz]);
          }
        }
        const nonBacktrack = options.filter(([nx, nz]) => !(nx === v.prevX && nz === v.prevZ));
        const pool = nonBacktrack.length > 0 ? nonBacktrack : options;
        v.prevX = curX;
        v.prevZ = curZ;
        v.tileX = curX;
        v.tileZ = curZ;
        if (pool.length > 0) {
          const pick = pool[Math.floor(Math.random() * pool.length)];
          v.nextX = pick[0];
          v.nextZ = pick[1];
        } else {
          v.nextX = curX;
          v.nextZ = curZ;
        }
      }
      const fromW = gridToWorld(v.tileX, v.tileZ);
      const toW = gridToWorld(v.nextX, v.nextZ);
      const wx = THREE.MathUtils.lerp(fromW.x, toW.x, v.progress);
      const wz = THREE.MathUtils.lerp(fromW.z, toW.z, v.progress);
      // Slight right-hand lane offset
      const dx = toW.x - fromW.x;
      const dz = toW.z - fromW.z;
      const len = Math.hypot(dx, dz) || 1;
      const laneOffset = 0.24;
      v.mesh.position.set(wx - (dz / len) * laneOffset, 0.09, wz + (dx / len) * laneOffset);
      if (Math.abs(dx) + Math.abs(dz) > 0.01) {
        v.mesh.rotation.y = Math.atan2(dx, dz);
      }
    }

    // Stroll pedestrians
    for (const p of this.peds) {
      p.angle += p.speed * dt;
      const px = p.cx + Math.cos(p.angle) * p.radius;
      const pz = p.cz + Math.sin(p.angle) * p.radius;
      p.mesh.position.set(px, 0.08 + Math.abs(Math.sin(p.angle * 6)) * 0.03, pz);
    }
  }

  private updateCameraControls(dt: number) {
    // Keyboard WASD / Arrow panning relative to camera horizontal direction
    const panSpeed = 22 * dt;
    let forward = 0;
    let right = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;

    if (forward !== 0 || right !== 0) {
      this.focusTarget = null;
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      dir.y = 0;
      dir.normalize();
      const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const move = new THREE.Vector3()
        .addScaledVector(dir, forward * panSpeed)
        .addScaledVector(side, right * panSpeed);
      this.camera.position.add(move);
      this.controls.target.add(move);
    }

    if (this.focusTarget) {
      const prevTarget = this.controls.target.clone();
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.focusTarget.x, 5.5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.focusTarget.z, 5.5, dt);
      const deltaMove = this.controls.target.clone().sub(prevTarget);
      this.camera.position.add(deltaMove);
      if (this.controls.target.distanceTo(this.focusTarget) < 0.08) {
        this.focusTarget = null;
      }
    }

    // Clamp target within island bounds
    const maxBound = (GRID_SIZE * TILE_SIZE) * 0.55;
    this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x, -maxBound, maxBound);
    this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z, -maxBound, maxBound);

    this.controls.update();
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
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

  private tick = () => {
    if (this.disposed) return;
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.getElapsedTime();

    this.updateCameraControls(dt);
    this.updateAtmosphere(dt, elapsed);
    this.updateBuildingsAndAgents(dt, elapsed);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);

    this.controls.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
