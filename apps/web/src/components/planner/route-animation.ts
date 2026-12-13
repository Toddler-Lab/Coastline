const EARTH_RADIUS_METERS = 6_371_000;
const METERS_PER_DEG_LAT = 111_320;

/**
 * Computes great-circle distance in meters between two WGS84 coordinates.
 */
export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Projects a lat/lon point onto a polyline and returns the perpendicular distance
 * in meters plus the normalized 0..1 progress along the route.
 */
export function pointToPolylineMeters(
  lat: number,
  lon: number,
  coords: [number, number][],
): { distanceMeters: number; routeProgress: number } {
  if (coords.length < 2) {
    return { distanceMeters: Number.POSITIVE_INFINITY, routeProgress: 0 };
  }
  const metersPerDegLon = METERS_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);

  let totalLength = 0;
  const segLengths: number[] = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const [lon1, lat1] = coords[i]!;
    const [lon2, lat2] = coords[i + 1]!;
    const len = haversineMeters(lat1, lon1, lat2, lon2);
    segLengths.push(len);
    totalLength += len;
  }

  let minDist = Number.POSITIVE_INFINITY;
  let bestAlong = 0;
  let accumulated = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const [lon1, lat1] = coords[i]!;
    const [lon2, lat2] = coords[i + 1]!;
    const ax = (lon1 - lon) * metersPerDegLon;
    const ay = (lat1 - lat) * METERS_PER_DEG_LAT;
    const bx = (lon2 - lon) * metersPerDegLon;
    const by = (lat2 - lat) * METERS_PER_DEG_LAT;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, (-ax * dx - ay * dy) / lenSq)) : 0;
    const dist = Math.hypot(ax + t * dx, ay + t * dy);
    if (dist < minDist) {
      minDist = dist;
      bestAlong = accumulated + t * (segLengths[i] ?? 0);
    }
    accumulated += segLengths[i] ?? 0;
  }

  return {
    distanceMeters: Math.round(minDist),
    routeProgress: totalLength > 0 ? Math.max(0, Math.min(1, bestAlong / totalLength)) : 0,
  };
}

/**
 * Returns the prefix of `coords` corresponding to `progress` (0..1) of total
 * cumulative route distance, interpolating smoothly along the active segment.
 */
export function sliceLineStringByProgress(
  coords: [number, number][],
  progress: number,
): [number, number][] {
  if (coords.length < 2 || !Number.isFinite(progress) || progress <= 0) {
    return [];
  }
  if (progress >= 1) {
    return coords.map(([lon, lat]) => [lon, lat]);
  }

  const segLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const [lon1, lat1] = coords[i]!;
    const [lon2, lat2] = coords[i + 1]!;
    const len = haversineMeters(lat1, lon1, lat2, lon2);
    segLengths.push(len);
    totalLength += len;
  }

  if (totalLength <= 0) {
    return [];
  }

  const target = totalLength * progress;
  const out: [number, number][] = [[coords[0]![0], coords[0]![1]]];
  let accumulated = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const len = segLengths[i]!;
    const [lon1, lat1] = coords[i]!;
    const [lon2, lat2] = coords[i + 1]!;

    if (len <= 0) {
      continue;
    }

    if (accumulated + len >= target) {
      const t = Math.max(0, Math.min(1, (target - accumulated) / len));
      out.push([lon1 + (lon2 - lon1) * t, lat1 + (lat2 - lat1) * t]);
      return out;
    }

    accumulated += len;
    out.push([lon2, lat2]);
  }

  return coords.map(([lon, lat]) => [lon, lat]);
}

/**
 * Computes normalized 0..1 progress values along `routeCoords` for each checkpoint.
 */
export function computeCheckpointProgresses(
  routeCoords: [number, number][],
  checkpoints: Array<{ id: string; latitude: number; longitude: number }>,
): Record<string, number> {
  if (routeCoords.length < 2 || checkpoints.length === 0) {
    return {};
  }

  const progresses: Record<string, number> = {};
  for (const cp of checkpoints) {
    const { routeProgress } = pointToPolylineMeters(cp.latitude, cp.longitude, routeCoords);
    progresses[cp.id] = routeProgress;
  }
  return progresses;
}
