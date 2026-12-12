import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Water } from 'three/addons/objects/Water2.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import {
  heightAt,
  layoutSunbeds3D,
  shoreDist,
  shoreZ,
  sunElevationForHour,
  type PlacedSunbed3D,
  type Sunbed3DItem,
  type Sunbed3DLayout,
  type Sunbed3DState,
} from './sunbed-3d-layout';
import {
  boxUV,
  glowTexture,
  mergeGeometries,
  needleTexture,
  noiseTexture,
  sandTextures,
  waterNormalTexture,
  weaveTextures,
  woodTexture,
} from './sunbed-3d-textures';

export type SunbedCameraPreset = 'overview' | 'waterline' | 'top';

export interface SunbedHoverInfo {
  bed: Sunbed3DItem;
  rowLabel: string;
  screenX: number;
  screenY: number;
}

export interface SunbedSceneOptions {
  canvas: HTMLCanvasElement;
  items: Sunbed3DItem[];
  hour: number;
  reducedMotion: boolean;
  onHover: (info: SunbedHoverInfo | null) => void;
  onToggleBed: (bedId: string) => void;
  onReady?: () => void;
  onError?: (message: string) => void;
}

export interface SunbedSceneController {
  updateBeds(items: Sunbed3DItem[]): void;
  setHour(hour: number): void;
  setPreset(preset: SunbedCameraPreset): void;
  setOverlayVisible(visible: boolean): void;
  dispose(): void;
}

const STATE_COLORS: Record<Sunbed3DState, string> = {
  free: '#10b981',
  selected: '#006a4e',
  mine: '#0ea5e9',
  booked: '#fb7185',
  off: '#94a3b8',
};

/** Returns true only when a bed can be toggled by the visitor. */
export function isBedInteractiveState(state: Sunbed3DState): boolean {
  return state === 'free' || state === 'selected';
}

/** Maps a sunbed availability state to its 3D indicator hex color. */
export function colorForSunbedState(state: Sunbed3DState): string {
  return STATE_COLORS[state];
}

/** Computes camera position and look-at target for any beach point bounds. */
export function computeCameraPresetPose(
  preset: SunbedCameraPreset,
  bounds: Sunbed3DLayout['bounds'],
): { pos: [number, number, number]; target: [number, number, number] } {
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;
  const span = Math.max(24, bounds.maxX - bounds.minX + 12);

  if (preset === 'waterline') {
    return {
      pos: [cx - span * 0.25, 2.2, Math.max(12, bounds.maxZ + 14)],
      target: [cx + 2, 1.4, cz - 2],
    };
  }
  if (preset === 'top') {
    return {
      pos: [cx, Math.max(36, span * 0.82), cz - 6],
      target: [cx, 0, cz],
    };
  }
  return {
    pos: [cx - span * 0.14, Math.max(12.5, span * 0.26), bounds.minZ - Math.max(28, span * 0.52)],
    target: [cx, 2.4, cz + 4],
  };
}

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addGlowShader(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  glowUniforms: { uGlowColor: { value: THREE.Color }; uPulse: { value: number } },
): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlowColor = glowUniforms.uGlowColor;
    sh.uniforms.uPulse = glowUniforms.uPulse;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uGlowColor;\nuniform float uPulse;\nvarying float vGlow;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nfloat scbFres = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.0);\ntotalEmissiveRadiance += uGlowColor * vGlow * uPulse * (0.22 + 1.7 * scbFres);',
      );
  };
  mat.customProgramCacheKey = () => 'scb-glow';
  return mat;
}

function addWetnessShader(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float wet;\nvarying float vWet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWet = wet;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWet;')
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.22, vWet);',
      );
  };
  mat.customProgramCacheKey = () => 'scb-wet';
  return mat;
}

interface PartSpec {
  geo: THREE.BufferGeometry;
  name: string;
}

function extractParts(gltf: GLTF, rootName: string): PartSpec[] {
  const root = gltf.scene.getObjectByName(rootName);
  const out: PartSpec[] = [];
  if (!root) return out;
  const uvScale = (n: string) =>
    n.startsWith('Cushion') ? 1 / 0.343 : n.startsWith('Canopy') ? 1.6 : n.startsWith('Teak') ? 1.6 : 1;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const g = obj.geometry.clone();
    g.applyMatrix4(obj.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    const matName =
      Array.isArray(obj.material) ? (obj.material[0]?.name ?? '') : (obj.material?.name ?? '');
    boxUV(g, uvScale(matName));
    out.push({ geo: g, name: matName });
  });
  return out;
}

const PARASOL_PALETTE: ReadonlyArray<[string, string]> = [
  ['#d62839', '#f7f3ea'],
  ['#1478c8', '#f7f3ea'],
  ['#f2a900', '#1d3557'],
  ['#1f9e93', '#fbf3dc'],
];

/**
 * Mounts the real-time Three.js 3D beach environment onto the given canvas.
 * Adapts dynamically to any admin-managed bed count and updates live slot states in place.
 */
export function mountSunbed3DScene(options: SunbedSceneOptions): SunbedSceneController {
  const { canvas, reducedMotion, onHover, onToggleBed, onReady, onError } = options;
  let disposed = false;
  let rafId = 0;

  let currentItems = options.items;
  let currentLayout = layoutSunbeds3D(currentItems);
  let currentHour = options.hour;
  let overlayVisible = true;
  let hoverIdx = -1;

  const texturesToDispose: THREE.Texture[] = [];
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];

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
      updateBeds: () => {},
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
  renderer.toneMappingExposure = 0.52;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.3, 45000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = THREE.MathUtils.degToRad(86);
  controls.minDistance = 3;
  controls.maxDistance = 230;
  controls.zoomSpeed = 0.9;

  const initialPose = computeCameraPresetPose('overview', currentLayout.bounds);
  camera.position.set(...initialPose.pos);
  controls.target.set(...initialPose.target);
  controls.update();

  // Lighting & Sky
  const sun = new THREE.DirectionalLight('#ffb070', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 70, bottom: -70, near: 1, far: 600 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  sun.target.position.set(0, 0, -8);
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight('#bcd7ff', '#c9b08a', 0.22);
  scene.add(hemi);

  const sky = new Sky();
  sky.scale.setScalar(20000);
  scene.add(sky);

  const envScene = new THREE.Scene();
  const skyEnv = new Sky();
  skyEnv.scale.setScalar(50);
  envScene.add(skyEnv);

  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT: THREE.WebGLRenderTarget | null = null;

  const glowSpriteTex = glowTexture();
  texturesToDispose.push(glowSpriteTex);
  const glowSpriteMat = new THREE.SpriteMaterial({
    map: glowSpriteTex,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  materialsToDispose.push(glowSpriteMat);
  const glowSprite = new THREE.Sprite(glowSpriteMat);
  glowSprite.scale.setScalar(3200);
  scene.add(glowSprite);

  const glowUniforms = {
    uGlowColor: { value: new THREE.Color('#22d3ee') },
    uPulse: { value: 1 },
  };

  // Procedural PBR textures
  const ts = lowPower ? 512 : 1024;
  const sand = sandTextures(ts);
  const wood = woodTexture(lowPower ? 256 : 512);
  const fabric = weaveTextures(256, true);
  const canvasW = weaveTextures(256, false);
  const concrete = noiseTexture(256, [0.5, 0.48, 0.44], [0.68, 0.65, 0.6], 6, 3);
  const needles = needleTexture(256);
  const wn0 = waterNormalTexture(lowPower ? 256 : 512, 3);
  const wn1 = waterNormalTexture(lowPower ? 256 : 512, 9);
  [sand.albedo, sand.normal, wood].forEach((t) => {
    t.anisotropy = maxAniso;
  });
  texturesToDispose.push(
    sand.albedo,
    sand.normal,
    wood,
    fabric.albedo,
    fabric.normal,
    canvasW.albedo,
    canvasW.normal,
    concrete,
    needles,
    wn0,
    wn1,
  );

  const woodCross = wood.clone();
  woodCross.needsUpdate = true;
  woodCross.center.set(0.5, 0.5);
  woodCross.rotation = Math.PI / 2;
  texturesToDispose.push(woodCross);

  const M = {
    teak: new THREE.MeshStandardMaterial({
      name: 'Teak',
      map: wood,
      bumpMap: wood,
      bumpScale: 0.004,
      roughness: 0.66,
    }),
    teakPole: new THREE.MeshStandardMaterial({ name: 'TeakPole', map: wood, roughness: 0.6 }),
    teakX: new THREE.MeshStandardMaterial({
      name: 'TeakCross',
      map: woodCross,
      bumpMap: woodCross,
      bumpScale: 0.004,
      roughness: 0.66,
    }),
    cushion: new THREE.MeshPhysicalMaterial({
      name: 'Cushion',
      map: fabric.albedo,
      normalMap: fabric.normal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.86,
      sheen: 0.6,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#ffffff'),
    }),
    steel: new THREE.MeshStandardMaterial({
      name: 'Steel',
      color: '#c8ccd0',
      metalness: 1,
      roughness: 0.32,
    }),
    rubber: new THREE.MeshStandardMaterial({ name: 'Rubber', color: '#1c1c1e', roughness: 0.75 }),
    brass: new THREE.MeshStandardMaterial({
      name: 'Brass',
      color: '#c9a05a',
      metalness: 1,
      roughness: 0.3,
    }),
    canopy: new THREE.MeshStandardMaterial({
      name: 'Canopy',
      map: canvasW.albedo,
      normalMap: canvasW.normal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.82,
      side: THREE.DoubleSide,
    }),
    red: new THREE.MeshStandardMaterial({ color: '#c62828', roughness: 0.45 }),
    white: new THREE.MeshStandardMaterial({ color: '#f1eee6', roughness: 0.5 }),
    green: new THREE.MeshStandardMaterial({
      color: '#1f9d55',
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
    concrete: new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.92 }),
    bark: new THREE.MeshStandardMaterial({ color: '#5a4636', roughness: 0.9 }),
    leaf: new THREE.MeshStandardMaterial({
      color: '#4f6b41',
      map: needles,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.9,
      envMapIntensity: 0.45,
    }),
    boat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }),
  };
  materialsToDispose.push(...Object.values(M));

  // Coastal terrain
  const terrainMat = addWetnessShader(
    new THREE.MeshStandardMaterial({
      map: sand.albedo,
      normalMap: sand.normal,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: 0.94,
      vertexColors: true,
    }),
  );
  materialsToDispose.push(terrainMat);

  function buildTerrainGeo(
    x0: number,
    x1: number,
    nx: number,
    z0: number,
    z1: number,
    nz: number,
    rep: number,
  ): THREE.BufferGeometry {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position;
    const cols = new Float32Array(p.count * 3);
    const wet = new Float32Array(p.count);
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const h = heightAt(x, z);
      const d = shoreDist(x, z);
      p.setY(i, h);
      const tone = 0.93;
      const w = 1 - smoothstep(0.3, 5.5, d);
      let c = [tone, tone * 0.99, tone * 0.97].map((v) => v * lerp(1, 0.58, w));
      if (h < 0) {
        const k = 1 - Math.exp(h * 0.55);
        c = [lerp(c[0], 0.16, k), lerp(c[1], 0.36, k), lerp(c[2], 0.35, k)];
      }
      cols.set(c, i * 3);
      wet[i] = d < 0 ? 0 : w * 0.9;
      uv.setXY(i, x / rep, z / rep);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.setAttribute('wet', new THREE.BufferAttribute(wet, 1));
    g.computeVertexNormals();
    geometriesToDispose.push(g);
    return g;
  }

  const beach = new THREE.Mesh(
    buildTerrainGeo(-150, 150, lowPower ? 180 : 280, -27, 46, lowPower ? 60 : 100, 4),
    terrainMat,
  );
  beach.receiveShadow = true;
  const seabed = new THREE.Mesh(buildTerrainGeo(-500, 500, 70, 44, 500, 35, 4), terrainMat);
  const farL = new THREE.Mesh(buildTerrainGeo(-1500, -150, 70, -27, 46, 18, 4), terrainMat);
  const farR = new THREE.Mesh(buildTerrainGeo(150, 1500, 70, -27, 46, 18, 4), terrainMat);
  const farSea = new THREE.Mesh(buildTerrainGeo(-1500, 1500, 50, 44, 500, 16, 4), terrainMat);
  const deepGeo = new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2);
  const deepMat = new THREE.MeshBasicMaterial({ color: '#0a2a33' });
  geometriesToDispose.push(deepGeo);
  materialsToDispose.push(deepMat);
  const deep = new THREE.Mesh(deepGeo, deepMat);
  deep.position.y = -18;
  scene.add(beach, seabed, farL, farR, farSea, deep);

  // Water2 ocean
  const waterGeo = new THREE.PlaneGeometry(20000, 20000);
  geometriesToDispose.push(waterGeo);
  const water = new Water(waterGeo, {
    color: '#cdeee6',
    scale: 2600,
    flowDirection: new THREE.Vector2(0.18, 1),
    flowSpeed: 0.018,
    textureWidth: lowPower ? 512 : 1024,
    textureHeight: lowPower ? 512 : 1024,
    normalMap0: wn0,
    normalMap1: wn1,
    reflectivity: 0.05,
    clipBias: 0.0005,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0, 9990);
  scene.add(water);

  // Shoreline foam shader
  const ODS = [
    -4.5, -3.5, -2.8, -2.2, -1.6, -1, -0.5, 0, 0.5, 1, 1.6, 2.3, 3, 4, 5, 6.5, 8, 9.5, 11, 13, 15,
    17, 19, 21.5, 24, 26.5, 29, 31.5, 34, 37, 40,
  ];
  const NXF = lowPower ? 160 : 280;
  const fpos: number[] = [];
  const fod: number[] = [];
  const fidx: number[] = [];
  for (let j = 0; j < ODS.length; j++) {
    for (let i = 0; i <= NXF; i++) {
      const x = -150 + (300 * i) / NXF;
      const od = ODS[j];
      const z = shoreZ(x) + od;
      const y = Math.max(0.035, heightAt(x, z) + 0.03);
      fpos.push(x, y, z);
      fod.push(od);
    }
  }
  for (let j = 0; j < ODS.length - 1; j++) {
    for (let i = 0; i < NXF; i++) {
      const a = j * (NXF + 1) + i;
      const b = a + 1;
      const c = a + NXF + 1;
      const d = c + 1;
      fidx.push(a, c, b, b, c, d);
    }
  }
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
  fgeo.setAttribute('od', new THREE.Float32BufferAttribute(fod, 1));
  fgeo.setIndex(fidx);
  geometriesToDispose.push(fgeo);

  const foamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSunColor: { value: new THREE.Color(1, 0.8, 0.6) },
      uAmbient: { value: new THREE.Color(0.55, 0.6, 0.7) },
      uSunUp: { value: 0.1 },
    },
    vertexShader: `attribute float od; varying float vOd; varying vec3 vW;
      void main(){ vOd = od; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uSunColor; uniform vec3 uAmbient; uniform float uSunUp; varying float vOd; varying vec3 vW;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a*vn(p); p *= 2.03; a *= 0.5; } return s; }
      float band(float x, float c, float w){ return 1.0 - smoothstep(0.0, w, abs(x - c)); }
      void main(){
        vec2 p = vW.xz; float od = vOd;
        float run = -1.4 + 1.5*sin(uTime*0.42 + p.x*0.03) + 0.5*sin(uTime*0.9 + p.x*0.11);
        float swash = smoothstep(run - 0.25, run + 0.7, od) * (1.0 - smoothstep(1.2, 4.0, od));
        float odj = od + (fbm(p*0.09) - 0.5)*6.0;
        float set1 = 8.0 - 2.2*sin(uTime*0.35 + p.x*0.015);
        float bands = band(odj, set1, 3.4) + band(odj, 16.0 + sin(uTime*0.25)*1.5, 2.6)*0.7 + band(odj, 27.5, 5.0) + band(odj, 4.2, 1.5)*0.6;
        float breakup = smoothstep(0.30, 0.55, fbm(p*0.22 + vec2(0.0, uTime*0.04)));
        float foam = clamp(swash + bands*breakup, 0.0, 1.0);
        foam *= 1.0 - smoothstep(-3.2, -4.2, od);
        vec3 col = vec3(0.97, 0.96, 0.93) * (uAmbient + uSunColor * (0.35 + 0.65*uSunUp));
        gl_FragColor = vec4(col, clamp(foam, 0.0, 1.0) * 0.88);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  materialsToDispose.push(foamMat);
  const foamMesh = new THREE.Mesh(fgeo, foamMat);
  foamMesh.renderOrder = 2;
  scene.add(foamMesh);

  // Boardwalk & coastal backdrop
  const dummy = new THREE.Object3D();
  const plankGeo = new THREE.BoxGeometry(2.0, 0.032, 0.145);
  boxUV(plankGeo, 0.5);
  geometriesToDispose.push(plankGeo);
  const plankYs: number[] = [];
  for (let y = 25.9; y > -7.5; y -= 0.172) plankYs.push(y);
  const plankIM = new THREE.InstancedMesh(plankGeo, M.teakX, plankYs.length);
  plankYs.forEach((y, i) => {
    const z = -y;
    dummy.position.set(0, Math.max(heightAt(-0.8, z), heightAt(0.8, z), 0) + 0.22, z);
    dummy.rotation.set(0, Math.sin(i * 12.9) * 0.012, 0);
    dummy.updateMatrix();
    plankIM.setMatrixAt(i, dummy.matrix);
  });
  plankIM.castShadow = plankIM.receiveShadow = true;
  scene.add(plankIM);

  const wallGeo = new THREE.BoxGeometry(148.4, 3.4, 1);
  boxUV(wallGeo, 0.5);
  geometriesToDispose.push(wallGeo);
  for (const sx of [-1, 1]) {
    const wall = new THREE.Mesh(wallGeo, M.concrete);
    wall.position.set(sx * 75.8, 0.6, -26.5);
    wall.castShadow = wall.receiveShadow = true;
    scene.add(wall);
  }

  // Casuarina trees behind the beach
  const treeRng = makeRng(9);
  const treeSpots: Array<[number, number]> = [];
  for (let x = -150; x < -27; x += 4.5) {
    for (const yy of [20, 24]) {
      treeSpots.push([x + (treeRng() - 0.5) * 2.8, -(yy + (treeRng() - 0.5) * 2.4)]);
    }
  }
  for (let x = 31; x < 150; x += 4.5) {
    for (const yy of [20, 24]) {
      treeSpots.push([x + (treeRng() - 0.5) * 2.8, -(yy + (treeRng() - 0.5) * 2.4)]);
    }
  }
  const crowns: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 7; k++) {
    const h = 2.6 + k * 0.95;
    const rad = 1.9 - k * 0.22;
    const c = new THREE.ConeGeometry(rad, 2.3, 9, 3, true);
    c.translate(0, h, 0);
    c.rotateY(k * 1.1);
    crowns.push(c);
  }
  const crownGeo = mergeGeometries(crowns);
  crowns.forEach((c) => c.dispose());
  const cu = crownGeo.attributes.uv;
  for (let i = 0; i < cu.count; i++) cu.setXY(i, cu.getX(i) * 3, cu.getY(i) * 1.5);
  const trunkGeo = new THREE.CylinderGeometry(0.035, 0.16, 8.6, 8).translate(0, 4.1, 0);
  geometriesToDispose.push(crownGeo, trunkGeo);
  const trunkIM = new THREE.InstancedMesh(trunkGeo, M.bark, treeSpots.length);
  const crownIM = new THREE.InstancedMesh(crownGeo, M.leaf, treeSpots.length);
  treeSpots.forEach(([x, z], i) => {
    const s = 0.85 + treeRng() * 0.3;
    dummy.position.set(x, heightAt(x, z) - 0.15, z);
    dummy.rotation.set((treeRng() - 0.5) * 0.06, treeRng() * 6.28, (treeRng() - 0.5) * 0.06);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkIM.setMatrixAt(i, dummy.matrix);
    crownIM.setMatrixAt(i, dummy.matrix);
  });
  dummy.scale.set(1, 1, 1);
  trunkIM.castShadow = crownIM.castShadow = true;
  scene.add(trunkIM, crownIM);

  // Distant fishing boats
  function makeBoatGeo(L: number, W: number): THREE.BufferGeometry {
    const NS = 16;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const ring: number[][] = [];
    const paint = (z: number): [number, number, number] =>
      z < 0.3
        ? [0.55, 0.18, 0.13]
        : z < 0.72
          ? [0.11, 0.37, 0.64]
          : z < 0.86
            ? [0.95, 0.94, 0.9]
            : [0.85, 0.65, 0.12];
    for (let i = 0; i <= NS; i++) {
      const t = i / NS;
      const y = (t - 0.5) * L;
      const w = W * Math.max(0.04, Math.pow(Math.sin(Math.PI * t), 0.55));
      const keel = 0.25 * (2 * t - 1) ** 2;
      const top = 1 + 0.75 * (2 * t - 1) ** 4;
      const pts: Array<[number, number]> = [
        [-w, top],
        [-w * 0.9, keel + 0.45],
        [-w * 0.45, keel + 0.08],
        [0, keel],
        [w * 0.45, keel + 0.08],
        [w * 0.9, keel + 0.45],
        [w, top],
      ];
      ring.push(
        pts.map(([px, pz]) => {
          pos.push(px, pz, y);
          col.push(...paint(pz));
          return pos.length / 3 - 1;
        }),
      );
    }
    for (let i = 0; i < NS; i++) {
      for (let j = 0; j < 6; j++) {
        const a = ring[i][j];
        const b = ring[i][j + 1];
        const c = ring[i + 1][j];
        const d = ring[i + 1][j + 1];
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    geometriesToDispose.push(g);
    return g;
  }

  const cabGeo = new THREE.BoxGeometry(1.6, 0.9, 2.4);
  const mastGeo = new THREE.CylinderGeometry(0.04, 0.05, 4.2, 8);
  geometriesToDispose.push(cabGeo, mastGeo);
  const boats = [
    [-58, 150, 0.5],
    [36, 265, -0.9],
    [-130, 420, 1.4],
  ].map(([x, z, ry], i) => {
    const grp = new THREE.Group();
    const hull = new THREE.Mesh(makeBoatGeo(10 + i, 1.6), M.boat);
    const cab = new THREE.Mesh(cabGeo, M.white);
    cab.position.set(0, 1.55, -1.3);
    const mast = new THREE.Mesh(mastGeo, M.teakPole);
    mast.position.set(0, 3.0, 1.8);
    grp.add(hull, cab, mast);
    grp.position.set(x, -0.32, z);
    grp.rotation.y = ry;
    grp.userData.phase = i * 1.7;
    scene.add(grp);
    return grp;
  });

  // Dynamic sunbed, parasol, and indicator instances
  let bedParts: PartSpec[] = [];
  let parasolParts: PartSpec[] = [];
  let towerGroup: THREE.Group | null = null;
  let bedMeshes: THREE.InstancedMesh[] = [];
  let parasolMeshes: THREE.InstancedMesh[] = [];
  let glowArr = new Float32Array(0);
  let glowAttrs: THREE.BufferAttribute[] = [];
  let placedBeds: PlacedSunbed3D[] = [];
  let ringsMesh: THREE.InstancedMesh | null = null;
  let discsMesh: THREE.InstancedMesh | null = null;

  const ringGeo = new THREE.RingGeometry(0.9, 1.06, 48).rotateX(-Math.PI / 2);
  const discGeo = new THREE.CircleGeometry(0.9, 36).rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    toneMapped: false,
  });
  const discMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    toneMapped: false,
  });
  geometriesToDispose.push(ringGeo, discGeo);
  materialsToDispose.push(ringMat, discMat);

  const glowMats: Record<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial> = {};
  function matFor(name: string, forBed: boolean): THREE.Material {
    let base: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    if (name.startsWith('TeakPole')) base = M.teakPole;
    else if (name.startsWith('TeakCross')) base = M.teakX;
    else if (name.startsWith('Teak')) base = M.teak;
    else if (name.startsWith('Cushion')) base = M.cushion;
    else if (name.startsWith('Rubber')) base = M.rubber;
    else if (name.startsWith('Brass')) base = M.brass;
    else if (name.startsWith('Canopy')) base = M.canopy;
    else if (name.startsWith('PaintRed')) base = M.red;
    else if (name.startsWith('PaintWhite')) base = M.white;
    else if (name.startsWith('FlagGreen')) base = M.green;
    else base = M.steel;

    if (!forBed) return base;
    const key = base.name || name;
    if (!glowMats[key]) {
      const cloned = base.clone();
      addGlowShader(cloned, glowUniforms);
      materialsToDispose.push(cloned);
      glowMats[key] = cloned;
    }
    return glowMats[key];
  }

  function clearBedInstances(): void {
    for (const im of bedMeshes) {
      scene.remove(im);
      im.geometry.dispose();
    }
    for (const im of parasolMeshes) {
      scene.remove(im);
    }
    if (ringsMesh) {
      scene.remove(ringsMesh);
      ringsMesh = null;
    }
    if (discsMesh) {
      scene.remove(discsMesh);
      discsMesh = null;
    }
    bedMeshes = [];
    parasolMeshes = [];
    glowAttrs = [];
  }

  function applyStatusColors(): void {
    if (!ringsMesh || !discsMesh || placedBeds.length === 0) return;
    const color = new THREE.Color();
    for (let i = 0; i < placedBeds.length; i++) {
      color.set(colorForSunbedState(placedBeds[i].item.state));
      ringsMesh.setColorAt(i, color);
      discsMesh.setColorAt(i, color);
    }
    if (ringsMesh.instanceColor) ringsMesh.instanceColor.needsUpdate = true;
    if (discsMesh.instanceColor) discsMesh.instanceColor.needsUpdate = true;
  }

  function applyGlow(): void {
    if (glowArr.length !== placedBeds.length) return;
    glowArr.fill(0);
    for (let i = 0; i < placedBeds.length; i++) {
      if (placedBeds[i].item.state === 'selected') glowArr[i] = 0.85;
    }
    if (hoverIdx >= 0 && hoverIdx < glowArr.length) {
      glowArr[hoverIdx] = 1.0;
    }
    for (const attr of glowAttrs) {
      attr.needsUpdate = true;
    }
  }

  function rebuildBedInstances(): void {
    clearBedInstances();
    if (bedParts.length === 0) return;

    currentLayout = layoutSunbeds3D(currentItems);
    placedBeds = currentLayout.beds;
    const nBeds = placedBeds.length;

    if (towerGroup) {
      const towerX = Math.max(17.5, currentLayout.bounds.maxX + 8);
      towerGroup.position.set(towerX, heightAt(towerX, 4.6), 4.6);
    }

    if (nBeds === 0) return;

    glowArr = new Float32Array(nBeds);
    bedMeshes = bedParts.map(({ geo, name }) => {
      const instGeo = geo.clone();
      const attr = new THREE.InstancedBufferAttribute(glowArr, 1);
      instGeo.setAttribute('aGlow', attr);
      const im = new THREE.InstancedMesh(instGeo, matFor(name, true), nBeds);
      im.frustumCulled = false;
      im.castShadow = im.receiveShadow = true;
      placedBeds.forEach((b, i) => {
        dummy.position.set(b.x, b.y - 0.02, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      scene.add(im);
      glowAttrs.push(attr);
      return im;
    });

    const nParasols = currentLayout.parasols.length;
    if (nParasols > 0) {
      parasolMeshes = parasolParts.map(({ geo, name }) => {
        const isB = /White|Cream|Navy/.test(name);
        const isCanopy = name.startsWith('Canopy');
        const im = new THREE.InstancedMesh(geo, matFor(name, false), nParasols);
        im.frustumCulled = false;
        im.castShadow = im.receiveShadow = true;
        currentLayout.parasols.forEach((p, idx) => {
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(0, THREE.MathUtils.degToRad(22.5 * (p.rowIndex % 2)), 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          im.setMatrixAt(idx, dummy.matrix);
          if (isCanopy) {
            const pal = PARASOL_PALETTE[p.rowIndex % PARASOL_PALETTE.length];
            im.setColorAt(idx, new THREE.Color(pal[isB ? 1 : 0]));
          }
        });
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        scene.add(im);
        return im;
      });
    }

    ringsMesh = new THREE.InstancedMesh(ringGeo, ringMat, nBeds);
    discsMesh = new THREE.InstancedMesh(discGeo, discMat, nBeds);
    ringsMesh.frustumCulled = discsMesh.frustumCulled = false;
    placedBeds.forEach((b, i) => {
      dummy.position.set(b.x, b.y + 0.035, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.5, 1, 1.18);
      dummy.updateMatrix();
      ringsMesh!.setMatrixAt(i, dummy.matrix);
      discsMesh!.setMatrixAt(i, dummy.matrix);
    });
    dummy.scale.set(1, 1, 1);
    ringsMesh.renderOrder = discsMesh.renderOrder = 3;
    ringsMesh.visible = discsMesh.visible = overlayVisible;
    scene.add(discsMesh, ringsMesh);

    applyStatusColors();
    applyGlow();
  }

  // Sun & Sky lighting
  let lastEnvEl = -99;
  function applySun(hour: number, forceEnv: boolean): void {
    currentHour = hour;
    const { elevationDeg, azimuthDeg } = sunElevationForHour(hour);
    const k = smoothstep(2, 28, elevationDeg);
    const az = THREE.MathUtils.degToRad(azimuthDeg);
    const er = THREE.MathUtils.degToRad(elevationDeg);
    const dir = new THREE.Vector3(
      Math.sin(az) * Math.cos(er),
      Math.sin(er),
      Math.cos(az) * Math.cos(er),
    );

    for (const s of [sky, skyEnv]) {
      const u = s.material.uniforms;
      u.turbidity.value = lerp(5.5, 2.4, k);
      u.rayleigh.value = lerp(3.2, 1.0, k);
      u.mieCoefficient.value = lerp(0.0045, 0.003, k);
      u.mieDirectionalG.value = lerp(0.93, 0.8, k);
      u.sunPosition.value.copy(dir);
    }

    sun.position.copy(dir).multiplyScalar(260).add(sun.target.position);
    sun.color.setRGB(1, lerp(0.56, 0.96, k), lerp(0.3, 0.9, k));
    sun.intensity = lerp(3.1, 3.4, k);
    hemi.intensity = lerp(0.14, 0.32, k);
    renderer.toneMappingExposure = lerp(0.38, 0.32, k);
    glowSprite.position.copy(dir).multiplyScalar(16000);
    glowSpriteMat.opacity = lerp(0.92, 0.15, k);
    foamMat.uniforms.uSunColor.value.copy(sun.color).multiplyScalar(lerp(0.75, 1.1, k));
    foamMat.uniforms.uSunUp.value = Math.max(0.05, dir.y);
    foamMat.uniforms.uAmbient.value.setRGB(
      lerp(0.42, 0.62, k),
      lerp(0.45, 0.66, k),
      lerp(0.55, 0.74, k),
    );

    const sc = sun.shadow.camera;
    const half = 42 * Math.sin(er) + 8;
    sc.top = half;
    sc.bottom = -half;
    sc.left = -74;
    sc.right = 74;
    sc.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;

    if (forceEnv || Math.abs(elevationDeg - lastEnvEl) > 4) {
      if (envRT) envRT.dispose();
      envRT = pmrem.fromScene(envScene, 0, 0.1, 200);
      scene.environment = envRT.texture;
      lastEnvEl = elevationDeg;
    }
  }

  // Camera flight
  let fly: {
    p0: THREE.Vector3;
    t0: THREE.Vector3;
    p1: THREE.Vector3;
    t1: THREE.Vector3;
    start: number;
    ms: number;
  } | null = null;

  function flyTo(pos: [number, number, number], target: [number, number, number], ms = 900): void {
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

  function pickBed(clientX: number, clientY: number): number {
    if (bedMeshes.length === 0) return -1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return -1;
    ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(bedMeshes, false);
    const hit = hits[0];
    return hit && hit.instanceId !== undefined ? hit.instanceId : -1;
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
    const idx = pickBed(e.clientX, e.clientY);
    if (idx >= 0 && idx < placedBeds.length) {
      const placed = placedBeds[idx];
      if (isBedInteractiveState(placed.item.state)) {
        onToggleBed(placed.item.id);
      }
    }
  };
  const handlePointerLeave = () => {
    pendingMove = null;
    if (hoverIdx !== -1) {
      hoverIdx = -1;
      applyGlow();
    }
    canvas.style.cursor = 'grab';
    onHover(null);
  };

  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointerleave', handlePointerLeave);

  // Resize observer
  function resize(): void {
    const w = canvas.clientWidth || canvas.parentElement?.clientWidth || 640;
    const h = canvas.clientHeight || canvas.parentElement?.clientHeight || 420;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.fov = w / Math.max(1, h) < 0.8 ? 58 : w / Math.max(1, h) < 1.3 ? 48 : 42;
    camera.updateProjectionMatrix();
  }
  resize();
  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  resizeObserver?.observe(canvas);

  // Load GLTF models
  const loader = new GLTFLoader();
  loader.load(
    '/models/sunbed-scene.glb',
    (gltf) => {
      if (disposed) return;
      gltf.scene.updateMatrixWorld(true);
      bedParts = extractParts(gltf, 'Sunbed');
      parasolParts = extractParts(gltf, 'Parasol');
      bedParts.forEach((p) => geometriesToDispose.push(p.geo));
      parasolParts.forEach((p) => geometriesToDispose.push(p.geo));

      const towerParts = extractParts(gltf, 'LifeguardTower');
      if (towerParts.length > 0) {
        towerGroup = new THREE.Group();
        towerParts.forEach(({ geo, name }) => {
          geometriesToDispose.push(geo);
          const m = new THREE.Mesh(geo, matFor(name, false));
          m.castShadow = m.receiveShadow = true;
          towerGroup!.add(m);
        });
        towerGroup.rotation.y = THREE.MathUtils.degToRad(-8);
        scene.add(towerGroup);
      }

      rebuildBedInstances();
      applySun(currentHour, true);
      renderer.shadowMap.needsUpdate = true;
      onReady?.();
    },
    undefined,
    () => {
      if (!disposed) onError?.('Could not load 3D sunbed models.');
    },
  );

  // Render loop
  const clock = new THREE.Clock();
  function frame(): void {
    if (disposed) return;
    rafId = requestAnimationFrame(frame);
    if (document.hidden) return;
    const t = clock.getElapsedTime();

    if (fly) {
      const k = clamp((performance.now() - fly.start) / fly.ms, 0, 1);
      const e = easeCubic(k);
      camera.position.lerpVectors(fly.p0, fly.p1, e);
      controls.target.lerpVectors(fly.t0, fly.t1, e);
      if (k >= 1) fly = null;
    }

    controls.update();
    const gy = heightAt(camera.position.x, camera.position.z) + 0.8;
    if (camera.position.y < gy) camera.position.y = gy;
    controls.target.x = clamp(controls.target.x, -90, 90);
    controls.target.z = clamp(controls.target.z, -48, 70);

    if (pendingMove && !downAt) {
      const idx = pickBed(pendingMove.clientX, pendingMove.clientY);
      if (idx !== hoverIdx) {
        hoverIdx = idx;
        applyGlow();
      }
      if (idx >= 0 && idx < placedBeds.length) {
        const placed = placedBeds[idx];
        canvas.style.cursor = isBedInteractiveState(placed.item.state) ? 'pointer' : 'not-allowed';
        const rect = canvas.getBoundingClientRect();
        onHover({
          bed: placed.item,
          rowLabel: placed.rowLabel,
          screenX: pendingMove.clientX - rect.left,
          screenY: pendingMove.clientY - rect.top,
        });
      } else {
        canvas.style.cursor = 'grab';
        onHover(null);
      }
      pendingMove = null;
    }

    glowUniforms.uPulse.value = reducedMotion ? 1 : 0.75 + 0.25 * Math.sin(t * 4.2);
    foamMat.uniforms.uTime.value = t;
    boats.forEach((b) => {
      b.position.y = -0.32 + Math.sin(t * 0.9 + b.userData.phase) * 0.08;
      b.rotation.z = Math.sin(t * 0.7 + b.userData.phase) * 0.03;
    });

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(frame);

  return {
    updateBeds(nextItems: Sunbed3DItem[]) {
      if (disposed) return;
      const sameStructure =
        nextItems.length === currentItems.length &&
        nextItems.every((item, idx) => item.id === currentItems[idx]?.id);
      currentItems = nextItems;

      if (sameStructure && placedBeds.length === nextItems.length && bedMeshes.length > 0) {
        const byId = new Map(nextItems.map((item) => [item.id, item]));
        placedBeds.forEach((placed) => {
          const updated = byId.get(placed.item.id);
          if (updated) placed.item = updated;
        });
        applyStatusColors();
        applyGlow();
      } else {
        hoverIdx = -1;
        rebuildBedInstances();
        const pose = computeCameraPresetPose('overview', currentLayout.bounds);
        flyTo(pose.pos, pose.target, 700);
        renderer.shadowMap.needsUpdate = true;
      }
    },
    setHour(hour: number) {
      if (!disposed) applySun(hour, false);
    },
    setPreset(preset: SunbedCameraPreset) {
      if (disposed) return;
      const pose = computeCameraPresetPose(preset, currentLayout.bounds);
      flyTo(pose.pos, pose.target, 900);
    },
    setOverlayVisible(visible: boolean) {
      overlayVisible = visible;
      if (ringsMesh) ringsMesh.visible = visible;
      if (discsMesh) discsMesh.visible = visible;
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
      clearBedInstances();
      if (envRT) envRT.dispose();
      pmrem.dispose();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
