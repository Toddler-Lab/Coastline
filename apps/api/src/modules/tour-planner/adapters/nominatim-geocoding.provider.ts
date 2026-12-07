import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { TourPlacePoint } from '@coastline/api-contracts';
import { PrismaService } from '../../../common/prisma/prisma.service';
import { FIXTURE_GEOCODE_PLACES } from '../fixtures/tour-planner.fixtures';
import { isWithinBangladesh } from '../geo-utils';
import type { GeocodingProvider } from '../tour-planner.ports';

interface CacheEntry {
  expiresAt: number;
  results: TourPlacePoint[];
}

interface NominatimItem {
  place_id?: number;
  display_name?: string;
  name?: string;
  lat?: string;
  lon?: string;
  osm_type?: string;
  osm_id?: number;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MIN_REQUEST_INTERVAL_MS = 1050;

@Injectable()
export class NominatimGeocodingProvider implements GeocodingProvider {
  private readonly logger = new Logger(NominatimGeocodingProvider.name);
  private readonly cache = new Map<string, CacheEntry>();
  private lastRequestAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async search(query: string): Promise<TourPlacePoint[]> {
    const trimmed = query.trim();
    const needle = trimmed.toLowerCase();
    const localResults: TourPlacePoint[] = [];

    // 1. Coastline listed Destinations & Spots (always prioritized, including empty query)
    const [destinations, spots] = await Promise.all([
      this.prisma.destination.findMany({
        where: {
          isActive: true,
          ...(trimmed.length >= 2
            ? {
                OR: [
                  { name: { contains: trimmed, mode: 'insensitive' } },
                  { nameBn: { contains: trimmed, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        orderBy: { sortOrder: 'asc' },
        take: 6,
      }),
      this.prisma.spot.findMany({
        where: {
          isActive: true,
          ...(trimmed.length >= 2
            ? {
                OR: [
                  { name: { contains: trimmed, mode: 'insensitive' } },
                  { nameBn: { contains: trimmed, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        include: { destination: { select: { name: true } } },
        orderBy: { sortOrder: 'asc' },
        take: 10,
      }),
    ]);

    for (const s of spots) {
      localResults.push({
        name: s.name,
        nameBn: s.nameBn,
        subtitle: s.destination.name,
        latitude: s.latitude,
        longitude: s.longitude,
        placeRef: `spot:${s.slug}`,
        source: 'COASTLINE',
      });
    }

    for (const d of destinations) {
      localResults.push({
        name: d.name,
        nameBn: d.nameBn,
        subtitle: d.tagline,
        latitude: d.latitude,
        longitude: d.longitude,
        placeRef: `destination:${d.slug}`,
        source: 'COASTLINE',
      });
    }

    // 2. Fallback/supplement with listed location fixtures when DB has sparse matches
    for (const place of FIXTURE_GEOCODE_PLACES) {
      if (
        trimmed.length < 2 ||
        place.name.toLowerCase().includes(needle) ||
        (place.nameBn && place.nameBn.toLowerCase().includes(needle)) ||
        (place.subtitle && place.subtitle.toLowerCase().includes(needle))
      ) {
        localResults.push(place);
      }
    }

    const mode = this.config.get<string>('TOUR_PLANNER_PROVIDER_MODE') ?? 'hybrid';
    if (trimmed.length < 2 || mode === 'fixture' || localResults.length >= 6) {
      return this.dedupe(localResults).slice(0, 10);
    }

    // 3. OpenStreetMap Nominatim (bounded to Bangladesh, cached 24h, 1 req/s)
    const externalResults = await this.fetchNominatim(trimmed);
    return this.dedupe([...localResults, ...externalResults]).slice(0, 10);
  }

  private async fetchNominatim(query: string): Promise<TourPlacePoint[]> {
    const cacheKey = query.toLowerCase();
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.results;
    }

    const now = Date.now();
    if (now - this.lastRequestAt < MIN_REQUEST_INTERVAL_MS) {
      return [];
    }
    this.lastRequestAt = now;

    const baseUrl =
      this.config.get<string>('TOUR_PLANNER_NOMINATIM_URL') ??
      'https://nominatim.openstreetmap.org';
    const url = new URL('/search', baseUrl);
    url.searchParams.set('q', query);
    url.searchParams.set('countrycodes', 'bd');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', '6');

    try {
      const res = await fetch(url.toString(), {
        headers: {
          'User-Agent': 'CoastlineTourPlanner/1.0 (+https://coastline.bd)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) {
        return [];
      }
      const rows = (await res.json()) as NominatimItem[];
      const mapped: TourPlacePoint[] = [];
      for (const row of rows) {
        const lat = Number(row.lat);
        const lon = Number(row.lon);
        if (!isWithinBangladesh(lat, lon)) continue;
        const display = row.display_name ?? row.name ?? 'Place';
        const parts = display.split(',').map((p) => p.trim());
        const name =
          row.name && row.name.trim().length > 0 ? row.name.trim() : (parts[0] ?? display);
        const subtitle = parts.slice(1, 3).join(', ') || 'Bangladesh';
        mapped.push({
          name,
          subtitle,
          latitude: lat,
          longitude: lon,
          placeRef: row.osm_type && row.osm_id ? `osm:${row.osm_type}/${row.osm_id}` : null,
          source: 'OSM',
        });
      }
      this.cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, results: mapped });
      return mapped;
    } catch (err) {
      this.logger.warn(`Nominatim geocode fallback: ${(err as Error).message}`);
      return [];
    }
  }

  private dedupe(items: TourPlacePoint[]): TourPlacePoint[] {
    const seen = new Set<string>();
    const out: TourPlacePoint[] = [];
    for (const item of items) {
      const key = `${item.name.toLowerCase()}:${item.latitude.toFixed(3)}:${item.longitude.toFixed(3)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }
}
