import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { GeoJsonLineString } from '@coastline/api-contracts';
import { isWithinBangladesh, haversineMeters } from '../geo-utils';
import type { RouteComputationResult, RouteProvider } from '../tour-planner.ports';

interface CacheEntry {
  expiresAt: number;
  result: RouteComputationResult;
}

interface OsrmResponse {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: {
      type?: string;
      coordinates?: [number, number][];
    };
  }>;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MIN_REQUEST_INTERVAL_MS = 1000;
const MAX_OUTPUT_POINTS = 5000;
const MAX_RAW_OSRM_POINTS = 25_000;
const MAX_ENDPOINT_SNAP_METERS = 5000;

function downsampleCoordinates(
  points: [number, number][],
  maxPoints: number,
): [number, number][] {
  if (points.length <= maxPoints) return points;
  const out: [number, number][] = [];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i++) {
    const idx = i === maxPoints - 1 ? points.length - 1 : Math.round(i * step);
    out.push(points[idx]!);
  }
  return out;
}

@Injectable()
export class OsrmRouteProvider implements RouteProvider {
  private readonly logger = new Logger(OsrmRouteProvider.name);
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Promise<RouteComputationResult>>();
  private throttleChain: Promise<void> = Promise.resolve();
  private lastRequestAt = 0;

  constructor(private readonly config: ConfigService) {}

  private waitForThrottleSlot(): Promise<void> {
    const slot = this.throttleChain.then(async () => {
      const elapsed = Date.now() - this.lastRequestAt;
      if (elapsed < MIN_REQUEST_INTERVAL_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_REQUEST_INTERVAL_MS - elapsed));
      }
      this.lastRequestAt = Date.now();
    });
    this.throttleChain = slot.catch(() => {});
    return slot;
  }

  async computeRoute(
    waypoints: Array<{ latitude: number; longitude: number }>,
  ): Promise<RouteComputationResult> {
    const fallbackGeometry: GeoJsonLineString = {
      type: 'LineString',
      coordinates: waypoints.map((wp) => [wp.longitude, wp.latitude]),
    };

    const mode = this.config.get<string>('TOUR_PLANNER_PROVIDER_MODE') ?? 'fixture';
    const baseUrl = this.config.get<string>('TOUR_PLANNER_OSRM_URL')?.trim();
    if (mode !== 'hybrid' || process.env.NODE_ENV === 'test' || !baseUrl || waypoints.length < 2) {
      return {
        geometry: fallbackGeometry,
        geometrySource: 'Coastline demo preview line',
        attribution: 'Coastline fixture geometry (not a verified road route)',
        isDemoGeometry: true,
        distanceMeters: null,
        durationSeconds: null,
        limitations: ['External routing is in fixture mode; showing direct waypoint preview.'],
      };
    }

    const cacheKey = waypoints
      .map((wp) => `${wp.longitude.toFixed(4)},${wp.latitude.toFixed(4)}`)
      .join(';');
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.result;
    }

    const existing = this.inFlight.get(cacheKey);
    if (existing) {
      return existing;
    }

    const requestPromise = this.fetchRouteFromOsrm(
      cacheKey,
      baseUrl,
      waypoints,
      fallbackGeometry,
    ).finally(() => {
      this.inFlight.delete(cacheKey);
    });
    this.inFlight.set(cacheKey, requestPromise);
    return requestPromise;
  }

  private async fetchRouteFromOsrm(
    cacheKey: string,
    baseUrl: string,
    waypoints: Array<{ latitude: number; longitude: number }>,
    fallbackGeometry: GeoJsonLineString,
  ): Promise<RouteComputationResult> {
    await this.waitForThrottleSlot();

    // Re-check cache in case another request populated it while waiting for throttle slot
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.result;
    }

    const coordPath = waypoints.map((wp) => `${wp.longitude},${wp.latitude}`).join(';');
    const url = `${baseUrl.replace(/\/$/, '')}/route/v1/driving/${coordPath}?overview=full&geometries=geojson`;

    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'CoastlineTourPlanner/1.0 (+https://coastline.bd)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        throw new Error(`OSRM HTTP ${res.status}`);
      }
      const data = (await res.json()) as OsrmResponse;
      const route = data.routes?.[0];
      if (
        data.code !== 'Ok' ||
        !route?.geometry?.coordinates ||
        route.geometry.coordinates.length < 2
      ) {
        throw new Error('OSRM returned no route geometry');
      }

      const points = route.geometry.coordinates;
      if (
        points.length > MAX_RAW_OSRM_POINTS ||
        !points.every((p) => Array.isArray(p) && p.length === 2 && isWithinBangladesh(p[1], p[0]))
      ) {
        throw new Error('Invalid routing coordinates');
      }
      const first = points[0];
      const last = points[points.length - 1];
      if (
        haversineMeters({ latitude: first[1], longitude: first[0] }, waypoints[0]) >
          MAX_ENDPOINT_SNAP_METERS ||
        haversineMeters(
          { latitude: last[1], longitude: last[0] },
          waypoints[waypoints.length - 1],
        ) > MAX_ENDPOINT_SNAP_METERS
      ) {
        throw new Error('Route endpoint mismatch');
      }
      for (const value of [route.distance, route.duration]) {
        if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 2147483647)) {
          throw new Error('Invalid routing totals');
        }
      }

      const coordinates = downsampleCoordinates(points, MAX_OUTPUT_POINTS);
      const result: RouteComputationResult = {
        geometry: {
          type: 'LineString',
          coordinates,
        },
        geometrySource: 'OSRM (OpenStreetMap road network)',
        attribution: '© OpenStreetMap contributors · Routing via OSRM',
        isDemoGeometry: false,
        distanceMeters: typeof route.distance === 'number' ? Math.round(route.distance) : null,
        durationSeconds: typeof route.duration === 'number' ? Math.round(route.duration) : null,
        limitations: [],
      };
      this.cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result });
      return result;
    } catch (err) {
      this.logger.warn(
        `External routing unavailable (${(err as Error).message}); using fixture geometry.`,
      );
      return {
        geometry: fallbackGeometry,
        geometrySource: 'Coastline demo preview line',
        attribution: 'Coastline fallback geometry (road routing unavailable)',
        isDemoGeometry: true,
        distanceMeters: null,
        durationSeconds: null,
        limitations: ['Live road routing unavailable; showing direct waypoint preview.'],
      };
    }
  }
}
