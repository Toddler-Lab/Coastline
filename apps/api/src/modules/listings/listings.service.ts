import { Injectable } from '@nestjs/common';
import type {
  CancellationPolicyDto,
  ListingDetailDto,
  ListingSummaryDto,
  ListingType,
} from '@coastline/api-contracts';
import { notFound } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class ListingsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(filters: {
    destination?: string;
    spot?: string;
    type?: ListingType;
    q?: string;
  }): Promise<ListingSummaryDto[]> {
    const destSlug = filters.destination === 'coxs' ? 'coxs-bazar' : filters.destination;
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
        ...(filters.q
          ? {
              OR: [
                { title: { contains: filters.q, mode: 'insensitive' } },
                { summary: { contains: filters.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        destination: { select: { slug: true, name: true } },
        spot: { select: { slug: true, name: true } },
        provider: { select: { name: true } },
        media: { orderBy: { sortOrder: 'asc' }, take: 1 },
      },
      orderBy: [{ ratingAvg: 'desc' }, { createdAt: 'desc' }],
    });

    return rows.map((row) => ({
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
        provider: { select: { name: true } },
        media: { orderBy: { sortOrder: 'asc' } },
        offerings: { where: { isActive: true }, orderBy: { priceMinor: 'asc' } },
      },
    });
    if (!row) {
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
}
