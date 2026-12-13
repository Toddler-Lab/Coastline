import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  GeoJsonLineString,
  TourStopCandidateDto,
  TourStopCategory,
} from '@coastline/api-contracts';
import { PrismaService } from '../../../common/prisma/prisma.service';
import { buildFixtureStopCandidates } from '../fixtures/tour-planner.fixtures';
import { haversineMeters, pointToPolylineMeters, samplePolyline } from '../geo-utils';
import type { PlaceDiscoveryProvider } from '../tour-planner.ports';

interface CacheEntry {
  expiresAt: number;
  candidates: TourStopCandidateDto[];
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

@Injectable()
export class OverpassPlaceDiscoveryProvider implements PlaceDiscoveryProvider {
  private readonly logger = new Logger(OverpassPlaceDiscoveryProvider.name);
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<
    string,
    Promise<{ candidates: TourStopCandidateDto[]; limitation?: string }>
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async discoverAlongRoute(params: {
    geometry: GeoJsonLineString;
    corridorMeters: number;
    categories?: TourStopCategory[];
  }): Promise<{ candidates: TourStopCandidateDto[]; limitations: string[] }> {
    const retrievedAt = new Date().toISOString();
    const limitations: string[] = [];

    // 1. Collect Coastline active listings/spots/dining venues
    const coastlineCandidates = await this.queryCoastlinePlaces(retrievedAt);

    // 2. Collect fixture candidates (always available for demo routes & offline fallback)
    const fixtureCandidates = buildFixtureStopCandidates(retrievedAt);

    // 3. Optionally query Overpass API along sampled route points
    let osmCandidates: TourStopCandidateDto[] = [];
    const mode = this.config.get<string>('TOUR_PLANNER_PROVIDER_MODE') ?? 'fixture';
    const overpassUrl = this.config.get<string>('TOUR_PLANNER_OVERPASS_URL')?.trim();
    if (mode === 'hybrid' && process.env.NODE_ENV !== 'test' && overpassUrl) {
      const osmRes = await this.queryOverpass(
        params.geometry,
        params.corridorMeters,
        retrievedAt,
        overpassUrl,
      );
      osmCandidates = osmRes.candidates;
      if (osmRes.limitation) {
        limitations.push(osmRes.limitation);
      }
    }

    // Merge: Coastline listings first, then OSM live places, then fixtures
    const combined = [...coastlineCandidates, ...osmCandidates, ...fixtureCandidates];

    // Measure distance to route polyline & filter by corridor
    const withDistances: TourStopCandidateDto[] = [];
    for (const item of combined) {
      const { distanceMeters, routeProgress } = pointToPolylineMeters(
        { latitude: item.latitude, longitude: item.longitude },
        params.geometry.coordinates,
      );
      if (distanceMeters > params.corridorMeters) continue;
      if (
        params.categories &&
        params.categories.length > 0 &&
        !params.categories.includes(item.category)
      ) {
        continue;
      }
      withDistances.push({
        ...item,
        distanceFromRouteMeters: distanceMeters,
        routeProgress,
      });
    }

    const deduped = this.deduplicateCandidates(withDistances);
    deduped.sort((a, b) => {
      // Prioritize Coastline listings slightly, then route progress
      if (a.kind !== b.kind && Math.abs(a.routeProgress - b.routeProgress) < 0.08) {
        return a.kind === 'COASTLINE_LISTING' ? -1 : 1;
      }
      return a.routeProgress - b.routeProgress;
    });

    return {
      candidates: deduped.slice(0, 40),
      limitations,
    };
  }

  private async queryCoastlinePlaces(retrievedAt: string): Promise<TourStopCandidateDto[]> {
    const [spots, listings, diningVenues] = await Promise.all([
      this.prisma.spot.findMany({
        where: { isActive: true, destination: { isActive: true } },
        include: { destination: { select: { slug: true, name: true } } },
        take: 500,
      }),
      this.prisma.listing.findMany({
        where: {
          status: 'ACTIVE',
          provider: { status: 'APPROVED' },
          destination: { isActive: true },
          spot: { isActive: true },
          spotId: { not: null },
          type: { not: 'RIDE' },
        },
        include: {
          spot: { select: { latitude: true, longitude: true, name: true } },
          hotel: { select: { slug: true } },
          diningVenue: { select: { code: true } },
        },
        take: 500,
      }),
      this.prisma.diningVenue.findMany({
        where: { isActive: true, destination: { isActive: true } },
        include: {
          spot: { select: { latitude: true, longitude: true } },
          beachPoint: { select: { latitude: true, longitude: true } },
          destination: { select: { latitude: true, longitude: true, name: true } },
        },
        take: 500,
      }),
    ]);

    const out: TourStopCandidateDto[] = [];

    for (const venue of diningVenues) {
      const lat = venue.beachPoint?.latitude ?? venue.spot?.latitude ?? venue.destination.latitude;
      const lon =
        venue.beachPoint?.longitude ?? venue.spot?.longitude ?? venue.destination.longitude;
      const listingRef = `dining-${venue.code.toLowerCase()}`;
      out.push({
        candidateId: `coastline:dining:${venue.code}`,
        name: venue.name,
        nameBn: venue.nameBn,
        category: 'FOOD',
        kind: 'COASTLINE_LISTING',
        latitude: lat,
        longitude: lon,
        description:
          venue.description ??
          `${venue.kind.replace('_', ' ').toLowerCase()} in ${venue.destination.name}`,
        distanceFromRouteMeters: null,
        routeProgress: 0,
        source: {
          name: 'Coastline Dining',
          ref: venue.code,
          url: `/l/${listingRef}`,
          attribution: 'Bookable on Coastline',
          retrievedAt,
        },
        freshness: 'RECENT',
        listingPublicId: listingRef,
      });
    }

    for (const spot of spots) {
      out.push({
        candidateId: `coastline:spot:${spot.id}`,
        name: spot.name,
        nameBn: spot.nameBn,
        category: this.mapSpotKind(spot.kind),
        kind: 'GENERAL_PLACE',
        latitude: spot.latitude,
        longitude: spot.longitude,
        description: spot.description ?? `${spot.destination.name} tourist spot`,
        distanceFromRouteMeters: null,
        routeProgress: 0,
        source: {
          name: 'Coastline Places',
          ref: spot.slug,
          url: `/d/${spot.destination.slug}/s/${spot.slug}`,
          attribution: 'Coastline verified destination data',
          retrievedAt,
        },
        freshness: 'RECENT',
        listingPublicId: null,
      });
    }

    for (const listing of listings) {
      if (listing.type === 'RIDE') continue;
      const lat = listing.latitude ?? listing.spot?.latitude;
      const lon = listing.longitude ?? listing.spot?.longitude;
      if (typeof lat !== 'number' || typeof lon !== 'number') continue;
      const canonicalUrl =
        listing.type === 'STAY'
          ? `/l/hotel-${listing.hotel?.slug ?? listing.slug}`
          : listing.type === 'DINING'
            ? `/l/dining-${(listing.diningVenue?.code ?? listing.slug).toLowerCase()}`
            : `/l/activity-${listing.slug}`;
      out.push({
        candidateId: `coastline:listing:${listing.publicId}`,
        name: listing.title,
        nameBn: listing.titleBn,
        category:
          listing.type === 'DINING'
            ? 'FOOD'
            : listing.type === 'FACILITY'
              ? 'FACILITY'
              : 'TOURIST_SPOT',
        kind: 'COASTLINE_LISTING',
        latitude: lat,
        longitude: lon,
        description: listing.summary,
        distanceFromRouteMeters: null,
        routeProgress: 0,
        source: {
          name: 'Coastline Listing',
          ref: listing.publicId,
          url: canonicalUrl,
          attribution: 'Bookable on Coastline',
          retrievedAt,
        },
        freshness: 'RECENT',
        listingPublicId: listing.publicId,
      });
    }

    return out;
  }

  private async queryOverpass(
    geometry: GeoJsonLineString,
    corridorMeters: number,
    retrievedAt: string,
    baseUrl: string,
  ): Promise<{ candidates: TourStopCandidateDto[]; limitation?: string }> {
    const samples = samplePolyline(geometry.coordinates, 5);
    if (samples.length === 0) {
      return { candidates: [] };
    }

    const searchRadius = Math.max(300, Math.min(2000, corridorMeters));
    const cacheKey = `${samples.map(([lon, lat]) => `${lat.toFixed(3)},${lon.toFixed(3)}`).join('|')}:${searchRadius}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { candidates: cached.candidates };
    }

    const existing = this.inFlight.get(cacheKey);
    if (existing) {
      return existing;
    }

    const requestPromise = this.fetchOverpassCandidates(
      cacheKey,
      samples,
      searchRadius,
      retrievedAt,
      baseUrl,
    ).finally(() => {
      this.inFlight.delete(cacheKey);
    });
    this.inFlight.set(cacheKey, requestPromise);
    return requestPromise;
  }

  private async fetchOverpassCandidates(
    cacheKey: string,
    samples: [number, number][],
    searchRadius: number,
    retrievedAt: string,
    baseUrl: string,
  ): Promise<{ candidates: TourStopCandidateDto[]; limitation?: string }> {
    const aroundClauses = samples
      .map(
        ([lon, lat]) =>
          `nwr["amenity"~"^(restaurant|cafe|fast_food|food_court)$"](around:${searchRadius},${lat.toFixed(5)},${lon.toFixed(5)});` +
          `nwr["tourism"~"^(attraction|viewpoint|museum)$"](around:${searchRadius},${lat.toFixed(5)},${lon.toFixed(5)});` +
          `nwr["leisure"="park"](around:${searchRadius},${lat.toFixed(5)},${lon.toFixed(5)});`,
      )
      .join('\n');

    const ql = `[out:json][timeout:8];(\n${aroundClauses}\n);out center 50;`;

    try {
      const res = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'CoastlineTourPlanner/1.0 (+https://coastline.bd)',
        },
        body: new URLSearchParams({ data: ql }).toString(),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        throw new Error(`Overpass HTTP ${res.status}`);
      }
      const data = (await res.json()) as { elements?: OverpassElement[] };
      const candidates: TourStopCandidateDto[] = [];

      for (const el of data.elements ?? []) {
        const lat = el.lat ?? el.center?.lat;
        const lon = el.lon ?? el.center?.lon;
        const name = el.tags?.name?.trim();
        if (typeof lat !== 'number' || typeof lon !== 'number' || !name) continue;

        const category = this.classifyOsmTags(el.tags ?? {});
        const cuisine = el.tags?.cuisine ? `Cuisine: ${el.tags.cuisine.replace(/;/g, ', ')}` : null;

        candidates.push({
          candidateId: `osm:${el.type}:${el.id}`,
          name,
          nameBn: el.tags?.['name:bn'] ?? null,
          category,
          kind: 'GENERAL_PLACE',
          latitude: lat,
          longitude: lon,
          description: cuisine ?? el.tags?.description ?? null,
          distanceFromRouteMeters: null,
          routeProgress: 0,
          source: {
            name: 'OpenStreetMap',
            ref: `${el.type}/${el.id}`,
            url: `https://www.openstreetmap.org/${el.type}/${el.id}`,
            attribution: '© OpenStreetMap contributors (ODbL)',
            retrievedAt,
          },
          freshness: 'RECENT',
          listingPublicId: null,
        });
      }

      this.cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, candidates });
      return { candidates };
    } catch (err) {
      this.logger.warn(`Overpass discovery fallback: ${(err as Error).message}`);
      return {
        candidates: [],
        limitation: 'Live OpenStreetMap place lookup timed out; showing Coastline & fixture stops.',
      };
    }
  }

  private classifyOsmTags(tags: Record<string, string>): TourStopCategory {
    if (tags.amenity && ['restaurant', 'cafe', 'fast_food', 'food_court'].includes(tags.amenity)) {
      return 'FOOD';
    }
    if (tags.tourism === 'viewpoint') return 'VIEWPOINT';
    if (tags.tourism === 'museum') return 'CULTURE';
    if (tags.leisure === 'park') return 'NATURE';
    return 'TOURIST_SPOT';
  }

  private mapSpotKind(kind: string): TourStopCategory {
    if (kind === 'HERITAGE') return 'CULTURE';
    if (
      kind === 'FOREST' ||
      kind === 'TEA_GARDEN' ||
      kind === 'LAKE' ||
      kind === 'WATERFALL' ||
      kind === 'PARK'
    ) {
      return 'NATURE';
    }
    return 'TOURIST_SPOT';
  }

  private deduplicateCandidates(items: TourStopCandidateDto[]): TourStopCandidateDto[] {
    const out: TourStopCandidateDto[] = [];
    for (const item of items) {
      const normalized = item.name.trim().toLowerCase();
      const duplicate = out.some(
        (existing) =>
          existing.name.trim().toLowerCase() === normalized &&
          haversineMeters(existing, item) < 120,
      );
      if (!duplicate) {
        out.push(item);
      }
    }
    return out;
  }
}
