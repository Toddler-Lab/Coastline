import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { TourPlacePoint } from '@coastline/api-contracts';
import { PrismaService } from '../../../common/prisma/prisma.service';
import { FIXTURE_GEOCODE_PLACES } from '../fixtures/tour-planner.fixtures';
import type { GeocodingProvider } from '../tour-planner.ports';

@Injectable()
export class NominatimGeocodingProvider implements GeocodingProvider {
  constructor(
    private readonly prisma: PrismaService,
    _config: ConfigService,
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
          destination: { isActive: true },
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

    // Autocomplete is deliberately local-only, even in hybrid mode.
    return this.dedupe(localResults).slice(0, 10);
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
