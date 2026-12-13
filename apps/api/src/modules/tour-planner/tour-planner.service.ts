import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import type {
  ComputeTourRouteResponse,
  GeoJsonLineString,
  LinkedRideSummaryDto,
  ListedPlannerPlaceDto,
  PlannerCatalogResponse,
  PlannerDestinationDto,
  SharedTourRouteDto,
  SharedTourRouteSummaryDto,
  TourCheckpointDto,
  TourPlacePoint,
  TourRouteHistoryItemDto,
  TourRoutePresetDto,
  TourStopCategory,
} from '@coastline/api-contracts';
import type { TourRoute } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { unauthenticated } from '../../common/errors/api-errors';
import { rankAndSchedule } from './planner-ranking';
import { PrismaService } from '../../common/prisma/prisma.service';
import { NominatimGeocodingProvider } from './adapters/nominatim-geocoding.provider';
import { OsrmRouteProvider } from './adapters/osrm-route.provider';
import { OverpassPlaceDiscoveryProvider } from './adapters/overpass-place-discovery.provider';
import { TOUR_PLANNER_PRESETS } from './fixtures/tour-planner.fixtures';
import { buildGoogleMapsDirectionsUrl, haversineMeters } from './geo-utils';
import type {
  ComputeTourRouteDto,
  CreateSharedTourRouteDto,
  UpdateTourRouteTitleDto,
} from './dto/tour-planner.dto';

export function isTourRouteExpired(route: { expiresAt: Date | null }, now = Date.now()): boolean {
  return Boolean(route.expiresAt && route.expiresAt.getTime() <= now);
}

function stripPointBookHref(point: TourPlacePoint): TourPlacePoint {
  const { bookHref: _ignored, ...rest } = point;
  return rest;
}

function stripCheckpointBookHref(cp: TourCheckpointDto): TourCheckpointDto {
  const { bookHref: _ignored, ...rest } = cp;
  return rest;
}

function generateShareCode(): string {
  return `RT-${randomBytes(3).toString('hex').toUpperCase()}`;
}

export function mapTourRouteSummary(route: TourRoute): SharedTourRouteSummaryDto {
  const origin = route.origin as unknown as TourPlacePoint;
  const destination = route.destination as unknown as TourPlacePoint;
  const checkpoints = (route.checkpoints as unknown as TourCheckpointDto[]) ?? [];
  return {
    id: route.id,
    shareCode: route.shareCode,
    title: route.title,
    origin,
    destination,
    checkpoints,
    distanceMeters: route.distanceMeters,
    durationSeconds: route.durationSeconds,
    isDemoGeometry: route.isDemoGeometry,
    externalNavigationUrl: buildGoogleMapsDirectionsUrl(origin, destination, checkpoints),
  };
}

function mapSpotKindToCategory(kind: string): TourStopCategory {
  if (kind === 'HERITAGE') return 'CULTURE';
  if (
    kind === 'FOREST' ||
    kind === 'TEA_GARDEN' ||
    kind === 'LAKE' ||
    kind === 'WATERFALL' ||
    kind === 'PARK' ||
    kind === 'RIVER'
  ) {
    return 'NATURE';
  }
  return 'TOURIST_SPOT';
}

const VISITABLE_ACTIVITY_TYPES = [
  'ACTIVITY',
  'BOAT',
  'TOUR',
  'TICKET',
  'SHOPPING',
  'FACILITY',
] as const;
const VISITABLE_ACTIVITY_SET = new Set<string>(VISITABLE_ACTIVITY_TYPES);

function resolveRating(
  listing: { id: string; ratingAvg?: number | null; ratingCount?: number | null } | null | undefined,
  reviewStats: Map<string, { ratingAvg: number; ratingCount: number }>,
): { ratingAvg: number | null; ratingCount: number | null } {
  if (!listing) return { ratingAvg: null, ratingCount: null };
  const agg = reviewStats.get(listing.id);
  if (agg && agg.ratingCount > 0) {
    return { ratingAvg: agg.ratingAvg, ratingCount: agg.ratingCount };
  }
  if (
    typeof listing.ratingCount === 'number' &&
    listing.ratingCount > 0 &&
    typeof listing.ratingAvg === 'number' &&
    listing.ratingAvg > 0
  ) {
    return { ratingAvg: listing.ratingAvg, ratingCount: listing.ratingCount };
  }
  return { ratingAvg: null, ratingCount: null };
}

@Injectable()
export class TourPlannerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geocoder: NominatimGeocodingProvider,
    private readonly router: OsrmRouteProvider,
    private readonly discovery: OverpassPlaceDiscoveryProvider,
  ) {}

  getPresets(): TourRoutePresetDto[] {
    return TOUR_PLANNER_PRESETS;
  }

  async geocode(query: string): Promise<TourPlacePoint[]> {
    return this.geocoder.search(query);
  }

  /**
   * Returns Coastline's active Destinations, Tourist Spots, approved Hotels,
   * Dining Venues, and visitable Activity Listings with null-safe price/rating metadata.
   */
  async getCatalog(destinationSlug?: string): Promise<PlannerCatalogResponse> {
    const destFilter = { isActive: true, ...(destinationSlug ? { slug: destinationSlug } : {}) };
    const [destinations, spots, hotels, diningVenues, listings] = await Promise.all([
      this.prisma.destination.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.spot.findMany({
        where: {
          isActive: true,
          destination: destFilter,
        },
        include: {
          destination: { select: { slug: true, name: true } },
          beachPoint: { select: { imageUrl: true, code: true } },
        },
        orderBy: { sortOrder: 'asc' },
        take: 150,
      }),
      this.prisma.hotel.findMany({
        where: {
          isActive: true,
          destination: destFilter,
          AND: [
            { OR: [{ providerId: null }, { provider: { status: 'APPROVED' } }] },
            { OR: [{ listingId: null }, { listing: { status: 'ACTIVE' } }] },
          ],
        },
        include: {
          destination: { select: { slug: true, name: true } },
          spot: { select: { latitude: true, longitude: true } },
          roomTypes: {
            where: { isActive: true },
            select: { basePriceMinor: true, currency: true, isActive: true },
          },
          listing: { select: { id: true, publicId: true, ratingAvg: true, ratingCount: true } },
        },
        orderBy: [{ isFeatured: 'desc' }, { starRating: 'desc' }],
        take: 150,
      }),
      this.prisma.diningVenue.findMany({
        where: {
          isActive: true,
          destination: destFilter,
          AND: [
            { OR: [{ providerId: null }, { provider: { status: 'APPROVED' } }] },
            { OR: [{ listingId: null }, { listing: { status: 'ACTIVE' } }] },
          ],
        },
        include: {
          destination: { select: { slug: true, name: true } },
          spot: { select: { latitude: true, longitude: true } },
          beachPoint: { select: { latitude: true, longitude: true } },
          listing: {
            select: {
              id: true,
              publicId: true,
              fromPriceMinor: true,
              currency: true,
              ratingAvg: true,
              ratingCount: true,
            },
          },
        },
        orderBy: { sortOrder: 'asc' },
        take: 150,
      }),
      this.prisma.listing.findMany({
        where: {
          status: 'ACTIVE',
          provider: { status: 'APPROVED' },
          destination: destFilter,
          type: { in: [...VISITABLE_ACTIVITY_TYPES] },
        },
        include: {
          destination: { select: { slug: true, name: true } },
          spot: { select: { latitude: true, longitude: true, name: true } },
          media: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } },
        },
        orderBy: [{ ratingAvg: 'desc' }, { createdAt: 'desc' }],
        take: 150,
      }),
    ]);

    const listingIds = Array.from(
      new Set([
        ...hotels.map((h) => h.listing?.id).filter((id): id is string => Boolean(id)),
        ...diningVenues.map((v) => v.listing?.id).filter((id): id is string => Boolean(id)),
        ...listings
          .filter((l) => VISITABLE_ACTIVITY_SET.has(l.type))
          .map((l) => l.id),
      ]),
    );

    const reviewStats = new Map<string, { ratingAvg: number; ratingCount: number }>();
    if (listingIds.length > 0 && this.prisma.review?.groupBy) {
      const reviewAggs = await this.prisma.review.groupBy({
        by: ['listingId'],
        where: {
          status: 'PUBLISHED',
          listingId: { in: listingIds },
        },
        _avg: { rating: true },
        _count: { _all: true },
      });
      for (const row of reviewAggs) {
        if (row.listingId && row._count._all > 0 && typeof row._avg.rating === 'number') {
          reviewStats.set(row.listingId, {
            ratingAvg: Number(row._avg.rating.toFixed(2)),
            ratingCount: row._count._all,
          });
        }
      }
    }

    const places: ListedPlannerPlaceDto[] = [];

    for (const spot of spots) {
      places.push({
        id: `spot:${spot.id}`,
        name: spot.name,
        nameBn: spot.nameBn,
        destinationSlug: spot.destination.slug,
        destinationName: spot.destination.name,
        category: mapSpotKindToCategory(spot.kind),
        kind: 'GENERAL_PLACE',
        listingType: 'SPOT',
        subtitle: `${spot.kind.replace('_', ' ')} · ${spot.destination.name}`,
        description: spot.description ?? null,
        latitude: spot.latitude,
        longitude: spot.longitude,
        imageUrl: spot.beachPoint?.imageUrl ?? null,
        href: `/d/${spot.destination.slug}/s/${spot.slug}`,
        bookHref: null,
        listingPublicId: null,
        fromPriceMinor: null,
        currency: null,
        ratingAvg: null,
        ratingCount: null,
      });
    }

    for (const hotel of hotels) {
      const lat = hotel.latitude ?? hotel.spot?.latitude;
      const lon = hotel.longitude ?? hotel.spot?.longitude;
      if (typeof lat !== 'number' || typeof lon !== 'number') continue;

      let minRoom: { basePriceMinor: number; currency: string } | null = null;
      for (const rt of hotel.roomTypes ?? []) {
        if (rt.isActive === false) continue;
        if (typeof rt.basePriceMinor !== 'number' || rt.basePriceMinor <= 0) continue;
        if (!minRoom || rt.basePriceMinor < minRoom.basePriceMinor) {
          minRoom = { basePriceMinor: rt.basePriceMinor, currency: rt.currency ?? 'BDT' };
        }
      }

      const rating = resolveRating(hotel.listing, reviewStats);
      const hotelHref = `/l/hotel-${hotel.slug}`;

      places.push({
        id: `hotel:${hotel.id}`,
        name: hotel.name,
        nameBn: hotel.banglaName ?? null,
        destinationSlug: hotel.destination.slug,
        destinationName: hotel.destination.name,
        category: 'TOURIST_SPOT',
        kind: 'COASTLINE_LISTING',
        listingType: 'STAY',
        subtitle: hotel.area ? `${hotel.area} · ${hotel.destination.name}` : hotel.destination.name,
        description: hotel.description || null,
        latitude: lat,
        longitude: lon,
        imageUrl: hotel.featuredImage ? hotel.featuredImage : null,
        href: hotelHref,
        bookHref: `${hotelHref}/book`,
        listingPublicId: hotel.listing?.publicId ?? null,
        fromPriceMinor: minRoom?.basePriceMinor ?? null,
        currency: minRoom ? minRoom.currency : null,
        ratingAvg: rating.ratingAvg,
        ratingCount: rating.ratingCount,
      });
    }

    for (const venue of diningVenues) {
      const lat = venue.latitude ?? venue.beachPoint?.latitude ?? venue.spot?.latitude;
      const lon = venue.longitude ?? venue.beachPoint?.longitude ?? venue.spot?.longitude;
      if (typeof lat !== 'number' || typeof lon !== 'number') continue;

      const listingPrice =
        venue.listing && typeof venue.listing.fromPriceMinor === 'number' && venue.listing.fromPriceMinor > 0
          ? venue.listing.fromPriceMinor
          : null;
      const rating = resolveRating(venue.listing, reviewStats);
      const diningHref = `/l/dining-${venue.code.toLowerCase()}`;

      places.push({
        id: `dining:${venue.id}`,
        name: venue.name,
        nameBn: venue.nameBn ?? null,
        destinationSlug: venue.destination.slug,
        destinationName: venue.destination.name,
        category: 'FOOD',
        kind: 'COASTLINE_LISTING',
        listingType: 'DINING',
        subtitle: `${venue.kind.replace('_', ' ')} · ${venue.destination.name}`,
        description: venue.description ?? null,
        latitude: lat,
        longitude: lon,
        imageUrl: venue.imageUrl ?? null,
        href: diningHref,
        bookHref: `${diningHref}/book`,
        listingPublicId: venue.listing?.publicId ?? null,
        fromPriceMinor: listingPrice,
        currency: listingPrice !== null ? (venue.listing?.currency ?? 'BDT') : null,
        ratingAvg: rating.ratingAvg,
        ratingCount: rating.ratingCount,
      });
    }

    for (const listing of listings) {
      if (!VISITABLE_ACTIVITY_SET.has(listing.type)) continue;
      const lat = listing.latitude ?? listing.spot?.latitude;
      const lon = listing.longitude ?? listing.spot?.longitude;
      if (typeof lat !== 'number' || typeof lon !== 'number') continue;

      const priceMinor =
        typeof listing.fromPriceMinor === 'number' && listing.fromPriceMinor > 0
          ? listing.fromPriceMinor
          : null;
      const rating = resolveRating(listing, reviewStats);
      const activityHref = `/l/activity-${listing.slug}`;

      places.push({
        id: `listing:${listing.id}`,
        name: listing.title,
        nameBn: listing.titleBn ?? null,
        destinationSlug: listing.destination.slug,
        destinationName: listing.destination.name,
        category: listing.type === 'FACILITY' ? 'FACILITY' : 'TOURIST_SPOT',
        kind: 'COASTLINE_LISTING',
        listingType: 'ACTIVITY',
        subtitle: listing.spot?.name
          ? `${listing.spot.name} · ${listing.destination.name}`
          : listing.destination.name,
        description: listing.summary ?? null,
        latitude: lat,
        longitude: lon,
        imageUrl: listing.media?.[0]?.url ?? null,
        href: activityHref,
        bookHref: activityHref,
        listingPublicId: listing.publicId,
        fromPriceMinor: priceMinor,
        currency: priceMinor !== null ? (listing.currency ?? 'BDT') : null,
        ratingAvg: rating.ratingAvg,
        ratingCount: rating.ratingCount,
      });
    }

    const countsByDest = new Map<string, number>();
    for (const p of places) {
      countsByDest.set(p.destinationSlug, (countsByDest.get(p.destinationSlug) ?? 0) + 1);
    }

    const mappedDestinations: PlannerDestinationDto[] = destinations.map((d) => ({
      slug: d.slug,
      name: d.name,
      nameBn: d.nameBn,
      accent: d.accent,
      latitude: d.latitude,
      longitude: d.longitude,
      mapZoom: d.mapZoom,
      placeCount: countsByDest.get(d.slug) ?? 0,
    }));

    return {
      destinations: mappedDestinations,
      places,
    };
  }

  /**
   * Computes a real multi-stop road route (via OSRM) through the tourist's checkpoints
   * and discovers real-world restaurants, cafes, viewpoints, and attractions along the
   * actual road corridor (via Overpass OpenStreetMap + Coastline Spots/Dining).
   */
  async computeRoute(dto: ComputeTourRouteDto): Promise<ComputeTourRouteResponse> {
    const checkpoints = dto.checkpoints ?? [];
    const waypoints = [
      { latitude: dto.origin.latitude, longitude: dto.origin.longitude },
      ...checkpoints.map((cp) => ({ latitude: cp.latitude, longitude: cp.longitude })),
      { latitude: dto.destination.latitude, longitude: dto.destination.longitude },
    ];

    const routeResult = await this.router.computeRoute(waypoints);

    const spanMeters = haversineMeters(dto.origin, dto.destination);
    const defaultCorridor = spanMeters < 15_000 ? 1000 : spanMeters < 60_000 ? 2800 : 3500;
    const corridorMeters = dto.corridorMeters ?? defaultCorridor;

    const discoveryResult = await this.discovery.discoverAlongRoute({
      geometry: routeResult.geometry,
      corridorMeters,
      categories: dto.categories,
    });

    const externalNavigationUrl = buildGoogleMapsDirectionsUrl(
      dto.origin,
      dto.destination,
      checkpoints,
    );

    const ranked = rankAndSchedule(
      discoveryResult.candidates,
      routeResult.durationSeconds,
      dto.availableMinutes,
      dto.interests,
      dto.visitMinutes,
    );
    return {
      schedule: ranked.schedule,
      geometry: routeResult.geometry,
      geometrySource: routeResult.geometrySource,
      attribution: routeResult.attribution,
      isDemoGeometry: routeResult.isDemoGeometry,
      distanceMeters: routeResult.distanceMeters,
      durationSeconds: routeResult.durationSeconds,
      candidates: ranked.candidates,
      limitations: [...routeResult.limitations, ...discoveryResult.limitations],
      externalNavigationUrl,
    };
  }

  async listMyRoutes(actor: Actor | null): Promise<TourRouteHistoryItemDto[]> {
    if (!actor) throw unauthenticated('Sign in to view your tour plans.');
    const now = new Date();
    const routes = await this.prisma.tourRoute.findMany({
      where: {
        creatorId: actor.id,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        _count: {
          select: {
            rideQuoteRequests: true,
            rideJobs: true,
          },
        },
      },
    });

    const listingIds: string[] = [];
    for (const r of routes) {
      const origin = r.origin as unknown as TourPlacePoint;
      const destination = r.destination as unknown as TourPlacePoint;
      const checkpoints = (r.checkpoints as unknown as TourCheckpointDto[]) ?? [];
      if (origin?.listingPublicId) listingIds.push(origin.listingPublicId);
      if (destination?.listingPublicId) listingIds.push(destination.listingPublicId);
      for (const cp of checkpoints) {
        if (cp?.listingPublicId) listingIds.push(cp.listingPublicId);
      }
    }
    const bookHrefMap = await this.resolveBookHrefMap(listingIds);

    return routes.map((r) => {
      const origin = r.origin as unknown as TourPlacePoint;
      const destination = r.destination as unknown as TourPlacePoint;
      const checkpoints = (r.checkpoints as unknown as TourCheckpointDto[]) ?? [];
      let bookableStopCount = 0;
      if (origin?.listingPublicId && bookHrefMap.get(origin.listingPublicId)) bookableStopCount++;
      for (const cp of checkpoints) {
        if (cp?.listingPublicId && bookHrefMap.get(cp.listingPublicId)) bookableStopCount++;
      }
      if (destination?.listingPublicId && bookHrefMap.get(destination.listingPublicId)) {
        bookableStopCount++;
      }
      return {
        id: r.id,
        shareCode: r.shareCode,
        title: r.title,
        origin: {
          name: origin.name,
          nameBn: origin.nameBn ?? null,
        },
        destination: {
          name: destination.name,
          nameBn: destination.nameBn ?? null,
        },
        checkpointCount: checkpoints.length,
        bookableStopCount,
        distanceMeters: r.distanceMeters,
        durationSeconds: r.durationSeconds,
        linkedRideRequestCount: r._count?.rideQuoteRequests ?? 0,
        linkedRideJobCount: r._count?.rideJobs ?? 0,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      };
    });
  }

  async createSharedRoute(
    actor: Actor | null,
    dto: CreateSharedTourRouteDto,
  ): Promise<SharedTourRouteDto> {
    if (!actor) throw unauthenticated('Choose a visitor account before sharing a route.');
    const verified = await this.router.computeRoute([
      dto.origin,
      ...dto.checkpoints,
      dto.destination,
    ]);
    const title = dto.title?.trim() || `${dto.origin.name} → ${dto.destination.name}`;
    const cleanOrigin = stripPointBookHref(dto.origin);
    const cleanDestination = stripPointBookHref(dto.destination);
    const cleanCheckpoints = dto.checkpoints.map(stripCheckpointBookHref);

    let created: TourRoute | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const shareCode = generateShareCode();
      try {
        created = await this.prisma.tourRoute.create({
          data: {
            shareCode,
            creatorId: actor.id,
            expiresAt: null,
            title,
            origin: cleanOrigin as unknown as object,
            destination: cleanDestination as unknown as object,
            checkpoints: cleanCheckpoints as unknown as object,
            geometry: verified.geometry as unknown as object,
            geometrySource: verified.geometrySource,
            attribution: verified.attribution,
            isDemoGeometry: verified.isDemoGeometry,
            distanceMeters: verified.distanceMeters,
            durationSeconds: verified.durationSeconds,
          },
        });
        break;
      } catch (err) {
        if (attempt === 2) throw err;
      }
    }

    if (!created) {
      throw new Error('Failed to create shared tour route');
    }

    if (this.prisma.auditEvent?.create) {
      await this.prisma.auditEvent.create({
        data: {
          actorUserId: actor.id,
          action: 'tour_route.created',
          entityType: 'TourRoute',
          entityId: created.id,
        },
      });
    }

    return this.mapFullRoute(created, actor);
  }

  async getSharedRoute(shareCode: string, actor: Actor | null = null): Promise<SharedTourRouteDto> {
    const route = await this.prisma.tourRoute.findUnique({
      where: { shareCode: shareCode.trim().toUpperCase() },
    });
    if (!route || isTourRouteExpired(route)) {
      throw new NotFoundException(`Shared route ${shareCode} not found`);
    }
    return this.mapFullRoute(route, actor);
  }

  async renameSharedRoute(
    actor: Actor | null,
    shareCode: string,
    dto: UpdateTourRouteTitleDto,
  ): Promise<SharedTourRouteDto> {
    if (!actor) throw unauthenticated('Sign in to rename a tour plan.');
    const trimmed = dto.title.trim();
    if (!trimmed) {
      throw new BadRequestException('Plan title cannot be empty.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const route = await tx.tourRoute.findFirst({
        where: {
          shareCode: shareCode.trim().toUpperCase(),
          ...(actor.role === 'ADMIN' ? {} : { creatorId: actor.id }),
        },
      });
      if (!route || isTourRouteExpired(route)) {
        throw new NotFoundException('Shared route not found.');
      }
      const next = await tx.tourRoute.update({
        where: { id: route.id },
        data: { title: trimmed },
      });
      await tx.auditEvent.create({
        data: {
          actorUserId: actor.id,
          action: 'tour_route.renamed',
          entityType: 'TourRoute',
          entityId: route.id,
        },
      });
      return next;
    });

    return this.mapFullRoute(updated, actor);
  }

  async deleteSharedRoute(actor: Actor, shareCode: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const route = await tx.tourRoute.findFirst({
        where: {
          shareCode: shareCode.trim().toUpperCase(),
          ...(actor.role === 'ADMIN' ? {} : { creatorId: actor.id }),
        },
      });
      if (!route) throw new NotFoundException('Shared route not found.');
      const deleted = await tx.tourRoute.deleteMany({ where: { id: route.id } });
      if (deleted.count)
        await tx.auditEvent.create({
          data: {
            actorUserId: actor.id,
            action: 'tour_route.deleted',
            entityType: 'TourRoute',
            entityId: route.id,
          },
        });
    });
  }

  async purgeExpiredRoutes(now = new Date()): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ id: string }>
      >`DELETE FROM tour_routes WHERE expires_at IS NOT NULL AND expires_at <= ${now} RETURNING id`;
      if (rows.length)
        await tx.auditEvent.createMany({
          data: rows.map((r) => ({
            actorUserId: null,
            action: 'tour_route.expired',
            entityType: 'TourRoute',
            entityId: r.id,
          })),
        });
      return rows.length;
    });
  }

  private async resolveBookHrefMap(listingPublicIds: string[]): Promise<Map<string, string | null>> {
    const map = new Map<string, string | null>();
    const uniqueIds = Array.from(
      new Set(listingPublicIds.map((id) => id.trim()).filter((id) => id.length > 0)),
    );
    if (uniqueIds.length === 0 || !this.prisma.listing?.findMany) {
      return map;
    }

    const rows = await this.prisma.listing.findMany({
      where: {
        publicId: { in: uniqueIds },
        status: 'ACTIVE',
        provider: { status: 'APPROVED' },
      },
      select: {
        publicId: true,
        slug: true,
        type: true,
        hotel: { select: { slug: true, isActive: true } },
        diningVenue: { select: { code: true, isActive: true } },
      },
    });

    for (const row of rows) {
      let href: string | null = null;
      if (row.hotel && row.hotel.isActive !== false) {
        href = `/l/hotel-${row.hotel.slug}/book`;
      } else if (row.diningVenue && row.diningVenue.isActive !== false) {
        href = `/l/dining-${row.diningVenue.code.toLowerCase()}/book`;
      } else if (VISITABLE_ACTIVITY_SET.has(row.type)) {
        href = `/l/activity-${row.slug}`;
      }
      map.set(row.publicId, href);
    }

    return map;
  }

  private async loadLinkedRides(routeId: string): Promise<LinkedRideSummaryDto> {
    const [rideRequests, rideJobs] = await Promise.all([
      this.prisma.rideQuoteRequest?.findMany
        ? this.prisma.rideQuoteRequest.findMany({
            where: { tourRouteId: routeId },
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              publicRef: true,
              vehicleType: true,
              rideDate: true,
              status: true,
              _count: { select: { bids: true } },
            },
          })
        : Promise.resolve([]),
      this.prisma.rideJob?.findMany
        ? this.prisma.rideJob.findMany({
            where: { tourRouteId: routeId },
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              publicRef: true,
              vehicleLabel: true,
              rideDate: true,
              status: true,
              provider: { select: { name: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    return {
      rideRequests: rideRequests.map((r) => ({
        id: r.id,
        publicRef: r.publicRef,
        vehicleType: r.vehicleType,
        rideDate: r.rideDate,
        status: r.status,
        bidCount: r._count?.bids ?? 0,
      })),
      rideJobs: rideJobs.map((j) => ({
        id: j.id,
        publicRef: j.publicRef,
        vehicleLabel: j.vehicleLabel,
        providerName: j.provider?.name ?? '',
        rideDate: j.rideDate,
        status: j.status,
      })),
    };
  }

  private async mapFullRoute(
    route: TourRoute,
    actor: Actor | null = null,
  ): Promise<SharedTourRouteDto> {
    const summary = mapTourRouteSummary(route);
    const listingIds: string[] = [];
    if (summary.origin.listingPublicId) listingIds.push(summary.origin.listingPublicId);
    if (summary.destination.listingPublicId) listingIds.push(summary.destination.listingPublicId);
    for (const cp of summary.checkpoints) {
      if (cp.listingPublicId) listingIds.push(cp.listingPublicId);
    }
    const bookHrefMap = await this.resolveBookHrefMap(listingIds);

    const origin: TourPlacePoint = {
      ...summary.origin,
      bookHref: summary.origin.listingPublicId
        ? (bookHrefMap.get(summary.origin.listingPublicId) ?? null)
        : null,
    };
    const destination: TourPlacePoint = {
      ...summary.destination,
      bookHref: summary.destination.listingPublicId
        ? (bookHrefMap.get(summary.destination.listingPublicId) ?? null)
        : null,
    };
    const checkpoints: TourCheckpointDto[] = summary.checkpoints.map((cp) => ({
      ...cp,
      bookHref: cp.listingPublicId ? (bookHrefMap.get(cp.listingPublicId) ?? null) : null,
    }));

    const isOwner = Boolean(actor && route.creatorId === actor.id);
    const canEdit = Boolean(actor && (actor.role === 'ADMIN' || actor.id === route.creatorId));
    const linkedRides = isOwner ? await this.loadLinkedRides(route.id) : undefined;

    return {
      ...summary,
      origin,
      destination,
      checkpoints,
      geometry: route.geometry as unknown as GeoJsonLineString,
      geometrySource: route.geometrySource,
      createdAt: route.createdAt.toISOString(),
      expiresAt: route.expiresAt ? route.expiresAt.toISOString() : null,
      attribution: route.attribution,
      isOwner,
      canEdit,
      canDelete: canEdit,
      ...(linkedRides ? { linkedRides } : {}),
    };
  }
}
