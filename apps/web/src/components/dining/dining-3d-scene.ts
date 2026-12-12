import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  diningLightingForHour,
  layoutDiningTables3D,
  type DiningFloor3DLayout,
  type DiningTable3DItem,
  type DiningTable3DState,
  type PlacedDiningTable3D,
} from './dining-3d-layout';

export type DiningCameraPreset = 'overview' | 'floor' | 'top';

export interface DiningHoverInfo {
  table: DiningTable3DItem;
  screenX: number;
  screenY: number;
}

export interface DiningSceneOptions {
  canvas: HTMLCanvasElement;
  items: DiningTable3DItem[];
  hour: number;
  reducedMotion: boolean;
  onHover: (info: DiningHoverInfo | null) => void;
  onSelectTable: (tableId: string) => void;
  onReady?: () => void;
  onError?: (message: string) => void;
}

export interface DiningSceneController {
  updateTables(items: DiningTable3DItem[]): void;
  setHour(hour: number): void;
  setPreset(preset: DiningCameraPreset): void;
  setOverlayVisible(visible: boolean): void;
  dispose(): void;
}

const STATE_COLORS: Record<DiningTable3DState, string> = {
  free: '#10b981',
  selected: '#006a4e',
  booked: '#fb7185',
  'too-small': '#94a3b8',
};

/** Returns true only when a table can be selected by the visitor. */
export function isDiningTableInteractive(state: DiningTable3DState): boolean {
  return state === 'free' || state === 'selected';
}

/** Maps a dining table state to its 3D ring hex color. */
export function colorForDiningTableState(state: DiningTable3DState): string {
  return STATE_COLORS[state];
}

/** Computes camera position and look-at target for any dining floor layout. */
export function computeDiningCameraPreset(
  preset: DiningCameraPreset,
  layout: DiningFloor3DLayout,
): { pos: [number, number, number]; target: [number, number, number] } {
  const cx = (layout.bounds.minX + layout.bounds.maxX) * 0.5;
  const cz = (layout.bounds.minZ + layout.bounds.maxZ) * 0.5;
  const span = Math.max(10, layout.roomWidth, layout.roomDepth);

  if (preset === 'floor') {
    return {
      pos: [cx - span * 0.18, 2.1, layout.bounds.maxZ + 4.8],
      target: [cx, 0.9, cz - 1.2],
    };
  }
  if (preset === 'top') {
    return {
      pos: [cx, Math.max(12, span * 1.05), cz + 1.5],
      target: [cx, 0, cz],
    };
  }
  return {
    pos: [cx + span * 0.42, Math.max(7.2, span * 0.52), layout.bounds.maxZ + span * 0.48],
    target: [cx, 0.7, cz],
  };
}

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function easeCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function createOakFloorTexture(size = 512): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c89e72';
    ctx.fillRect(0, 0, size, size);
    const rows = 8;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (size * 0.25);
      for (let k = -1; k < 3; k++) {
        const x = k * (size * 0.5) + offset;
        const tone = ((r * 7 + k * 13) & 3) * 6 - 9;
        ctx.fillStyle = `rgb(${198 + tone}, ${156 + tone}, ${112 + tone})`;
        ctx.fillRect(x + 1, y + 1, size * 0.5 - 2, rowH - 2);
      }
      ctx.fillStyle = 'rgba(92, 62, 36, 0.28)';
      ctx.fillRect(0, y, size, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface TableVisualEntry {
  placed: PlacedDiningTable3D;
  ring: THREE.Mesh;
  disc: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  discMat: THREE.MeshBasicMaterial;
  topMat: THREE.MeshStandardMaterial;
  hitMesh: THREE.Mesh;
}

/**
 * Mounts a procedural Three.js 3D dining floor onto the given canvas.
 * Adapts to any admin-managed venue table count and seat configuration.
 */
export function mountDining3DScene(options: DiningSceneOptions): DiningSceneController {
  const { canvas, reducedMotion, onHover, onSelectTable, onReady, onError } = options;
  let disposed = false;
  let rafId = 0;

  let currentItems = options.items;
  let currentLayout = layoutDiningTables3D(currentItems);
  let overlayVisible = true;
  let hoverIdx = -1;

  const texturesToDispose: THREE.Texture[] = [];
  const baseGeometries: THREE.BufferGeometry[] = [];
  const baseMaterials: THREE.Material[] = [];

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    onError?.('WebGL could not be initialized in this browser.');
    return {
      updateTables: () => {},
      setHour: () => {},
      setPreset: () => {},
      setOverlayVisible: () => {},
      dispose: () => {},
    };
  }

  const lowPower = (navigator.hardwareConcurrency || 8) <= 4 || window.innerWidth <= 720;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#eef2ef');
  scene.fog = new THREE.Fog('#eef2ef', 28, 70);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.2, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = THREE.MathUtils.degToRad(84);
  controls.minDistance = 4;
  controls.maxDistance = 48;

  const initPose = computeDiningCameraPreset('overview', currentLayout);
  camera.position.set(...initPose.pos);
  controls.target.set(...initPose.target);
  controls.update();

  // Lighting
  const hemiLight = new THREE.HemisphereLight('#f8fafc', '#d6c3a5', 0.9);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fff5e4', 1.35);
  keyLight.position.set(10, 16, 12);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  Object.assign(keyLight.shadow.camera, {
    left: -18,
    right: 18,
    top: 18,
    bottom: -18,
    near: 1,
    far: 55,
  });
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  // Shared materials
  const floorTex = createOakFloorTexture(lowPower ? 256 : 512);
  texturesToDispose.push(floorTex);

  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f5f4ef', roughness: 0.9 });
  const wainscotMat = new THREE.MeshStandardMaterial({ color: '#d8cbb8', roughness: 0.78 });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: '#cce7f5',
    emissive: '#a5d8f3',
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.1,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.6 });
  const chairWoodMat = new THREE.MeshStandardMaterial({ color: '#7c5334', roughness: 0.55 });
  const chairPadMat = new THREE.MeshStandardMaterial({ color: '#e7e2d8', roughness: 0.85 });
  const plateMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 });
  const pendantShadeMat = new THREE.MeshStandardMaterial({ color: '#c9a05a', metalness: 0.75, roughness: 0.3 });
  const pendantBulbMat = new THREE.MeshStandardMaterial({
    color: '#fff3d6',
    emissive: '#ffcf87',
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });
  const potMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8 });
  const plantMat = new THREE.MeshStandardMaterial({ color: '#2f7a4d', roughness: 0.75 });
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  baseMaterials.push(
    floorMat,
    wallMat,
    wainscotMat,
    windowGlassMat,
    frameMat,
    chairWoodMat,
    chairPadMat,
    plateMat,
    pendantShadeMat,
    pendantBulbMat,
    potMat,
    plantMat,
    hitMat,
  );

  // Reusable furniture geometries
  const legGeo = new THREE.CylinderGeometry(0.035, 0.03, 0.74, 10);
  const pedestalGeo = new THREE.CylinderGeometry(0.05, 0.26, 0.74, 16);
  const plateGeo = new THREE.CylinderGeometry(0.13, 0.1, 0.02, 18);
  const chairSeatGeo = new THREE.BoxGeometry(0.42, 0.05, 0.42);
  const chairBackGeo = new THREE.BoxGeometry(0.42, 0.36, 0.05);
  const chairLegGeo = new THREE.CylinderGeometry(0.02, 0.016, 0.44, 8);
  const cordGeo = new THREE.CylinderGeometry(0.008, 0.008, 1.35, 6);
  const shadeGeo = new THREE.ConeGeometry(0.24, 0.18, 18, 1, true);
  const bulbGeo = new THREE.SphereGeometry(0.06, 12, 12);
  const potGeo = new THREE.CylinderGeometry(0.28, 0.2, 0.5, 14);
  const leafGeo = new THREE.ConeGeometry(0.55, 1.15, 7);
  baseGeometries.push(
    legGeo,
    pedestalGeo,
    plateGeo,
    chairSeatGeo,
    chairBackGeo,
    chairLegGeo,
    cordGeo,
    shadeGeo,
    bulbGeo,
    potGeo,
    leafGeo,
  );

  // Dynamic room + tables container
  const roomGroup = new THREE.Group();
  const tablesGroup = new THREE.Group();
  scene.add(roomGroup, tablesGroup);

  const dynamicGeos: THREE.BufferGeometry[] = [];
  const dynamicMats: THREE.Material[] = [];
  let entries: TableVisualEntry[] = [];
  let hitMeshes: THREE.Mesh[] = [];

  function clearDynamicGroups(): void {
    roomGroup.clear();
    tablesGroup.clear();
    dynamicGeos.forEach((g) => g.dispose());
    dynamicMats.forEach((m) => m.dispose());
    dynamicGeos.length = 0;
    dynamicMats.length = 0;
    entries = [];
    hitMeshes = [];
  }

  function buildRoom(layout: DiningFloor3DLayout): void {
    const { roomWidth: w, roomDepth: d } = layout;
    const floorGeo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    dynamicGeos.push(floorGeo);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    roomGroup.add(floor);

    const wallH = 4.2;
    const backWallGeo = new THREE.BoxGeometry(w, wallH, 0.2);
    const sideWallGeo = new THREE.BoxGeometry(0.2, wallH, d);
    const wainscotBackGeo = new THREE.BoxGeometry(w, 1.0, 0.24);
    const wainscotSideGeo = new THREE.BoxGeometry(0.24, 1.0, d);
    dynamicGeos.push(backWallGeo, sideWallGeo, wainscotBackGeo, wainscotSideGeo);

    const backWall = new THREE.Mesh(backWallGeo, wallMat);
    backWall.position.set(0, wallH / 2, -d / 2);
    backWall.receiveShadow = true;
    roomGroup.add(backWall);

    const backWain = new THREE.Mesh(wainscotBackGeo, wainscotMat);
    backWain.position.set(0, 0.5, -d / 2 + 0.02);
    roomGroup.add(backWain);

    // Coastal view windows along the back wall
    const winW = Math.max(3, w - 3.6);
    const winGeo = new THREE.PlaneGeometry(winW, 2.2);
    dynamicGeos.push(winGeo);
    const win = new THREE.Mesh(winGeo, windowGlassMat);
    win.position.set(0, 2.45, -d / 2 + 0.12);
    roomGroup.add(win);

    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(sideWallGeo, wallMat);
      side.position.set(sx * (w / 2), wallH / 2, 0);
      side.receiveShadow = true;
      roomGroup.add(side);

      const sideWain = new THREE.Mesh(wainscotSideGeo, wainscotMat);
      sideWain.position.set(sx * (w / 2 - 0.02), 0.5, 0);
      roomGroup.add(sideWain);

      // Corner potted plant
      const plantGroup = new THREE.Group();
      const pot = new THREE.Mesh(potGeo, potMat);
      pot.position.y = 0.25;
      pot.castShadow = true;
      const foliage = new THREE.Mesh(leafGeo, plantMat);
      foliage.position.y = 0.95;
      foliage.castShadow = true;
      plantGroup.add(pot, foliage);
      plantGroup.position.set(sx * (w / 2 - 0.85), 0, -d / 2 + 0.85);
      roomGroup.add(plantGroup);
    }
  }

  function buildTablesAndChairs(layout: DiningFloor3DLayout): void {
    layout.tables.forEach((placed, idx) => {
      const tableGrp = new THREE.Group();
      tableGrp.position.set(placed.x, 0, placed.z);

      const topMat = new THREE.MeshStandardMaterial({
        color: '#8b5e3c',
        roughness: 0.42,
        metalness: 0.05,
      });
      dynamicMats.push(topMat);

      let topGeo: THREE.BufferGeometry;
      if (placed.shape === 'round') {
        topGeo = new THREE.CylinderGeometry(placed.width / 2, placed.width / 2, 0.06, 28);
        const ped = new THREE.Mesh(pedestalGeo, frameMat);
        ped.position.y = 0.37;
        ped.castShadow = true;
        tableGrp.add(ped);
      } else {
        topGeo = new THREE.BoxGeometry(placed.width, 0.06, placed.depth);
        const lx = placed.width / 2 - 0.12;
        const lz = placed.depth / 2 - 0.12;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const leg = new THREE.Mesh(legGeo, frameMat);
            leg.position.set(sx * lx, 0.37, sz * lz);
            leg.castShadow = true;
            tableGrp.add(leg);
          }
        }
      }
      dynamicGeos.push(topGeo);

      const topMesh = new THREE.Mesh(topGeo, topMat);
      topMesh.position.y = 0.76;
      topMesh.castShadow = topMesh.receiveShadow = true;
      tableGrp.add(topMesh);

      // Chairs & place-setting plates
      for (const ch of placed.chairs) {
        const chairGrp = new THREE.Group();
        chairGrp.position.set(ch.x - placed.x, 0, ch.z - placed.z);
        chairGrp.rotation.y = ch.rotationY;

        const seat = new THREE.Mesh(chairSeatGeo, chairPadMat);
        seat.position.y = 0.45;
        seat.castShadow = seat.receiveShadow = true;
        const back = new THREE.Mesh(chairBackGeo, chairWoodMat);
        back.position.set(0, 0.65, -0.19);
        back.castShadow = true;
        chairGrp.add(seat, back);

        for (const sx of [-0.17, 0.17]) {
          for (const sz of [-0.17, 0.17]) {
            const cLeg = new THREE.Mesh(chairLegGeo, chairWoodMat);
            cLeg.position.set(sx, 0.22, sz);
            cLeg.castShadow = true;
            chairGrp.add(cLeg);
          }
        }
        tableGrp.add(chairGrp);

        // Place-setting plate near chair edge on table
        const dx = ch.x - placed.x;
        const dz = ch.z - placed.z;
        const dist = Math.hypot(dx, dz) || 1;
        const plate = new THREE.Mesh(plateGeo, plateMat);
        plate.position.set((dx / dist) * (placed.width * 0.28), 0.8, (dz / dist) * (placed.depth * 0.28));
        tableGrp.add(plate);
      }

      // Pendant lamp overhead
      const cord = new THREE.Mesh(cordGeo, frameMat);
      cord.position.y = 3.5;
      const shade = new THREE.Mesh(shadeGeo, pendantShadeMat);
      shade.position.y = 2.8;
      const bulb = new THREE.Mesh(bulbGeo, pendantBulbMat);
      bulb.position.y = 2.74;
      tableGrp.add(cord, shade, bulb);

      // Availability floor ring + disc
      const radius = Math.max(placed.width, placed.depth) * 0.68 + 0.35;
      const ringGeo = new THREE.RingGeometry(radius, radius + 0.11, 40).rotateX(-Math.PI / 2);
      const discGeo = new THREE.CircleGeometry(radius, 36).rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const discMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      dynamicGeos.push(ringGeo, discGeo);
      dynamicMats.push(ringMat, discMat);

      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.015;
      ring.visible = overlayVisible;
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.y = 0.01;
      disc.visible = overlayVisible;
      tableGrp.add(disc, ring);

      // Raycast hit volume covering table & chair footprint
      const hitGeo = new THREE.CylinderGeometry(radius, radius, 1.1, 16);
      dynamicGeos.push(hitGeo);
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = 0.55;
      hitMesh.userData.tableIndex = idx;
      tableGrp.add(hitMesh);
      hitMeshes.push(hitMesh);

      tablesGroup.add(tableGrp);
      entries.push({ placed, ring, disc, ringMat, discMat, topMat, hitMesh });
    });
  }

  function applyStates(): void {
    entries.forEach((entry, idx) => {
      const state = entry.placed.item.state;
      const hex = colorForDiningTableState(state);
      entry.ringMat.color.set(hex);
      entry.discMat.color.set(hex);
      entry.discMat.opacity = state === 'selected' ? 0.28 : state === 'too-small' ? 0.08 : 0.16;

      const isHovered = idx === hoverIdx;
      const isSelected = state === 'selected';
      if (isHovered) {
        entry.topMat.emissive.set('#22d3ee');
        entry.topMat.emissiveIntensity = 0.28;
      } else if (isSelected) {
        entry.topMat.emissive.set('#006a4e');
        entry.topMat.emissiveIntensity = 0.22;
      } else {
        entry.topMat.emissive.set('#000000');
        entry.topMat.emissiveIntensity = 0;
      }
    });
  }

  function applyHour(hour: number): void {
    const l = diningLightingForHour(hour);
    hemiLight.intensity = l.ambientIntensity;
    keyLight.intensity = l.keyIntensity;
    keyLight.color.setRGB(1, 0.96 - l.warmth * 0.12, 0.9 - l.warmth * 0.25);
    pendantBulbMat.emissiveIntensity = l.pendantGlow * 1.4;
    windowGlassMat.emissiveIntensity = Math.max(0.08, 0.45 - l.warmth * 0.35);
  }

  function rebuildAll(): void {
    clearDynamicGroups();
    currentLayout = layoutDiningTables3D(currentItems);
    buildRoom(currentLayout);
    buildTablesAndChairs(currentLayout);
    applyStates();
  }

  rebuildAll();
  applyHour(options.hour);

  // Camera flight
  let fly: {
    p0: THREE.Vector3;
    t0: THREE.Vector3;
    p1: THREE.Vector3;
    t1: THREE.Vector3;
    start: number;
    ms: number;
  } | null = null;

  function flyTo(pos: [number, number, number], target: [number, number, number], ms = 750): void {
    fly = {
      p0: camera.position.clone(),
      t0: controls.target.clone(),
      p1: new THREE.Vector3(...pos),
      t1: new THREE.Vector3(...target),
      start: performance.now(),
      ms: reducedMotion ? 1 : ms,
    };
  }

  // Pointer picking
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pendingMove: PointerEvent | null = null;
  let downAt: { x: number; y: number } | null = null;

  function pickTable(clientX: number, clientY: number): number {
    if (hitMeshes.length === 0) return -1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return -1;
    ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    const idx = hits[0]?.object.userData.tableIndex;
    return typeof idx === 'number' ? idx : -1;
  }

  const handlePointerMove = (e: PointerEvent) => {
    pendingMove = e;
  };
  const handlePointerDown = (e: PointerEvent) => {
    downAt = { x: e.clientX, y: e.clientY };
    fly = null;
  };
  const handlePointerUp = (e: PointerEvent) => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    downAt = null;
    if (moved > 6) return;
    const idx = pickTable(e.clientX, e.clientY);
    if (idx >= 0 && idx < entries.length) {
      const item = entries[idx].placed.item;
      if (isDiningTableInteractive(item.state)) {
        onSelectTable(item.id);
      }
    }
  };
  const handlePointerLeave = () => {
    pendingMove = null;
    if (hoverIdx !== -1) {
      hoverIdx = -1;
      applyStates();
    }
    canvas.style.cursor = 'grab';
    onHover(null);
  };

  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointerleave', handlePointerLeave);

  function resize(): void {
    const w = canvas.clientWidth || canvas.parentElement?.clientWidth || 640;
    const h = canvas.clientHeight || canvas.parentElement?.clientHeight || 420;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  resize();
  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  resizeObserver?.observe(canvas);

  function frame(): void {
    if (disposed) return;
    rafId = requestAnimationFrame(frame);
    if (document.hidden) return;

    if (fly) {
      const k = clamp((performance.now() - fly.start) / fly.ms, 0, 1);
      const e = easeCubic(k);
      camera.position.lerpVectors(fly.p0, fly.p1, e);
      controls.target.lerpVectors(fly.t0, fly.t1, e);
      if (k >= 1) fly = null;
    }

    controls.update();
    if (camera.position.y < 1.2) camera.position.y = 1.2;

    if (pendingMove && !downAt) {
      const idx = pickTable(pendingMove.clientX, pendingMove.clientY);
      if (idx !== hoverIdx) {
        hoverIdx = idx;
        applyStates();
      }
      if (idx >= 0 && idx < entries.length) {
        const item = entries[idx].placed.item;
        canvas.style.cursor = isDiningTableInteractive(item.state) ? 'pointer' : 'not-allowed';
        const rect = canvas.getBoundingClientRect();
        onHover({
          table: item,
          screenX: pendingMove.clientX - rect.left,
          screenY: pendingMove.clientY - rect.top,
        });
      } else {
        canvas.style.cursor = 'grab';
        onHover(null);
      }
      pendingMove = null;
    }

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(frame);
  onReady?.();

  return {
    updateTables(nextItems: DiningTable3DItem[]) {
      if (disposed) return;
      const sameStructure =
        nextItems.length === currentItems.length &&
        nextItems.every(
          (item, i) => item.id === currentItems[i]?.id && item.seats === currentItems[i]?.seats,
        );
      currentItems = nextItems;

      if (sameStructure && entries.length === nextItems.length) {
        const byId = new Map(nextItems.map((item) => [item.id, item]));
        entries.forEach((entry) => {
          const updated = byId.get(entry.placed.item.id);
          if (updated) entry.placed.item = updated;
        });
        applyStates();
      } else {
        hoverIdx = -1;
        rebuildAll();
        const pose = computeDiningCameraPreset('overview', currentLayout);
        flyTo(pose.pos, pose.target, 650);
      }
    },
    setHour(hour: number) {
      if (!disposed) applyHour(hour);
    },
    setPreset(preset: DiningCameraPreset) {
      if (disposed) return;
      const pose = computeDiningCameraPreset(preset, currentLayout);
      flyTo(pose.pos, pose.target, 750);
    },
    setOverlayVisible(visible: boolean) {
      overlayVisible = visible;
      entries.forEach((e) => {
        e.ring.visible = visible;
        e.disc.visible = visible;
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      controls.dispose();
      clearDynamicGroups();
      baseGeometries.forEach((g) => g.dispose());
      baseMaterials.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
