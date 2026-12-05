import type { TourCheckpointDto, TourPlacePoint } from '@coastline/api-contracts';

export const BANGLADESH_BOUNDS = {
  minLat: 20.3,
  maxLat: 26.7,
  minLon: 88.0,
  maxLon: 92.8,
} as const;

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function isWithinBangladesh(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= BANGLADESH_BOUNDS.minLat &&
    lat <= BANGLADESH_BOUNDS.maxLat &&
    lon >= BANGLADESH_BOUNDS.minLon &&
    lon <= BANGLADESH_BOUNDS.maxLon
  );
}

/** Great-circle Haversine distance in meters between two (lat, lon) points. */
export function haversineMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Computes minimum distance (meters) from a point to a GeoJSON LineString
 * (`[lon, lat][]`) and normalized `routeProgress` in `[0, 1]`.
 */
export function pointToPolylineMeters(
  point: { latitude: number; longitude: number },
  coords: [number, number][],
): { distanceMeters: number; routeProgress: number } {
  if (coords.length === 0) {
    return { distanceMeters: Number.POSITIVE_INFINITY, routeProgress: 0 };
  }
  if (coords.length === 1) {
    const [lon, lat] = coords[0]!;
    return {
      distanceMeters: haversineMeters(point, { latitude: lat, longitude: lon }),
      routeProgress: 0,
    };
  }

  const refLatRad = toRadians(point.latitude);
  const metersPerDegLat = 111_320;
  const metersPerDegLon = 111_320 * Math.cos(refLatRad);

  const toXY = (lon: number, lat: number): [number, number] => [
    (lon - point.longitude) * metersPerDegLon,
    (lat - point.latitude) * metersPerDegLat,
  ];

  // Compute cumulative segment lengths to derive normalized routeProgress
  const segLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const [lon1, lat1] = coords[i]!;
    const [lon2, lat2] = coords[i + 1]!;
    const len = haversineMeters(
      { latitude: lat1, longitude: lon1 },
      { latitude: lat2, longitude: lon2 },
    );
    segLengths.push(len);
    totalLength += len;
  }

  let minDist = Number.POSITIVE_INFINITY;
  let bestLengthAlong = 0;
  let accumulated = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const [lon1, lat1] = coords[i]!;
    const [lon2, lat2] = coords[i + 1]!;
    const [ax, ay] = toXY(lon1, lat1);
    const [bx, by] = toXY(lon2, lat2);
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    let t = 0;
    if (lenSq > 0) {
      t = Math.max(0, Math.min(1, (-ax * dx - ay * dy) / lenSq));
    }

    const projX = ax + t * dx;
    const projY = ay + t * dy;
    const dist = Math.hypot(projX, projY);

    if (dist < minDist) {
      minDist = dist;
      bestLengthAlong = accumulated + t * (segLengths[i] ?? 0);
    }

    accumulated += segLengths[i] ?? 0;
  }

  const routeProgress =
    totalLength > 0 ? Math.max(0, Math.min(1, bestLengthAlong / totalLength)) : 0;
  return {
    distanceMeters: Math.round(minDist),
    routeProgress: Number(routeProgress.toFixed(4)),
  };
}

/**
 * Evenly samples up to `maxSamples` `[lon, lat]` points along a polyline
 * (always including start and end) for bounded Overpass corridor queries.
 */
export function samplePolyline(coords: [number, number][], maxSamples = 6): [number, number][] {
  if (coords.length <= maxSamples) {
    return coords;
  }
  const result: [number, number][] = [];
  const step = (coords.length - 1) / (maxSamples - 1);
  for (let i = 0; i < maxSamples; i++) {
    const index = Math.min(coords.length - 1, Math.round(i * step));
    result.push(coords[index]!);
  }
  return result;
}

/**
 * Builds a shareable Google Maps multi-stop driving URL for drivers' phones.
 */
export function buildGoogleMapsDirectionsUrl(
  origin: Pick<TourPlacePoint, 'latitude' | 'longitude'>,
  destination: Pick<TourPlacePoint, 'latitude' | 'longitude'>,
  checkpoints: Array<Pick<TourCheckpointDto, 'latitude' | 'longitude'>> = [],
): string {
  const params = new URLSearchParams({
    api: '1',
    origin: `${origin.latitude.toFixed(6)},${origin.longitude.toFixed(6)}`,
    destination: `${destination.latitude.toFixed(6)},${destination.longitude.toFixed(6)}`,
    travelmode: 'driving',
  });
  if (checkpoints.length > 0) {
    const waypoints = checkpoints
      .slice(0, 10)
      .map((cp) => `${cp.latitude.toFixed(6)},${cp.longitude.toFixed(6)}`)
      .join('|');
    params.set('waypoints', waypoints);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
