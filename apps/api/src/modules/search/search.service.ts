import { Injectable } from '@nestjs/common';
import type {
  ListingSummaryDto,
  ListingType,
  NearbyItemDto,
  SearchResponseDto,
} from '@coastline/api-contracts';
import { Prisma } from '@coastline/db';
import { PrismaService } from '../../common/prisma/prisma.service';

const EARTH_RADIUS_M = 6_371_000;

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(
    qRaw: string | undefined,
    destinationRaw?: string,
    type?: ListingType,
  ): Promise<SearchResponseDto> {
    const query = (qRaw ?? '').trim();
    if (!query) {
      return { query: '', destinations: [], spots: [], listings: [], providers: [] };
    }

    const destSlug = destinationRaw === 'coxs' ? 'coxs-bazar' : destinationRaw;
    const like = `%${query}%`;

    const destinations = await this.prisma.$queryRaw<
      Array<{ slug: string; name: string; name_bn: string | null; tagline: string; accent: string }>
    >`
      SELECT slug, name, name_bn, tagline, accent::text
      FROM destinations
      WHERE is_active = true
        AND (
          name ILIKE ${like}
          OR COALESCE(name_bn, '') ILIKE ${like}
          OR tagline ILIKE ${like}
          OR similarity(name, ${query}) > 0.25
        )
      ORDER BY similarity(name, ${query}) DESC, sort_order ASC
      LIMIT 6
    `;

    const spots = await this.prisma.$queryRaw<
      Array<{
        slug: string;
        name: string;
        name_bn: string | null;
        kind: string;
        destination_slug: string;
        destination_name: string;
      }>
    >`
      SELECT s.slug, s.name, s.name_bn, s.kind::text, d.slug AS destination_slug, d.name AS destination_name
      FROM spots s
      JOIN destinations d ON d.id = s.destination_id
      WHERE s.is_active = true
        AND d.is_active = true
        ${destSlug ? Prisma.sql`AND d.slug = ${destSlug}` : Prisma.empty}
        AND (
          s.name ILIKE ${like}
          OR COALESCE(s.name_bn, '') ILIKE ${like}
          OR similarity(s.name, ${query}) > 0.25
        )
      ORDER BY similarity(s.name, ${query}) DESC, s.sort_order ASC
      LIMIT 8
    `;

    const listingRows = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT l.id
      FROM listings l
      JOIN providers p ON p.id = l.provider_id
      JOIN destinations d ON d.id = l.destination_id
      JOIN provider_service_types pst
        ON pst.provider_id = p.id AND pst.listing_type = l.type AND pst.status = 'APPROVED'
      WHERE l.status = 'ACTIVE'
        AND p.status = 'APPROVED'
        AND d.is_active = true
        ${destSlug ? Prisma.sql`AND d.slug = ${destSlug}` : Prisma.empty}
        ${type ? Prisma.sql`AND l.type = ${type}::"ListingType"` : Prisma.empty}
        AND (
          to_tsvector('simple', COALESCE(l.title, '') || ' ' || COALESCE(l.title_bn, '') || ' ' || COALESCE(l.summary, ''))
            @@ plainto_tsquery('simple', ${query})
          OR l.title ILIKE ${like}
          OR COALESCE(l.title_bn, '') ILIKE ${like}
          OR l.summary ILIKE ${like}
          OR similarity(l.title, ${query}) > 0.22
        )
      ORDER BY
        ts_rank(
          to_tsvector('simple', COALESCE(l.title, '') || ' ' || COALESCE(l.title_bn, '') || ' ' || COALESCE(l.summary, '')),
          plainto_tsquery('simple', ${query})
        ) DESC,
        similarity(l.title, ${query}) DESC,
        l.rating_avg DESC
      LIMIT 16
    `;

    const listingIds = listingRows.map((r) => r.id);
    let listings: ListingSummaryDto[] = [];
    if (listingIds.length > 0) {
      const fullRows = await this.prisma.listing.findMany({
        where: { id: { in: listingIds } },
        include: {
          destination: { select: { slug: true, name: true } },
          spot: { select: { slug: true, name: true } },
          provider: { select: { name: true } },
          media: { orderBy: { sortOrder: 'asc' }, take: 1 },
        },
      });
      const byId = new Map(fullRows.map((r) => [r.id, r]));
      listings = listingIds
        .map((id) => byId.get(id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r))
        .map((row) => ({
          id: row.id,
          publicId: row.publicId,
          slug: row.slug,
          type: row.type,
          bookingMode: row.bookingMode,
          title: row.title,
          titleBn: row.titleBn,
          summary: row.summary,
          destinationSlug: row.destination.slug,
          destinationName: row.destination.name,
          spotSlug: row.spot?.slug ?? null,
          spotName: row.spot?.name ?? null,
          providerName: row.provider.name,
          fromPriceMinor: row.fromPriceMinor,
          currency: row.currency,
          ratingAvg: row.ratingAvg,
          ratingCount: row.ratingCount,
          featuredImage: row.media[0]?.url ?? null,
          attributes: (row.attributes ?? {}) as Record<string, unknown>,
        }));
    }

    const providers = await this.prisma.provider.findMany({
      where: {
        status: 'APPROVED',
        destination: { isActive: true, ...(destSlug ? { slug: destSlug } : {}) },
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { nameBn: { contains: query, mode: 'insensitive' } },
          { kindSummary: { contains: query, mode: 'insensitive' } },
        ],
      },
      include: { destination: { select: { slug: true, name: true } } },
      take: 6,
    });

    return {
      query,
      destinations: destinations.map((d) => ({
        slug: d.slug,
        name: d.name,
        nameBn: d.name_bn,
        tagline: d.tagline,
        accent: d.accent,
      })),
      spots: spots.map((s) => ({
        slug: s.slug,
        name: s.name,
        nameBn: s.name_bn,
        kind: s.kind,
        destinationSlug: s.destination_slug,
        destinationName: s.destination_name,
      })),
      listings,
      providers: providers.map((p) => ({
        publicId: p.publicId,
        name: p.name,
        nameBn: p.nameBn,
        kindSummary: p.kindSummary,
        destinationSlug: p.destination.slug,
        destinationName: p.destination.name,
      })),
    };
  }

  async nearby(
    lat: number,
    lng: number,
    type?: ListingType,
    radiusMeters = 5000,
  ): Promise<NearbyItemDto[]> {
    const clampedRadius = Math.min(Math.max(radiusMeters, 100), 50_000);
    const dLat = clampedRadius / 111_320;
    const dLng = clampedRadius / (111_320 * Math.max(Math.cos((lat * Math.PI) / 180), 0.1));

    const rows = await this.prisma.listing.findMany({
      where: {
        status: 'ACTIVE',
        provider: { status: 'APPROVED' },
        destination: { isActive: true },
        ...(type ? { type } : {}),
        latitude: { gte: lat - dLat, lte: lat + dLat },
        longitude: { gte: lng - dLng, lte: lng + dLng },
      },
      include: {
        destination: { select: { slug: true } },
        spot: { select: { slug: true } },
        provider: {
          select: {
            serviceTypes: { where: { status: 'APPROVED' }, select: { listingType: true } },
          },
        },
        media: { orderBy: { sortOrder: 'asc' }, take: 1 },
      },
      take: 80,
    });

    const items: NearbyItemDto[] = [];
    for (const row of rows) {
      if (row.latitude === null || row.longitude === null) continue;
      if (!row.provider.serviceTypes.some((st) => st.listingType === row.type)) continue;
      const distanceMeters = haversineMeters(lat, lng, row.latitude, row.longitude);
      if (distanceMeters > clampedRadius) continue;
      items.push({
        id: row.id,
        publicId: row.publicId,
        slug: row.slug,
        type: row.type,
        title: row.title,
        titleBn: row.titleBn,
        summary: row.summary,
        destinationSlug: row.destination.slug,
        spotSlug: row.spot?.slug ?? null,
        latitude: row.latitude,
        longitude: row.longitude,
        distanceMeters,
        fromPriceMinor: row.fromPriceMinor,
        currency: row.currency,
        featuredImage: row.media[0]?.url ?? null,
        attributes: (row.attributes ?? {}) as Record<string, unknown>,
      });
    }

    return items.sort((a, b) => a.distanceMeters - b.distanceMeters);
  }
}
