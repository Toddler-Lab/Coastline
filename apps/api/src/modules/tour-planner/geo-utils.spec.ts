import { describe, expect, it } from 'vitest';
import {
  buildGoogleMapsDirectionsUrl,
  haversineMeters,
  isWithinBangladesh,
  pointToPolylineMeters,
  samplePolyline,
} from './geo-utils';

describe('geo-utils', () => {
  it('validates Bangladesh coordinate bounds', () => {
    expect(isWithinBangladesh(23.8749, 90.4008)).toBe(true); // Uttara
    expect(isWithinBangladesh(21.4272, 91.9702)).toBe(true); // Cox's Bazar
    expect(isWithinBangladesh(51.5074, -0.1278)).toBe(false); // London
  });

  it('computes realistic Haversine distance between Laboni Beach and Inani Beach', () => {
    const meters = haversineMeters(
      { latitude: 21.4272, longitude: 91.9702 },
      { latitude: 21.2244, longitude: 92.0497 },
    );
    expect(meters).toBeGreaterThan(22000);
    expect(meters).toBeLessThan(26000);
  });

  it('computes distance to polyline and normalized routeProgress', () => {
    const line: [number, number][] = [
      [91.9702, 21.4272],
      [92.0497, 21.2244],
    ];
    const mid = pointToPolylineMeters({ latitude: 21.3258, longitude: 92.00995 }, line);
    expect(mid.distanceMeters).toBeLessThan(50);
    expect(mid.routeProgress).toBeGreaterThan(0.4);
    expect(mid.routeProgress).toBeLessThan(0.6);
  });

  it('samples polyline preserving start and end', () => {
    const coords: [number, number][] = Array.from({ length: 20 }, (_, i) => [90 + i * 0.01, 23.8]);
    const sampled = samplePolyline(coords, 5);
    expect(sampled).toHaveLength(5);
    expect(sampled[0]).toEqual(coords[0]);
    expect(sampled[4]).toEqual(coords[19]);
  });

  it('builds a Google Maps multi-stop driving URL with waypoints', () => {
    const url = buildGoogleMapsDirectionsUrl(
      { latitude: 21.4272, longitude: 91.9702 },
      { latitude: 21.2244, longitude: 92.0497 },
      [{ latitude: 21.3579, longitude: 92.0247 }],
    );
    expect(url).toContain('https://www.google.com/maps/dir/?');
    expect(url).toContain('origin=21.427200%2C91.970200');
    expect(url).toContain('destination=21.224400%2C92.049700');
    expect(url).toContain('waypoints=21.357900%2C92.024700');
  });
});
