import { Injectable } from '@nestjs/common';
import type {
  CancellationPolicyDto,
  ListingDetailDto,
  ListingSortOption,
  ListingSummaryDto,
  ListingType,
  ProviderPublicProfileDto,
} from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import { notFound } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';

export interface ListPublicFilters {
  destination?: string;
  spot?: string;
  type?: ListingType;
  q?: string;
  priceMin?: number;
  priceMax?: number;
  rating?: number;
  sort?: ListingSortOption;
  cursor?: string;
  limit?: number;
}

@Injectable()
export class ListingsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(filters: ListPublicFilters): Promise<ListingSummaryDto[]> {
    const destSlug = filters.destination === 'coxs' ? 'coxs-bazar' : filters.destination;
    const take = Math.min(Math.max(filters.limit ?? 50, 1), 100);

    const orderBy: Prisma.ListingOrderByWithRelationInput[] =
      filters.sort === 'price_asc'
        ? [{ fromPriceMinor: 'asc' }, { createdAt: 'desc' }]
        : filters.sort === 'price_desc'
          ? [{ fromPriceMinor: 'desc' }, { createdAt: 'desc' }]
          : filters.sort === 'rating'
            ? [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }]
            : [{ ratingAvg: 'desc' }, { createdAt: 'desc' }];

    const priceFilter: Prisma.IntFilter | undefined =
      filters.priceMin !== undefined || filters.priceMax !== undefined
        ? {
            ...(filters.priceMin !== undefined ? { gte: filters.priceMin } : {}),
            ...(filters.priceMax !== undefined ? { lte: filters.priceMax } : {}),
          }
        : undefined;

    const rows = await this.prisma.listing.findMany({
      where: {
        status: 'ACTIVE',
        provider: { status: 'APPROVED' },
        destination: {
          isActive: true,
          ...(destSlug ? { slug: destSlug } : {}),
        },
        ...(filters.spot ? { spot: { slug: filters.spot, isActive: true } } : {}),
        ...(filters.type ? { type: filters.type } : {}),
        ...(priceFilter ? { fromPriceMinor: priceFilter } : {}),
        ...(filters.rating !== undefined ? { ratingAvg: { gte: filters.rating } } : {}),
        ...(filters.q
          ? {
              OR: [
                { title: { contains: filters.q, mode: 'insensitive' } },
                { titleBn: { contains: filters.q, mode: 'insensitive' } },
                { summary: { contains: filters.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        destination: { select: { slug: true, name: true } },
        spot: { select: { slug: true, name: true } },
        provider: {
          select: {
            name: true,
            serviceTypes: { where: { status: 'APPROVED' }, select: { listingType: true } },
          },
        },
        media: { orderBy: { sortOrder: 'asc' }, take: 1 },
      },
      orderBy,
      ...(filters.cursor ? { cursor: { id: filters.cursor }, skip: 1 } : {}),
      take,
    });

    return rows
      .filter((row) => row.provider.serviceTypes.some((st) => st.listingType === row.type))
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

  async findPublicDetail(slugOrPublicId: string): Promise<ListingDetailDto> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      slugOrPublicId,
    );
    const row = await this.prisma.listing.findFirst({
      where: {
        status: 'ACTIVE',
        provider: { status: 'APPROVED' },
        destination: { isActive: true },
        OR: [
          { slug: slugOrPublicId },
          { publicId: slugOrPublicId },
          ...(isUuid ? [{ id: slugOrPublicId }] : []),
        ],
      },
      include: {
        destination: { select: { slug: true, name: true } },
        spot: { select: { slug: true, name: true } },
        provider: {
          select: {
            name: true,
            serviceTypes: { where: { status: 'APPROVED' }, select: { listingType: true } },
          },
        },
        media: { orderBy: { sortOrder: 'asc' } },
        offerings: { where: { isActive: true }, orderBy: { priceMinor: 'asc' } },
      },
    });
    if (!row || !row.provider.serviceTypes.some((st) => st.listingType === row.type)) {
      throw notFound('Listing not found.');
    }

    const policy = (row.cancellationPolicy ?? {}) as Partial<CancellationPolicyDto>;
    return {
      id: row.id,
      publicId: row.publicId,
      slug: row.slug,
      type: row.type,
      bookingMode: row.bookingMode,
      title: row.title,
      titleBn: row.titleBn,
      summary: row.summary,
      description: row.description,
      latitude: row.latitude,
      longitude: row.longitude,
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
      galleryImages: row.media.map((m) => m.url),
      attributes: (row.attributes ?? {}) as Record<string, unknown>,
      cancellationPolicy: {
        freeUntilHours: policy.freeUntilHours ?? 6,
        lateRefundPercent: policy.lateRefundPercent ?? 50,
        noShowRefundPercent: policy.noShowRefundPercent ?? 0,
      },
      offerings: row.offerings.map((o) => ({
        id: o.id,
        name: o.name,
        nameBn: o.nameBn,
        description: o.description,
        priceMinor: o.priceMinor,
        currency: o.currency,
        priceUnit: o.priceUnit,
        durationMinutes: o.durationMinutes,
        capacity: o.capacity,
        minQty: o.minQty,
        maxQty: o.maxQty,
      })),
    };
  }

  async findPublicProvider(publicIdOrId: string): Promise<ProviderPublicProfileDto> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      publicIdOrId,
    );
    const provider = await this.prisma.provider.findFirst({
      where: {
        status: 'APPROVED',
        destination: { isActive: true },
        OR: [{ publicId: publicIdOrId }, ...(isUuid ? [{ id: publicIdOrId }] : [])],
      },
      include: {
        destination: { select: { slug: true, name: true } },
        serviceTypes: { where: { status: 'APPROVED' }, select: { listingType: true } },
        listings: {
          where: { status: 'ACTIVE', destination: { isActive: true } },
          include: {
            destination: { select: { slug: true, name: true } },
            spot: { select: { slug: true, name: true } },
            media: { orderBy: { sortOrder: 'asc' }, take: 1 },
          },
          orderBy: [{ ratingAvg: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });
    if (!provider) {
      throw notFound('Provider not found.');
    }

    const approvedTypes = new Set(provider.serviceTypes.map((st) => st.listingType));
    return {
      id: provider.id,
      publicId: provider.publicId,
      name: provider.name,
      nameBn: provider.nameBn,
      kindSummary: provider.kindSummary,
      about: provider.about,
      destinationSlug: provider.destination.slug,
      destinationName: provider.destination.name,
      verifiedAt: provider.verifiedAt?.toISOString() ?? null,
      ratingAvg: provider.ratingAvg,
      ratingCount: provider.ratingCount,
      serviceTypes: Array.from(approvedTypes),
      listings: provider.listings
        .filter((row) => approvedTypes.has(row.type))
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
          providerName: provider.name,
          fromPriceMinor: row.fromPriceMinor,
          currency: row.currency,
          ratingAvg: row.ratingAvg,
          ratingCount: row.ratingCount,
          featuredImage: row.media[0]?.url ?? null,
          attributes: (row.attributes ?? {}) as Record<string, unknown>,
        })),
    };
  }
}
