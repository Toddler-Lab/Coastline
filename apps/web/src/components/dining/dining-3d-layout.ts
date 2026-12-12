export type DiningTable3DState = 'free' | 'selected' | 'booked' | 'too-small';

export interface DiningTable3DItem {
  id: string;
  code: string;
  seats: number;
  state: DiningTable3DState;
}

export interface PlacedChair3D {
  x: number;
  z: number;
  rotationY: number;
}

export interface PlacedDiningTable3D {
  item: DiningTable3DItem;
  x: number;
  z: number;
  width: number;
  depth: number;
  shape: 'round' | 'rect';
  chairs: PlacedChair3D[];
}

export interface DiningFloor3DLayout {
  tables: PlacedDiningTable3D[];
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  roomWidth: number;
  roomDepth: number;
}

export function tableDimensionsForSeats(seats: number): {
  width: number;
  depth: number;
  shape: 'round' | 'rect';
} {
  if (seats <= 2) return { width: 1.0, depth: 1.0, shape: 'round' };
  if (seats <= 4) return { width: 1.4, depth: 1.0, shape: 'rect' };
  if (seats <= 6) return { width: 2.0, depth: 1.1, shape: 'rect' };
  return { width: 2.6, depth: 1.15, shape: 'rect' };
}

function buildChairsForTable(
  tx: number,
  tz: number,
  width: number,
  depth: number,
  shape: 'round' | 'rect',
  rawSeats: number,
): PlacedChair3D[] {
  const count = Math.min(12, Math.max(1, rawSeats));
  const chairs: PlacedChair3D[] = [];

  if (shape === 'round') {
    const r = width * 0.5 + 0.42;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const x = tx + Math.cos(ang) * r;
      const z = tz + Math.sin(ang) * r;
      const rotationY = Math.atan2(tx - x, tz - z);
      chairs.push({ x, z, rotationY });
    }
    return chairs;
  }

  // Rectangular table: distribute along long sides (+Z / -Z), plus ends if >= 6 seats
  const hasEnds = count >= 6;
  const endSeats = hasEnds ? 2 : 0;
  const sideSeats = count - endSeats;
  const topCount = Math.ceil(sideSeats / 2);
  const bottomCount = sideSeats - topCount;

  const sideOffsetZ = depth * 0.5 + 0.42;
  const usableW = Math.max(0.5, width - 0.35);

  for (let i = 0; i < topCount; i++) {
    const frac = topCount === 1 ? 0 : (i / (topCount - 1) - 0.5) * usableW;
    const x = tx + frac;
    const z = tz - sideOffsetZ;
    chairs.push({ x, z, rotationY: 0 });
  }
  for (let i = 0; i < bottomCount; i++) {
    const frac = bottomCount === 1 ? 0 : (i / (bottomCount - 1) - 0.5) * usableW;
    const x = tx + frac;
    const z = tz + sideOffsetZ;
    chairs.push({ x, z, rotationY: Math.PI });
  }
  if (hasEnds) {
    const endOffsetX = width * 0.5 + 0.42;
    chairs.push({ x: tx - endOffsetX, z: tz, rotationY: Math.PI / 2 });
    chairs.push({ x: tx + endOffsetX, z: tz, rotationY: -Math.PI / 2 });
  }

  return chairs;
}

/**
 * Arranges any number of admin-managed dining tables into a balanced,
 * non-overlapping 3D restaurant floor centered around (0, 0).
 */
export function layoutDiningTables3D(items: DiningTable3DItem[]): DiningFloor3DLayout {
  if (items.length === 0) {
    return {
      tables: [],
      bounds: { minX: -5, maxX: 5, minZ: -4, maxZ: 4 },
      roomWidth: 14,
      roomDepth: 12,
    };
  }

  const count = items.length;
  const cols = Math.max(1, Math.min(5, Math.ceil(Math.sqrt(count * 1.35))));
  const rows = Math.ceil(count / cols);

  const pitchX = Math.max(
    3.6,
    ...items.map((item) => tableDimensionsForSeats(item.seats).width + 1.8),
  );
  const pitchZ = 3.4;

  const tables: PlacedDiningTable3D[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let idx = 0; idx < count; idx++) {
    const item = items[idx];
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const itemsInRow = row === rows - 1 ? count - row * cols : cols;

    const x = (col - (itemsInRow - 1) / 2) * pitchX;
    const z = (row - (rows - 1) / 2) * pitchZ;
    const dims = tableDimensionsForSeats(item.seats);
    const chairs = buildChairsForTable(x, z, dims.width, dims.depth, dims.shape, item.seats);

    tables.push({
      item,
      x,
      z,
      width: dims.width,
      depth: dims.depth,
      shape: dims.shape,
      chairs,
    });

    minX = Math.min(minX, x - dims.width / 2);
    maxX = Math.max(maxX, x + dims.width / 2);
    minZ = Math.min(minZ, z - dims.depth / 2);
    maxZ = Math.max(maxZ, z + dims.depth / 2);
  }

  const roomWidth = Math.max(14, Math.ceil(maxX - minX + 6));
  const roomDepth = Math.max(12, Math.ceil(maxZ - minZ + 6));

  return {
    tables,
    bounds: { minX, maxX, minZ, maxZ },
    roomWidth,
    roomDepth,
  };
}

/** Computes daylight vs warm evening pendant lighting intensities for a booking hour. */
export function diningLightingForHour(hour: number): {
  warmth: number;
  ambientIntensity: number;
  keyIntensity: number;
  pendantGlow: number;
} {
  const h = Math.max(7, Math.min(23, hour));
  // Daylight peaks around 12–15, transitions to warm evening ambiance after 17
  const evening = Math.max(0, Math.min(1, (h - 16) / 4));
  const morningDim = h < 10 ? (10 - h) * 0.08 : 0;
  const warmth = Math.min(1, 0.2 + evening * 0.75 + morningDim * 0.3);
  const ambientIntensity = 1.05 - evening * 0.42 - morningDim * 0.15;
  const keyIntensity = 1.45 - evening * 0.45;
  const pendantGlow = 0.25 + evening * 0.75;
  return { warmth, ambientIntensity, keyIntensity, pendantGlow };
}
