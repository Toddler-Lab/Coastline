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

@Injectable()
export class OsrmRouteProvider implements RouteProvider {
  private readonly logger = new Logger(OsrmRouteProvider.name);
  private readonly cache = new Map<string, CacheEntry>();
  private lastRequestAt = 0;

  constructor(private readonly config: ConfigService) {}

  async computeRoute(
    waypoints: Array<{ latitude: number; longitude: number }>,
  ): Promise<RouteComputationResult> {
    const fallbackGeometry: GeoJsonLineString = {
      type: 'LineString',
      coordinates: waypoints.map((wp) => [wp.longitude, wp.latitude]),
    };

    const mode = this.config.get<string>('TOUR_PLANNER_PROVIDER_MODE') ?? 'fixture';
    if (
      mode !== 'hybrid' ||
      process.env.NODE_ENV === 'test' ||
      !this.config.get<string>('TOUR_PLANNER_OSRM_URL') ||
      waypoints.length < 2
    ) {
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

    const now = Date.now();
    if (now - this.lastRequestAt < MIN_REQUEST_INTERVAL_MS) {
      return {
        geometry: fallbackGeometry,
        geometrySource: 'Coastline demo preview line',
        attribution: 'Coastline fixture geometry (rate-limit fallback)',
        isDemoGeometry: true,
        distanceMeters: null,
        durationSeconds: null,
        limitations: ['Routing provider throttled; showing direct waypoint preview.'],
      };
    }
    this.lastRequestAt = now;

    const baseUrl =
      this.config.get<string>('TOUR_PLANNER_OSRM_URL') ?? 'https://router.project-osrm.org';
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
        points.length > 5000 ||
        !points.every((p) => Array.isArray(p) && p.length === 2 && isWithinBangladesh(p[1], p[0]))
      )
        throw new Error('Invalid routing coordinates');
      const first = points[0],
        last = points[points.length - 1];
      if (
        haversineMeters({ latitude: first[1], longitude: first[0] }, waypoints[0]) > 1000 ||
        haversineMeters(
          { latitude: last[1], longitude: last[0] },
          waypoints[waypoints.length - 1],
        ) > 1000
      )
        throw new Error('Route endpoint mismatch');
      for (const value of [route.distance, route.duration])
        if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 2147483647))
          throw new Error('Invalid routing totals');
      const result: RouteComputationResult = {
        geometry: {
          type: 'LineString',
          coordinates: route.geometry.coordinates,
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
      this.logger.warn('External routing unavailable; using fixture geometry.');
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
