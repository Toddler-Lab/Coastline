import { describe, expect, it } from 'vitest';
import {
  heightAt,
  layoutSunbeds3D,
  shoreDist,
  sunElevationForHour,
  type Sunbed3DItem,
} from './sunbed-3d-layout';

function makeItems(count: number): Sunbed3DItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `bed-${idx + 1}`,
    code: `B-${String(idx + 1).padStart(2, '0')}`,
    seq: idx + 1,
    hourlyPriceMinor: 12000,
    currency: 'BDT',
    state: idx % 3 === 0 ? 'booked' : 'free',
  }));
}

describe('sunbed-3d-layout', () => {
  it('handles zero beds with finite default bounds', () => {
    const layout = layoutSunbeds3D([]);
    expect(layout.beds).toEqual([]);
    expect(layout.parasols).toEqual([]);
    expect(Number.isFinite(layout.bounds.minX)).toBe(true);
    expect(Number.isFinite(layout.bounds.maxX)).toBe(true);
    expect(Number.isFinite(layout.bounds.minZ)).toBe(true);
    expect(Number.isFinite(layout.bounds.maxZ)).toBe(true);
    expect(layout.bounds.maxX).toBeGreaterThan(layout.bounds.minX);
    expect(layout.bounds.maxZ).toBeGreaterThan(layout.bounds.minZ);
  });

  it('places a single bed and parasol centered at x=0 on dry sand', () => {
    const layout = layoutSunbeds3D(makeItems(1));
    expect(layout.beds).toHaveLength(1);
    expect(layout.parasols).toHaveLength(1);
    const bed = layout.beds[0];
    expect(bed.x).toBe(0);
    expect(shoreDist(bed.x, bed.z)).toBeGreaterThan(0);
    expect(bed.y).toBeCloseTo(heightAt(bed.x, bed.z), 5);
    expect(layout.parasols[0].x).toBe(0);
  });

  it.each([
    { count: 7, expectedRows: 1 },
    { count: 18, expectedRows: 2 },
    { count: 24, expectedRows: 2 },
    { count: 45, expectedRows: 3 },
    { count: 112, expectedRows: 4 },
  ])(
    'arranges $count admin-managed beds into $expectedRows row(s) without overlaps',
    ({ count, expectedRows }) => {
      const layout = layoutSunbeds3D(makeItems(count));
      expect(layout.beds).toHaveLength(count);

      const distinctRows = new Set(layout.beds.map((b) => b.rowIndex));
      expect(distinctRows.size).toBe(expectedRows);

      // Unique (x, z) positions
      const coords = new Set(layout.beds.map((b) => `${b.x.toFixed(3)},${b.z.toFixed(3)}`));
      expect(coords.size).toBe(count);

      // Every bed sits on dry beach and has finite height
      for (const bed of layout.beds) {
        expect(Number.isFinite(bed.x)).toBe(true);
        expect(Number.isFinite(bed.y)).toBe(true);
        expect(Number.isFinite(bed.z)).toBe(true);
        expect(shoreDist(bed.x, bed.z)).toBeGreaterThan(0);
      }

      // Parasols match Math.ceil(rowBeds / 2) per row
      let expectedParasols = 0;
      for (const ri of distinctRows) {
        const rowBedCount = layout.beds.filter((b) => b.rowIndex === ri).length;
        expectedParasols += Math.ceil(rowBedCount / 2);
      }
      expect(layout.parasols).toHaveLength(expectedParasols);
    },
  );

  it('computes higher sun elevation at midday than morning or golden hour within [4, 68]', () => {
    const morning = sunElevationForHour(8);
    const midday = sunElevationForHour(13);
    const golden = sunElevationForHour(17);

    expect(midday.elevationDeg).toBeGreaterThan(morning.elevationDeg);
    expect(midday.elevationDeg).toBeGreaterThan(golden.elevationDeg);
    for (const s of [morning, midday, golden]) {
      expect(s.elevationDeg).toBeGreaterThanOrEqual(4);
      expect(s.elevationDeg).toBeLessThanOrEqual(68);
      expect(Number.isFinite(s.azimuthDeg)).toBe(true);
    }
  });
});
