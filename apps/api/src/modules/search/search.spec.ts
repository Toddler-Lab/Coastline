import { describe, expect, it } from 'vitest';
import { haversineMeters } from './search.service';

describe('SearchService helpers (WP-09)', () => {
  it('computes accurate haversine distance in meters between Kolatoli and Laboni', () => {
    const dist = haversineMeters(21.4143, 91.9843, 21.4302, 91.9708);
    expect(dist).toBeGreaterThan(2000);
    expect(dist).toBeLessThan(2600);
  });

  it('returns 0 meters for identical coordinates', () => {
    expect(haversineMeters(25.0097, 91.9311, 25.0097, 91.9311)).toBe(0);
  });
});
