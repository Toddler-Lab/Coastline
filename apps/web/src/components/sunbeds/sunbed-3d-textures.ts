import * as THREE from 'three';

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

function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PERM: Uint8Array = (() => {
  const r = makeRng(7);
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return Uint8Array.from({ length: 512 }, (_, i) => a[i & 255]);
})();

function pnoise(u: number, v: number, P: number, seed: number): number {
  const x = u * P;
  const y = v * P;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (i: number, j: number) => {
    const ii = ((i % P) + P) % P;
    const jj = ((j % P) + P) % P;
    return PERM[(PERM[(ii + seed) & 255] + jj) & 511] / 255;
  };
  const a = xf * xf * (3 - 2 * xf);
  const b = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), a), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), a), b);
}

function pfbm(u: number, v: number, P: number, seed: number, oct = 4): number {
  let s = 0;
  let w = 0.5;
  let n = 0;
  for (let o = 0; o < oct; o++) {
    s += w * pnoise(u, v, P << o, seed + o * 17);
    n += w;
    w *= 0.5;
  }
  return s / n;
}

function canvasTex(
  size: number,
  draw: (data: Uint8ClampedArray, s: number) => void,
  opts: { srgb?: boolean; aniso?: number } = {},
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    draw(img.data, size);
    ctx.putImageData(img, 0, 0);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = opts.aniso ?? 8;
  t.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

function heightToNormal(
  H: Float32Array,
  S: number,
  strength: number,
  out: Uint8ClampedArray,
): void {
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const l = H[j * S + ((i - 1 + S) % S)];
      const r = H[j * S + ((i + 1) % S)];
      const u = H[((j - 1 + S) % S) * S + i];
      const d = H[((j + 1) % S) * S + i];
      const nx = (l - r) * strength;
      const ny = (u - d) * strength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const k = (j * S + i) * 4;
      out[k] = ((nx / len) * 0.5 + 0.5) * 255;
      out[k + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      out[k + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      out[k + 3] = 255;
    }
  }
}

export function sandTextures(S: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const H = new Float32Array(S * S);
  const A = new Float32Array(S * S * 3);
  const r = makeRng(11);
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const u = i / S;
      const v = j / S;
      const warp = pfbm(u, v, 3, 5, 3) * 2.4;
      const ripple = 0.5 + 0.5 * Math.sin(2 * Math.PI * (38 * v + warp));
      const pock = pfbm(u, v, 12, 21, 3);
      const g = r();
      H[j * S + i] = ripple * 0.2 + pock * 0.5 + g * 0.3;
      const tone = pfbm(u, v, 4, 33, 4);
      let cr = lerp(0.79, 0.86, tone);
      let cg = lerp(0.69, 0.77, tone);
      let cb = lerp(0.54, 0.62, tone);
      const sh = 0.92 + 0.08 * ripple;
      if (g > 0.985) {
        cr *= 0.45;
        cg *= 0.42;
        cb *= 0.4;
      } else if (g < 0.008) {
        cr = cg = cb = 0.97;
      }
      const k = (j * S + i) * 3;
      A[k] = cr * sh;
      A[k + 1] = cg * sh;
      A[k + 2] = cb * sh;
    }
  }
  const albedo = canvasTex(
    S,
    (d) => {
      for (let p = 0, q = 0; p < S * S; p++, q += 3) {
        d[p * 4] = A[q] * 255;
        d[p * 4 + 1] = A[q + 1] * 255;
        d[p * 4 + 2] = A[q + 2] * 255;
        d[p * 4 + 3] = 255;
      }
    },
    { srgb: true },
  );
  const normal = canvasTex(S, (d) => heightToNormal(H, S, 2.2, d));
  return { albedo, normal };
}

export function woodTexture(S: number): THREE.CanvasTexture {
  return canvasTex(
    S,
    (d) => {
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; i++) {
          const u = i / S;
          const v = j / S;
          const n = pfbm(u, v, 4, 3, 3);
          const ring = 0.5 + 0.5 * Math.sin(2 * Math.PI * (16 * u + n * 3.2));
          const fine = pnoise(u, v * 0.25, 96, 9);
          const t = clamp(ring * 0.55 + fine * 0.3 + n * 0.25, 0, 1);
          const c0 = [0.37, 0.25, 0.16];
          const c1 = [0.66, 0.5, 0.35];
          let col = c0.map((a, k) => lerp(a, c1[k], t));
          const w = smoothstep(0.45, 0.7, pfbm(u, v, 2, 77, 3)) * 0.45;
          col = col.map((a, k) => lerp(a, [0.6, 0.57, 0.53][k], w));
          const k = (j * S + i) * 4;
          d[k] = col[0] * 255;
          d[k + 1] = col[1] * 255;
          d[k + 2] = col[2] * 255;
          d[k + 3] = 255;
        }
      }
    },
    { srgb: true },
  );
}

export function weaveTextures(
  S: number,
  stripes: boolean,
): { albedo: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const H = new Float32Array(S * S);
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const u = i / S;
      const v = j / S;
      H[j * S + i] =
        Math.abs(Math.sin(Math.PI * 64 * u)) * 0.5 +
        Math.abs(Math.sin(Math.PI * 64 * v)) * 0.5 +
        pnoise(u, v, 128, 5) * 0.3;
    }
  }
  const albedo = canvasTex(
    S,
    (d) => {
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; i++) {
          const u = i / S;
          const k = (j * S + i) * 4;
          const h = H[j * S + i];
          let c = [0.95, 0.94, 0.9];
          if (stripes && u % 0.5 < 0.25) c = [0.12, 0.23, 0.36];
          const s = 0.9 + 0.1 * h;
          d[k] = c[0] * s * 255;
          d[k + 1] = c[1] * s * 255;
          d[k + 2] = c[2] * s * 255;
          d[k + 3] = 255;
        }
      }
    },
    { srgb: true },
  );
  const normal = canvasTex(S, (d) => heightToNormal(H, S, 1.4, d));
  return { albedo, normal };
}

export function noiseTexture(
  S: number,
  c0: [number, number, number],
  c1: [number, number, number],
  P: number,
  seed: number,
): THREE.CanvasTexture {
  return canvasTex(
    S,
    (d) => {
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; i++) {
          const t = pfbm(i / S, j / S, P, seed, 4);
          const k = (j * S + i) * 4;
          for (let ch = 0; ch < 3; ch++) d[k + ch] = lerp(c0[ch], c1[ch], t) * 255;
          d[k + 3] = 255;
        }
      }
    },
    { srgb: true },
  );
}

export function needleTexture(S: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = makeRng(5);
  if (g) {
    for (let n = 0; n < 900; n++) {
      const x = r() * S;
      const y = r() * S;
      const len = 10 + r() * 26;
      const a = Math.PI / 2 + (r() - 0.5) * 0.9;
      g.strokeStyle = `rgba(${(40 + r() * 30) | 0},${(70 + r() * 40) | 0},${(38 + r() * 20) | 0},0.95)`;
      g.lineWidth = 1 + r() * 1.2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function waterNormalTexture(S: number, seed: number): THREE.DataTexture {
  const r = makeRng(seed);
  const waves: Array<{ kx: number; ky: number; a: number; p: number }> = [];
  for (let n = 0; n < 26; n++) {
    const ang = (r() - 0.5) * 1.5 + Math.PI / 2;
    const f = 1 + Math.floor(r() * r() * 14);
    const kx = Math.round(Math.cos(ang) * f);
    const ky = Math.round(Math.sin(ang) * f) || 1;
    waves.push({ kx, ky, a: 1 / Math.pow(Math.hypot(kx, ky), 1.35), p: r() * 6.283 });
  }
  const data = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < S; i++) {
      const u = i / S;
      const v = j / S;
      let dx = 0;
      let dy = 0;
      for (const w of waves) {
        const c = Math.cos(6.2832 * (w.kx * u + w.ky * v) + w.p) * w.a * 6.2832;
        dx += c * w.kx;
        dy += c * w.ky;
      }
      const nx = -dx * 0.009;
      const ny = -dy * 0.009;
      const len = Math.hypot(nx, ny, 1);
      const k = (j * S + i) * 4;
      data[k] = ((nx / len) * 0.5 + 0.5) * 255;
      data[k + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      data[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,240,210,1)');
    gr.addColorStop(0.18, 'rgba(255,200,130,.55)');
    gr.addColorStop(0.5, 'rgba(255,150,80,.12)');
    gr.addColorStop(1, 'rgba(255,120,60,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function boxUV(geo: THREE.BufferGeometry, scale: number): void {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    let u: number;
    let v: number;
    if (ay >= ax && ay >= az) {
      u = p.getX(i);
      v = p.getZ(i);
    } else if (ax >= az) {
      u = p.getZ(i);
      v = p.getY(i);
    } else {
      u = p.getX(i);
      v = p.getY(i);
    }
    uv[i * 2] = u * scale;
    uv[i * 2 + 1] = v * scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function mergeGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let nv = 0;
  let ni = 0;
  for (const g of list) {
    nv += g.attributes.position.count;
    ni += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const uv = new Float32Array(nv * 2);
  const idx = new Uint32Array(ni);
  let ov = 0;
  let oi = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array as Float32Array, ov * 3);
    nor.set(g.attributes.normal.array as Float32Array, ov * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, ov * 2);
    const c = g.attributes.position.count;
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + ov;
      oi += g.index.count;
    } else {
      for (let i = 0; i < c; i++) idx[oi + i] = ov + i;
      oi += c;
    }
    ov += c;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  m.setIndex(new THREE.BufferAttribute(idx, 1));
  return m;
}
