import { describe, expect, it } from 'vitest';
import {
  diningLightingForHour,
  layoutDiningTables3D,
  type DiningTable3DItem,
} from './dining-3d-layout';

function makeTables(seatsList: number[]): DiningTable3DItem[] {
  return seatsList.map((seats, idx) => ({
    id: `t-${idx + 1}`,
    code: `T${idx + 1}`,
    seats,
    state: idx % 3 === 0 ? 'booked' : 'free',
  }));
}

describe('dining-3d-layout', () => {
  it('handles zero tables with finite default bounds and positive room dimensions', () => {
    const layout = layoutDiningTables3D([]);
    expect(layout.tables).toEqual([]);
    expect(Number.isFinite(layout.bounds.minX)).toBe(true);
    expect(Number.isFinite(layout.bounds.maxX)).toBe(true);
    expect(Number.isFinite(layout.bounds.minZ)).toBe(true);
    expect(Number.isFinite(layout.bounds.maxZ)).toBe(true);
    expect(layout.roomWidth).toBeGreaterThan(0);
    expect(layout.roomDepth).toBeGreaterThan(0);
  });

  it('places a single 2-seat round table centered at (0, 0) with 2 opposing chairs', () => {
    const layout = layoutDiningTables3D(makeTables([2]));
    expect(layout.tables).toHaveLength(1);
    const t = layout.tables[0];
    expect(t.shape).toBe('round');
    expect(t.x).toBe(0);
    expect(t.z).toBe(0);
    expect(t.chairs).toHaveLength(2);
    expect(t.chairs[0].x).toBeCloseTo(-t.chairs[1].x, 4);
    expect(t.chairs[0].z).toBeCloseTo(-t.chairs[1].z, 4);
  });

  it.each([
    { seats: [2, 2, 4, 4, 6] },
    { seats: [2, 4, 4, 6, 8] },
    { seats: Array.from({ length: 24 }, (_, i) => [2, 4, 6, 8][i % 4]) },
  ])(
    'lays out arbitrary venue table sets (%#) with matching chairs and zero overlaps',
    ({ seats: seatsList }) => {
      const layout = layoutDiningTables3D(makeTables(seatsList));
      expect(layout.tables).toHaveLength(seatsList.length);

      for (const table of layout.tables) {
        expect(table.chairs).toHaveLength(Math.min(12, Math.max(1, table.item.seats)));
        expect(Math.abs(table.x) + table.width / 2).toBeLessThanOrEqual(layout.roomWidth / 2);
        expect(Math.abs(table.z) + table.depth / 2).toBeLessThanOrEqual(layout.roomDepth / 2);
      }

      // Check zero overlapping table bounding boxes (including chair clearance)
      for (let i = 0; i < layout.tables.length; i++) {
        for (let j = i + 1; j < layout.tables.length; j++) {
          const a = layout.tables[i];
          const b = layout.tables[j];
          const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2 + 0.6;
          const overlapZ = Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + 0.6;
          expect(overlapX && overlapZ).toBe(false);
        }
      }
    },
  );

  it('shifts lighting from bright daylight at noon to warm pendant glow at dinner', () => {
    const noon = diningLightingForHour(12);
    const dinner = diningLightingForHour(20);
    expect(noon.ambientIntensity).toBeGreaterThan(dinner.ambientIntensity);
    expect(dinner.pendantGlow).toBeGreaterThan(noon.pendantGlow);
    expect(dinner.warmth).toBeGreaterThan(noon.warmth);
  });
});
