export type Sunbed3DState = 'free' | 'selected' | 'mine' | 'booked' | 'off';

export interface Sunbed3DItem {
  id: string;
  code: string;
  seq: number;
  hourlyPriceMinor: number;
  currency: string;
  state: Sunbed3DState;
}

export interface PlacedSunbed3D {
  item: Sunbed3DItem;
  x: number;
  y: number;
  z: number;
  rowIndex: number;
  rowLabel: string;
  colIndex: number;
}

export interface PlacedParasol3D {
  x: number;
  y: number;
  z: number;
  rowIndex: number;
}

export interface Sunbed3DLayout {
  beds: PlacedSunbed3D[];
  parasols: PlacedParasol3D[];
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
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

/** Deterministic 2D value noise in [-1, 1] matching the reference coastal terrain. */
export function vnoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (i: number, j: number) => PERM[(PERM[i & 255] + (j & 255)) & 511] / 127.5 - 1;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  return lerp(
    lerp(h(xi, yi), h(xi + 1, yi), u),
    lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u),
    v,
  );
}

/** Shoreline Y coordinate (in Blender Y-up-away-from-sea) for a given X along the beach. */
export function shoreY(x: number): number {
  return -15 + 3 * Math.sin(0.025 * x) + 0.8 * Math.sin(0.09 * x + 1.3);
}

/** Shoreline Z coordinate in Three.js (+Z = sea, -Z = land). */
export function shoreZ(x: number): number {
  return -shoreY(x);
}

/** Signed distance from the waterline (+ = dry beach, - = open sea). */
export function shoreDist(x: number, z: number): number {
  return -z - shoreY(x);
}

/** Terrain elevation in meters at world (x, z). */
export function heightAt(x: number, z: number): number {
  const y = -z;
  const d = y - shoreY(x);
  if (d >= 0) {
    const base = 0.065 * Math.min(d, 8) + 0.032 * Math.max(0, d - 8);
    const dune = vnoise(x * 0.035, y * 0.035) * 0.22 + vnoise(x * 0.12 + 40, y * 0.12) * 0.05;
    return base + dune * smoothstep(8, 18, d);
  }
  const od = -d;
  let h = -0.065 * Math.min(od, 8) - 0.045 * Math.max(0, od - 8);
  h += 0.38 * Math.exp(-(((od - 28) / 6) ** 2));
  h += vnoise(x * 0.05 + 9, y * 0.05) * 0.25 * smoothstep(10, 30, od);
  return Math.max(h, -11);
}

const PAIR_SPACING = 4.4;
const ROW_SPACING = 4.7;
const FIRST_ROW_Z = -1.2;
const PAIR_HALF_OFFSET = 0.52;
const ROW_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function rowCountFor(total: number): number {
  if (total <= 12) return 1;
  if (total <= 32) return 2;
  if (total <= 72) return 3;
  return 4;
}

/**
 * Arranges any number of admin-managed sunbeds into adaptive beachfront rows
 * with paired parasols centered around x = 0 on dry sand.
 */
export function layoutSunbeds3D(items: Sunbed3DItem[]): Sunbed3DLayout {
  if (items.length === 0) {
    return {
      beds: [],
      parasols: [],
      bounds: { minX: -12, maxX: 12, minZ: -8, maxZ: 2 },
    };
  }

  const ordered = [...items].sort((a, b) => a.seq - b.seq);
  const rows = rowCountFor(ordered.length);
  const basePerRow = Math.floor(ordered.length / rows);
  const extra = ordered.length % rows;

  const beds: PlacedSunbed3D[] = [];
  const parasols: PlacedParasol3D[] = [];

  let cursor = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let ri = 0; ri < rows; ri++) {
    const countInRow = basePerRow + (ri < extra ? 1 : 0);
    if (countInRow === 0) continue;

    const rowBeds = ordered.slice(cursor, cursor + countInRow);
    cursor += countInRow;

    const z = FIRST_ROW_Z - ri * ROW_SPACING;
    const parasolCount = Math.ceil(countInRow / 2);
    const rowLabel = ROW_LABELS[ri] ?? `R${ri + 1}`;

    for (let pi = 0; pi < parasolCount; pi++) {
      const pairX = (pi - (parasolCount - 1) / 2) * PAIR_SPACING;
      const parasolZ = z - 0.85;
      parasols.push({
        x: pairX,
        y: heightAt(pairX, parasolZ) - 0.02,
        z: parasolZ,
        rowIndex: ri,
      });

      const first = rowBeds[pi * 2];
      const second = rowBeds[pi * 2 + 1];

      if (first && second) {
        const positions = [
          { item: first, x: pairX - PAIR_HALF_OFFSET, colIndex: pi * 2 + 1 },
          { item: second, x: pairX + PAIR_HALF_OFFSET, colIndex: pi * 2 + 2 },
        ];
        for (const p of positions) {
          const y = heightAt(p.x, z);
          beds.push({ item: p.item, x: p.x, y, z, rowIndex: ri, rowLabel, colIndex: p.colIndex });
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          minZ = Math.min(minZ, z);
          maxZ = Math.max(maxZ, z);
        }
      } else if (first) {
        const y = heightAt(pairX, z);
        beds.push({ item: first, x: pairX, y, z, rowIndex: ri, rowLabel, colIndex: pi * 2 + 1 });
        minX = Math.min(minX, pairX);
        maxX = Math.max(maxX, pairX);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
    }
  }

  return {
    beds,
    parasols,
    bounds: {
      minX: Number.isFinite(minX) ? minX : -12,
      maxX: Number.isFinite(maxX) ? maxX : 12,
      minZ: Number.isFinite(minZ) ? minZ : -8,
      maxZ: Number.isFinite(maxZ) ? maxZ : 2,
    },
  };
}

/** Maps a local booking hour (0-23) to coastal sun elevation & azimuth in degrees. */
export function sunElevationForHour(hour: number): { elevationDeg: number; azimuthDeg: number } {
  const h = clamp(hour, 6, 19);
  // Peak around 12.5h, golden hour around 17.5h
  const normalized = clamp((h - 6) / 12, 0, 1); // 6 AM -> 0, 12 PM -> 0.5, 6 PM -> 1
  const elevationDeg = clamp(4 + 64 * Math.sin(Math.PI * normalized), 4, 68);
  const azimuthDeg = lerp(85, -12, normalized);
  return { elevationDeg, azimuthDeg };
}
