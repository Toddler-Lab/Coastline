import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import type {
  ComputeTourRouteResponse,
  GeoJsonLineString,
  ListedPlannerPlaceDto,
  PlannerCatalogResponse,
  PlannerDestinationDto,
  SharedTourRouteDto,
  SharedTourRouteSummaryDto,
  TourCheckpointDto,
  TourPlacePoint,
  TourRoutePresetDto,
  TourStopCategory,
} from '@coastline/api-contracts';
import type { TourRoute } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { PrismaService } from '../../common/prisma/prisma.service';
import { NominatimGeocodingProvider } from './adapters/nominatim-geocoding.provider';
import { OsrmRouteProvider } from './adapters/osrm-route.provider';
import { OverpassPlaceDiscoveryProvider } from './adapters/overpass-place-discovery.provider';
import { TOUR_PLANNER_PRESETS } from './fixtures/tour-planner.fixtures';
import { buildGoogleMapsDirectionsUrl, haversineMeters } from './geo-utils';
import type { ComputeTourRouteDto, CreateSharedTourRouteDto } from './dto/tour-planner.dto';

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
   * Returns Coastline's active Destinations and their verified Tourist Spots
   * (accurate real-world coordinates only; avoids stacked/approximate listing coords).
   */
  async getCatalog(destinationSlug?: string): Promise<PlannerCatalogResponse> {
    const [destinations, spots] = await Promise.all([
      this.prisma.destination.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.spot.findMany({
        where: {
          isActive: true,
          ...(destinationSlug ? { destination: { slug: destinationSlug } } : {}),
        },
        include: {
          destination: { select: { slug: true, name: true } },
          beachPoint: { select: { imageUrl: true, code: true } },
        },
        orderBy: { sortOrder: 'asc' },
        take: 150,
      }),
    ]);

    const places: ListedPlannerPlaceDto[] = spots.map((spot) => ({
      id: `spot:${spot.id}`,
      name: spot.name,
      nameBn: spot.nameBn,
      destinationSlug: spot.destination.slug,
      destinationName: spot.destination.name,
      category: mapSpotKindToCategory(spot.kind),
      kind: 'GENERAL_PLACE',
      subtitle: `${spot.kind.replace('_', ' ')} · ${spot.destination.name}`,
      description: spot.description ?? null,
      latitude: spot.latitude,
      longitude: spot.longitude,
      imageUrl: spot.beachPoint?.imageUrl ?? null,
      href: `/d/${spot.destination.slug}/s/${spot.slug}`,
      listingPublicId: null,
    }));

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

    return {
      geometry: routeResult.geometry,
      geometrySource: routeResult.geometrySource,
      attribution: routeResult.attribution,
      isDemoGeometry: routeResult.isDemoGeometry,
      distanceMeters: routeResult.distanceMeters,
      durationSeconds: routeResult.durationSeconds,
      candidates: discoveryResult.candidates,
      limitations: [...routeResult.limitations, ...discoveryResult.limitations],
      externalNavigationUrl,
    };
  }

  async createSharedRoute(
    actor: Actor | null,
    dto: CreateSharedTourRouteDto,
  ): Promise<SharedTourRouteDto> {
    const title = dto.title?.trim() || `${dto.origin.name} → ${dto.destination.name}`;

    let created: TourRoute | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const shareCode = generateShareCode();
      try {
        created = await this.prisma.tourRoute.create({
          data: {
            shareCode,
            creatorId: actor?.id ?? null,
            title,
            origin: dto.origin as unknown as object,
            destination: dto.destination as unknown as object,
            checkpoints: dto.checkpoints as unknown as object,
            geometry: dto.geometry as unknown as object,
            geometrySource: dto.geometrySource,
            isDemoGeometry: dto.isDemoGeometry,
            distanceMeters: dto.distanceMeters ?? null,
            durationSeconds: dto.durationSeconds ?? null,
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

    return this.mapFullRoute(created);
  }

  async getSharedRoute(shareCode: string): Promise<SharedTourRouteDto> {
    const route = await this.prisma.tourRoute.findUnique({
      where: { shareCode: shareCode.trim().toUpperCase() },
    });
    if (!route) {
      throw new NotFoundException(`Shared route ${shareCode} not found`);
    }
    return this.mapFullRoute(route);
  }

  private mapFullRoute(route: TourRoute): SharedTourRouteDto {
    return {
      ...mapTourRouteSummary(route),
      geometry: route.geometry as unknown as GeoJsonLineString,
      geometrySource: route.geometrySource,
      createdAt: route.createdAt.toISOString(),
    };
  }
}
