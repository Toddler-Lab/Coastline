import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import type {
  ApprovalDiffFieldDto,
  CancellationPolicyDto,
  ListingRevisionDto,
  ListingStatus,
  OfferingSlotDto,
  PortalListingDetailDto,
  PortalListingSummaryDto,
  ProviderMemberRole,
  ProviderSlotCalendarDto,
} from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { conflict, forbidden, notFound, unprocessable } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { dhakaDateKey, isDateKey } from '../../common/time/dhaka';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import type {
  AdminListingQueryDto,
  BlockOfferingSlotDto,
  CreateOfferingDto,
  CreateProviderListingDto,
  ListingDecisionDto,
  RevisionDecisionDto,
  UpdateBeachPointPortalDto,
  UpdateDiningTableDto,
  UpdateHotelRoomStatusDto,
  UpdateHotelRoomTypeDto,
  UpdateOfferingDto,
  UpdateProviderListingDto,
  UpdateSunbedPortalDto,
} from './dto/portals.dto';
import { WorkspaceScopeService } from './workspace-scope.service';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || 'listing'}-${randomBytes(3).toString('hex')}`;
}

function formatDiffValue(val: unknown): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'string') return val;
  return JSON.stringify(val);
}

export function buildRevisionDiff(
  live: {
    title: string;
    titleBn: string | null;
    summary: string;
    description: string;
    fromPriceMinor: number;
    cancellationPolicy: unknown;
  },
  payload: Record<string, unknown>,
): ApprovalDiffFieldDto[] {
  const fields: Array<{ key: keyof typeof live; label: string }> = [
    { key: 'title', label: 'Title' },
    { key: 'titleBn', label: 'Bangla title' },
    { key: 'summary', label: 'Summary' },
    { key: 'description', label: 'Description' },
    { key: 'fromPriceMinor', label: 'Starting price (minor units)' },
    { key: 'cancellationPolicy', label: 'Cancellation policy' },
  ];
  return fields
    .filter(({ key }) => payload[key] !== undefined)
    .map(({ key, label }) => {
      const before = formatDiffValue(live[key]);
      const after = formatDiffValue(payload[key]);
      return { field: key, label, before, after, changed: before !== after };
    });
}

@Injectable()
export class PortalListingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: WorkspaceScopeService,
    private readonly audit: AuditService,
  ) {}

  async listAdminListings(query: AdminListingQueryDto): Promise<PortalListingSummaryDto[]> {
    const where: Prisma.ListingWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.destination ? { destination: { slug: query.destination } } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { publicId: { contains: query.q, mode: 'insensitive' } },
              { provider: { name: { contains: query.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    return this.fetchListingSummaries(where);
  }

  async listProviderListings(actor: Actor): Promise<PortalListingSummaryDto[]> {
    const scope = await this.scope.providerScope(actor, { includeUnapproved: true });
    const where: Prisma.ListingWhereInput = scope === null ? {} : { providerId: { in: scope } };
    return this.fetchListingSummaries(where);
  }

  async getListingDetail(
    actor: Actor,
    idOrSlug: string,
    mode: 'provider' | 'admin',
  ): Promise<PortalListingDetailDto> {
    let actorRole: ProviderMemberRole | 'ADMIN' = 'ADMIN';
    let listingId: string;

    if (mode === 'provider') {
      const resolved = await this.scope.assertListing(actor, idOrSlug);
      listingId = resolved.listingId;
      actorRole = resolved.role;
    } else {
      const found = await this.prisma.listing.findFirst({
        where: UUID_RE.test(idOrSlug)
          ? { id: idOrSlug }
          : { OR: [{ slug: idOrSlug }, { publicId: idOrSlug }] },
        select: { id: true },
      });
      if (!found) throw notFound('Listing not found.');
      listingId = found.id;
    }

    const row = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: {
        provider: { select: { id: true, name: true, status: true } },
        destination: { select: { id: true, slug: true, name: true } },
        spot: { select: { id: true, name: true } },
        media: { orderBy: { sortOrder: 'asc' } },
        revisions: {
          where: { status: 'PENDING' },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        offerings: {
          orderBy: { createdAt: 'asc' },
          include: {
            _count: {
              select: {
                slots: { where: { startsAt: { gte: new Date() } } },
              },
            },
          },
        },
        hotel: {
          include: {
            roomTypes: {
              orderBy: { sortOrder: 'asc' },
              include: { rooms: { orderBy: { roomNumber: 'asc' } } },
            },
          },
        },
        diningVenue: {
          include: { tables: { orderBy: { code: 'asc' } } },
        },
        beachPoint: {
          include: { sunbeds: { orderBy: { seq: 'asc' } } },
        },
      },
    });
    if (!row) throw notFound('Listing not found.');

    const pendingRev = row.revisions[0] ?? null;
    const submitter = pendingRev
      ? await this.prisma.user.findUnique({
          where: { id: pendingRev.submittedBy },
          select: { name: true },
        })
      : null;

    const policy = (row.cancellationPolicy ?? {}) as Partial<CancellationPolicyDto>;
    return {
      ...this.serializeSummary(row),
      description: row.description,
      latitude: row.latitude,
      longitude: row.longitude,
      attributes: (row.attributes ?? {}) as Record<string, unknown>,
      cancellationPolicy: {
        freeUntilHours: policy.freeUntilHours ?? 6,
        lateRefundPercent: policy.lateRefundPercent ?? 50,
        noShowRefundPercent: policy.noShowRefundPercent ?? 0,
      },
      galleryImages: row.media.map((m) => m.url),
      actorMemberRole: actorRole,
      pendingRevision: pendingRev
        ? this.serializeRevision(pendingRev, row, submitter?.name ?? null)
        : null,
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
        isActive: o.isActive,
        upcomingSlotCount: o._count.slots,
      })),
      ...(row.hotel
        ? {
            hotelInventory: {
              hotelId: row.hotel.id,
              slug: row.hotel.slug,
              checkInTime: row.hotel.checkInTime,
              checkOutTime: row.hotel.checkOutTime,
              isActive: row.hotel.isActive,
              roomTypes: row.hotel.roomTypes.map((rt) => ({
                id: rt.id,
                code: rt.code,
                name: rt.name,
                description: rt.description,
                maxGuests: rt.maxGuests,
                bedConfig: rt.bedConfig,
                basePriceMinor: rt.basePriceMinor,
                currency: rt.currency,
                isActive: rt.isActive,
                rooms: rt.rooms.map((r) => ({
                  id: r.id,
                  roomNumber: r.roomNumber,
                  floor: r.floor,
                  status: r.status,
                  isActive: r.isActive,
                })),
              })),
            },
          }
        : {}),
      ...(row.diningVenue
        ? {
            diningInventory: {
              venueId: row.diningVenue.id,
              code: row.diningVenue.code,
              openHour: row.diningVenue.openHour,
              closeHour: row.diningVenue.closeHour,
              reservationsEnabled: row.diningVenue.reservationsEnabled,
              deliveryEnabled: row.diningVenue.deliveryEnabled,
              reservationDepositMinor: row.diningVenue.reservationDepositMinor,
              isActive: row.diningVenue.isActive,
              tables: row.diningVenue.tables.map((t) => ({
                id: t.id,
                code: t.code,
                seats: t.seats,
                isActive: t.isActive,
                note: t.note,
              })),
            },
          }
        : {}),
      ...(row.beachPoint
        ? {
            sunbedInventory: {
              beachPointId: row.beachPoint.id,
              code: row.beachPoint.code,
              openHour: row.beachPoint.openHour,
              closeHour: row.beachPoint.closeHour,
              defaultHourlyPriceMinor: row.beachPoint.defaultHourlyPriceMinor,
              isActive: row.beachPoint.isActive,
              sunbeds: row.beachPoint.sunbeds.map((s) => ({
                id: s.id,
                code: s.code,
                seq: s.seq,
                hourlyPriceMinor: s.hourlyPriceMinor,
                currency: s.currency,
                status: s.status,
                note: s.note,
              })),
            },
          }
        : {}),
    };
  }

  async createProviderListing(
    actor: Actor,
    dto: CreateProviderListingDto,
    requestId?: string,
  ): Promise<PortalListingDetailDto> {
    let providerId = dto.providerId;
    if (!providerId) {
      const scope = await this.scope.providerScope(actor);
      if (scope === null) {
        throw unprocessable('providerId is required when creating a listing as ADMIN.');
      }
      if (scope.length === 0) {
        throw forbidden('Your provider account must be approved before creating listings.');
      }
      providerId = scope[0];
    }

    await this.scope.assertProvider(actor, providerId, {
      ownerOnly: 'Only a business owner can create new listings.',
    });

    const serviceType = await this.prisma.providerServiceType.findUnique({
      where: { providerId_listingType: { providerId, listingType: dto.type } },
    });
    if (actor.role !== 'ADMIN' && (!serviceType || serviceType.status !== 'APPROVED')) {
      throw forbidden(`Your provider is not approved for ${dto.type} listings yet.`);
    }

    const dest = await this.prisma.destination.findUnique({ where: { id: dto.destinationId } });
    if (!dest) throw notFound('Destination not found.');
    if (dto.spotId) {
      const spot = await this.prisma.spot.findFirst({
        where: { id: dto.spotId, destinationId: dto.destinationId },
      });
      if (!spot) throw notFound('Spot not found in this destination.');
    }

    const status: ListingStatus = dto.submitForReview ? 'PENDING_REVIEW' : 'DRAFT';
    const createdId = await this.prisma.$transaction(async (tx) => {
      const listing = await tx.listing.create({
        data: {
          publicId: `LST-${randomBytes(4).toString('hex').toUpperCase()}`,
          slug: slugify(dto.title),
          providerId,
          destinationId: dto.destinationId,
          spotId: dto.spotId ?? null,
          type: dto.type,
          bookingMode: dto.bookingMode,
          status,
          title: dto.title.trim(),
          titleBn: dto.titleBn?.trim() || null,
          summary: dto.summary.trim(),
          description: dto.description.trim(),
          fromPriceMinor: dto.fromPriceMinor,
          latitude: dto.latitude ?? null,
          longitude: dto.longitude ?? null,
          cancellationPolicy: (dto.cancellationPolicy ?? {
            freeUntilHours: 6,
            lateRefundPercent: 50,
            noShowRefundPercent: 0,
          }) as Prisma.InputJsonValue,
          attributes: (dto.attributes ?? {}) as Prisma.InputJsonValue,
          ...(dto.imageUrl
            ? {
                media: {
                  create: { url: dto.imageUrl.trim(), sortOrder: 0, alt: dto.title.trim() },
                },
              }
            : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.LISTING_CREATED,
          entityType: 'Listing',
          entityId: listing.id,
          details: { publicId: listing.publicId, type: listing.type, status },
          requestId,
        },
        tx,
      );
      return listing.id;
    });

    return this.getListingDetail(actor, createdId, 'provider');
  }

  /**
   * Updates a listing owned by the provider.
   * Material edits to an ACTIVE listing create/update a PENDING ListingRevision so
   * the live public listing stays untouched until an admin approves the diff.
   */
  async updateProviderListing(
    actor: Actor,
    listingIdOrSlug: string,
    dto: UpdateProviderListingDto,
    requestId?: string,
  ): Promise<PortalListingDetailDto> {
    const { listingId } = await this.scope.assertListing(actor, listingIdOrSlug, {
      ownerOnly: 'Only a business owner can edit listing details and pricing.',
    });

    const existing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!existing) throw notFound('Listing not found.');

    if (existing.status === 'ACTIVE') {
      const payload: Record<string, unknown> = {};
      if (dto.title !== undefined) payload.title = dto.title.trim();
      if (dto.titleBn !== undefined) payload.titleBn = dto.titleBn?.trim() || null;
      if (dto.summary !== undefined) payload.summary = dto.summary.trim();
      if (dto.description !== undefined) payload.description = dto.description.trim();
      if (dto.fromPriceMinor !== undefined) payload.fromPriceMinor = dto.fromPriceMinor;
      if (dto.cancellationPolicy !== undefined) payload.cancellationPolicy = dto.cancellationPolicy;
      if (dto.attributes !== undefined) payload.attributes = dto.attributes;

      if (Object.keys(payload).length === 0) {
        return this.getListingDetail(actor, listingId, 'provider');
      }

      await this.prisma.$transaction(async (tx) => {
        const pending = await tx.listingRevision.findFirst({
          where: { listingId, status: 'PENDING' },
        });
        const rev = pending
          ? await tx.listingRevision.update({
              where: { id: pending.id },
              data: { payload: payload as Prisma.InputJsonValue, submittedBy: actor.id },
            })
          : await tx.listingRevision.create({
              data: {
                listingId,
                payload: payload as Prisma.InputJsonValue,
                submittedBy: actor.id,
                status: 'PENDING',
              },
            });

        await this.audit.record(
          {
            actorUserId: actor.id,
            action: AuditActions.LISTING_REVISION_SUBMITTED,
            entityType: 'ListingRevision',
            entityId: rev.id,
            details: { listingId, fields: Object.keys(payload) },
            requestId,
          },
          tx,
        );
      });

      return this.getListingDetail(actor, listingId, 'provider');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listingId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.titleBn !== undefined ? { titleBn: dto.titleBn?.trim() || null } : {}),
          ...(dto.summary !== undefined ? { summary: dto.summary.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          ...(dto.fromPriceMinor !== undefined ? { fromPriceMinor: dto.fromPriceMinor } : {}),
          ...(dto.spotId !== undefined ? { spotId: dto.spotId } : {}),
          ...(dto.cancellationPolicy !== undefined
            ? { cancellationPolicy: dto.cancellationPolicy as Prisma.InputJsonValue }
            : {}),
          ...(dto.attributes !== undefined
            ? { attributes: dto.attributes as Prisma.InputJsonValue }
            : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.LISTING_UPDATED,
          entityType: 'Listing',
          entityId: listingId,
          details: { fields: Object.keys(dto) },
          requestId,
        },
        tx,
      );
    });

    return this.getListingDetail(actor, listingId, 'provider');
  }

  async submitListingForReview(
    actor: Actor,
    listingIdOrSlug: string,
    requestId?: string,
  ): Promise<PortalListingDetailDto> {
    const { listingId } = await this.scope.assertListing(actor, listingIdOrSlug, {
      ownerOnly: 'Only a business owner can submit listings for approval.',
    });
    const existing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!existing) throw notFound('Listing not found.');
    if (existing.status !== 'DRAFT' && existing.status !== 'CHANGES_REQUESTED') {
      throw conflict(`Listing in ${existing.status} status cannot be submitted for review.`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listingId },
        data: { status: 'PENDING_REVIEW', statusReason: null },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.LISTING_SUBMITTED,
          entityType: 'Listing',
          entityId: listingId,
          details: { fromStatus: existing.status, toStatus: 'PENDING_REVIEW' },
          requestId,
        },
        tx,
      );
    });

    return this.getListingDetail(actor, listingId, 'provider');
  }

  async archiveListing(
    actor: Actor,
    listingIdOrSlug: string,
    requestId?: string,
  ): Promise<PortalListingDetailDto> {
    const { listingId } = await this.scope.assertListing(actor, listingIdOrSlug, {
      ownerOnly: 'Only a business owner can archive a listing.',
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listingId },
        data: { status: 'ARCHIVED' },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.LISTING_ARCHIVED,
          entityType: 'Listing',
          entityId: listingId,
          details: { toStatus: 'ARCHIVED' },
          requestId,
        },
        tx,
      );
    });
    return this.getListingDetail(actor, listingId, 'provider');
  }

  async decideListing(
    actor: Actor,
    listingId: string,
    dto: ListingDecisionDto,
    requestId?: string,
  ): Promise<PortalListingDetailDto> {
    if (!UUID_RE.test(listingId)) throw notFound('Listing not found.');
    const existing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: { hotel: true, diningVenue: true, beachPoint: true },
    });
    if (!existing) throw notFound('Listing not found.');

    const map: Record<ListingDecisionDto['action'], ListingStatus> = {
      approve: 'ACTIVE',
      'request-changes': 'CHANGES_REQUESTED',
      reject: 'REJECTED',
      suspend: 'SUSPENDED',
      reinstate: 'ACTIVE',
    };
    const nextStatus = map[dto.action];

    if (
      (dto.action === 'request-changes' || dto.action === 'reject' || dto.action === 'suspend') &&
      !dto.reason?.trim()
    ) {
      throw unprocessable('A reason is required for this decision.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listingId },
        data: {
          status: nextStatus,
          statusReason: dto.reason?.trim() || null,
          ...(nextStatus === 'ACTIVE' && !existing.publishedAt ? { publishedAt: new Date() } : {}),
        },
      });

      // Keep linked engine active flags aligned on suspend/reinstate/approve
      const activeFlag = nextStatus === 'ACTIVE';
      if (
        existing.hotel &&
        (dto.action === 'suspend' || dto.action === 'reinstate' || dto.action === 'approve')
      ) {
        await tx.hotel.update({ where: { id: existing.hotel.id }, data: { isActive: activeFlag } });
      }
      if (
        existing.diningVenue &&
        (dto.action === 'suspend' || dto.action === 'reinstate' || dto.action === 'approve')
      ) {
        await tx.diningVenue.update({
          where: { id: existing.diningVenue.id },
          data: { isActive: activeFlag },
        });
      }
      if (
        existing.beachPoint &&
        (dto.action === 'suspend' || dto.action === 'reinstate' || dto.action === 'approve')
      ) {
        await tx.beachPoint.update({
          where: { id: existing.beachPoint.id },
          data: { isActive: activeFlag },
        });
      }

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.LISTING_DECISION,
          entityType: 'Listing',
          entityId: listingId,
          details: {
            action: dto.action,
            fromStatus: existing.status,
            toStatus: nextStatus,
            reason: dto.reason?.trim() || null,
          },
          requestId,
        },
        tx,
      );
    });

    return this.getListingDetail(actor, listingId, 'admin');
  }

  async listRevisions(status?: 'PENDING' | 'APPROVED' | 'REJECTED'): Promise<ListingRevisionDto[]> {
    const rows = await this.prisma.listingRevision.findMany({
      where: status ? { status } : {},
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 100,
      include: {
        listing: {
          include: {
            provider: { select: { id: true, name: true } },
            destination: { select: { name: true } },
          },
        },
      },
    });
    const submitterIds = Array.from(new Set(rows.map((r) => r.submittedBy)));
    const users = await this.prisma.user.findMany({
      where: { id: { in: submitterIds } },
      select: { id: true, name: true },
    });
    const userById = new Map(users.map((u) => [u.id, u.name]));

    return rows.map((row) =>
      this.serializeRevision(row, row.listing, userById.get(row.submittedBy) ?? null),
    );
  }

  async decideRevision(
    actor: Actor,
    revisionId: string,
    dto: RevisionDecisionDto,
    requestId?: string,
  ): Promise<ListingRevisionDto> {
    if (!UUID_RE.test(revisionId)) throw notFound('Listing revision not found.');
    const rev = await this.prisma.listingRevision.findUnique({
      where: { id: revisionId },
      include: {
        listing: {
          include: {
            provider: { select: { id: true, name: true } },
            destination: { select: { name: true } },
            hotel: true,
            diningVenue: true,
            beachPoint: true,
          },
        },
      },
    });
    if (!rev) throw notFound('Listing revision not found.');
    if (rev.status !== 'PENDING') {
      throw conflict(`Revision has already been ${rev.status.toLowerCase()}.`);
    }
    if (dto.action === 'reject' && !dto.reason?.trim()) {
      throw unprocessable('A reason is required when rejecting a revision.');
    }

    const payload = (rev.payload ?? {}) as Record<string, unknown>;
    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.action === 'approve') {
        const listingPatch: Prisma.ListingUpdateInput = {};
        if (typeof payload.title === 'string') listingPatch.title = payload.title;
        if (payload.titleBn === null || typeof payload.titleBn === 'string') {
          listingPatch.titleBn = payload.titleBn;
        }
        if (typeof payload.summary === 'string') listingPatch.summary = payload.summary;
        if (typeof payload.description === 'string') listingPatch.description = payload.description;
        if (typeof payload.fromPriceMinor === 'number') {
          listingPatch.fromPriceMinor = payload.fromPriceMinor;
        }
        if (payload.cancellationPolicy && typeof payload.cancellationPolicy === 'object') {
          listingPatch.cancellationPolicy = payload.cancellationPolicy as Prisma.InputJsonValue;
        }
        if (payload.attributes && typeof payload.attributes === 'object') {
          listingPatch.attributes = payload.attributes as Prisma.InputJsonValue;
        }

        await tx.listing.update({ where: { id: rev.listingId }, data: listingPatch });

        // Sync linked engine summary fields so visitor pages stay consistent
        if (rev.listing.hotel) {
          await tx.hotel.update({
            where: { id: rev.listing.hotel.id },
            data: {
              ...(typeof payload.title === 'string' ? { name: payload.title } : {}),
              ...(payload.titleBn === null || typeof payload.titleBn === 'string'
                ? { banglaName: payload.titleBn }
                : {}),
              ...(typeof payload.description === 'string'
                ? { description: payload.description }
                : {}),
            },
          });
        }
        if (rev.listing.diningVenue) {
          await tx.diningVenue.update({
            where: { id: rev.listing.diningVenue.id },
            data: {
              ...(typeof payload.title === 'string' ? { name: payload.title } : {}),
              ...(payload.titleBn === null || typeof payload.titleBn === 'string'
                ? { nameBn: payload.titleBn }
                : {}),
              ...(typeof payload.description === 'string'
                ? { description: payload.description }
                : {}),
            },
          });
        }
        if (rev.listing.beachPoint) {
          await tx.beachPoint.update({
            where: { id: rev.listing.beachPoint.id },
            data: {
              ...(typeof payload.description === 'string'
                ? { description: payload.description }
                : {}),
              ...(typeof payload.fromPriceMinor === 'number'
                ? { defaultHourlyPriceMinor: payload.fromPriceMinor }
                : {}),
            },
          });
        }
      }

      const nextRev = await tx.listingRevision.update({
        where: { id: revisionId },
        data: {
          status: dto.action === 'approve' ? 'APPROVED' : 'REJECTED',
          reviewedBy: actor.id,
          reason: dto.reason?.trim() || null,
        },
        include: {
          listing: {
            include: {
              provider: { select: { id: true, name: true } },
              destination: { select: { name: true } },
            },
          },
        },
      });

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.LISTING_REVISION_DECIDED,
          entityType: 'ListingRevision',
          entityId: revisionId,
          details: {
            listingId: rev.listingId,
            action: dto.action,
            reason: dto.reason?.trim() || null,
            appliedFields: Object.keys(payload),
          },
          requestId,
        },
        tx,
      );

      return nextRev;
    });

    const submitter = await this.prisma.user.findUnique({
      where: { id: updated.submittedBy },
      select: { name: true },
    });
    return this.serializeRevision(updated, updated.listing, submitter?.name ?? null);
  }

  /* ------------------------------------------------------------------------ */
  /* Provider Offerings, Calendar Slot Blocking & Engine Inventory            */
  /* ------------------------------------------------------------------------ */

  async createOffering(
    actor: Actor,
    listingIdOrSlug: string,
    dto: CreateOfferingDto,
    requestId?: string,
  ): Promise<PortalListingDetailDto> {
    const { listingId } = await this.scope.assertListing(actor, listingIdOrSlug, {
      ownerOnly: 'Only a business owner can add offerings and prices.',
    });

    const startTimes = dto.startTimes?.length ? dto.startTimes : ['09:00', '14:00'];
    const durationMin = dto.durationMinutes ?? 60;

    await this.prisma.$transaction(async (tx) => {
      const offering = await tx.offering.create({
        data: {
          listingId,
          name: dto.name.trim(),
          nameBn: dto.nameBn?.trim() || null,
          description: dto.description?.trim() || null,
          priceMinor: dto.priceMinor,
          priceUnit: dto.priceUnit,
          durationMinutes: durationMin,
          capacity: dto.capacity,
          minQty: dto.minQty ?? 1,
          maxQty: dto.maxQty ?? Math.min(dto.capacity, 8),
        },
      });

      // Generate upcoming 7 days of slots so calendar & checkout work immediately
      const todayKey = dhakaDateKey();
      for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        const dayKey = new Date(Date.parse(`${todayKey}T00:00:00.000Z`) + dayOffset * 86_400_000)
          .toISOString()
          .slice(0, 10);
        for (const time of startTimes) {
          if (!/^\d{2}:\d{2}$/.test(time)) continue;
          const startsAt = new Date(`${dayKey}T${time}:00+06:00`);
          const endsAt = new Date(startsAt.getTime() + durationMin * 60_000);
          await tx.offeringSlot.upsert({
            where: { offeringId_startsAt: { offeringId: offering.id, startsAt } },
            update: {},
            create: {
              offeringId: offering.id,
              startsAt,
              endsAt,
              capacity: dto.capacity,
            },
          });
        }
      }

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.OFFERING_CREATED,
          entityType: 'Offering',
          entityId: offering.id,
          details: { listingId, name: offering.name, priceMinor: offering.priceMinor },
          requestId,
        },
        tx,
      );
    });

    return this.getListingDetail(actor, listingId, 'provider');
  }

  async updateOffering(
    actor: Actor,
    offeringId: string,
    dto: UpdateOfferingDto,
    requestId?: string,
  ): Promise<{ id: string; isActive: boolean; priceMinor: number; capacity: number }> {
    const { role } = await this.scope.assertOffering(actor, offeringId);
    const changed = Object.entries(dto).filter(([, value]) => value !== undefined);
    const staffSafe = changed.every(([key]) => key === 'isActive');
    if (role === 'STAFF' && !staffSafe) {
      throw forbidden('Only a business owner can change offering names, prices, or capacity.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const o = await tx.offering.update({
        where: { id: offeringId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn?.trim() || null } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.priceMinor !== undefined ? { priceMinor: dto.priceMinor } : {}),
          ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.OFFERING_UPDATED,
          entityType: 'Offering',
          entityId: offeringId,
          details: { fields: changed.map(([k]) => k) },
          requestId,
        },
        tx,
      );
      return o;
    });

    return {
      id: updated.id,
      isActive: updated.isActive,
      priceMinor: updated.priceMinor,
      capacity: updated.capacity,
    };
  }

  async getProviderSlotCalendar(
    actor: Actor,
    listingIdOrSlug: string,
    date?: string,
  ): Promise<ProviderSlotCalendarDto> {
    const { listingId } = await this.scope.assertListing(actor, listingIdOrSlug);
    const dateKey = date && isDateKey(date) ? date : dhakaDateKey();
    const dayStart = new Date(`${dateKey}T00:00:00+06:00`);
    const dayEnd = new Date(dayStart.getTime() + 86_400_000);

    const listing = await this.prisma.listing.findUniqueOrThrow({
      where: { id: listingId },
      include: {
        offerings: {
          orderBy: { createdAt: 'asc' },
          include: {
            slots: {
              where: { startsAt: { gte: dayStart, lt: dayEnd } },
              orderBy: { startsAt: 'asc' },
            },
          },
        },
      },
    });

    return {
      listingId: listing.id,
      listingTitle: listing.title,
      date: dateKey,
      offerings: listing.offerings.map((o) => ({
        id: o.id,
        name: o.name,
        capacity: o.capacity,
        slots: o.slots.map((s) => ({
          id: s.id,
          offeringId: s.offeringId,
          startsAt: s.startsAt.toISOString(),
          endsAt: s.endsAt.toISOString(),
          capacity: s.capacity,
          booked: s.booked,
          remaining: s.isBlocked ? 0 : Math.max(0, s.capacity - s.booked),
          isBlocked: s.isBlocked,
        })),
      })),
    };
  }

  async blockOfferingSlot(
    actor: Actor,
    slotId: string,
    dto: BlockOfferingSlotDto,
    requestId?: string,
  ): Promise<OfferingSlotDto> {
    await this.scope.assertOfferingSlot(actor, slotId);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM offering_slots WHERE id = ${slotId}::uuid FOR UPDATE`;
      const slot = await tx.offeringSlot.update({
        where: { id: slotId },
        data: { isBlocked: dto.isBlocked },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.OFFERING_SLOT_BLOCKED,
          entityType: 'OfferingSlot',
          entityId: slotId,
          details: { isBlocked: dto.isBlocked },
          requestId,
        },
        tx,
      );
      return slot;
    });

    return {
      id: updated.id,
      offeringId: updated.offeringId,
      startsAt: updated.startsAt.toISOString(),
      endsAt: updated.endsAt.toISOString(),
      capacity: updated.capacity,
      booked: updated.booked,
      remaining: updated.isBlocked ? 0 : Math.max(0, updated.capacity - updated.booked),
      isBlocked: updated.isBlocked,
    };
  }

  async updateHotelRoomType(
    actor: Actor,
    roomTypeId: string,
    dto: UpdateHotelRoomTypeDto,
    requestId?: string,
  ) {
    const { hotelId } = await this.scope.assertHotelRoomType(actor, roomTypeId, {
      ownerOnly: 'Only a business owner can change room type names, capacity, or prices.',
    });

    const updated = await this.prisma.$transaction(async (tx) => {
      const rt = await tx.roomType.update({
        where: { id: roomTypeId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.basePriceMinor !== undefined ? { basePriceMinor: dto.basePriceMinor } : {}),
          ...(dto.maxGuests !== undefined ? { maxGuests: dto.maxGuests } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.HOTEL_ROOM_TYPE_UPDATED,
          entityType: 'RoomType',
          entityId: roomTypeId,
          details: { hotelId, fields: Object.keys(dto) },
          requestId,
        },
        tx,
      );
      return rt;
    });

    return updated;
  }

  async updateHotelRoomStatus(
    actor: Actor,
    roomId: string,
    dto: UpdateHotelRoomStatusDto,
    requestId?: string,
  ) {
    await this.scope.assertHotelRoom(actor, roomId);
    return this.prisma.$transaction(async (tx) => {
      const room = await tx.hotelRoom.update({
        where: { id: roomId },
        data: {
          status: dto.status,
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.HOTEL_ROOM_UPDATED,
          entityType: 'HotelRoom',
          entityId: roomId,
          details: { status: dto.status, isActive: room.isActive },
          requestId,
        },
        tx,
      );
      return room;
    });
  }

  async updateBeachPoint(
    actor: Actor,
    code: string,
    dto: UpdateBeachPointPortalDto,
    requestId?: string,
  ) {
    const { beachPointId } = await this.scope.assertBeachPoint(actor, code, {
      ownerOnly: 'Only a business owner can change beach point hours or default hourly pricing.',
    });
    if (
      dto.openHour !== undefined &&
      dto.closeHour !== undefined &&
      dto.closeHour <= dto.openHour
    ) {
      throw unprocessable('Closing hour must be after opening hour.');
    }

    return this.prisma.$transaction(async (tx) => {
      const bp = await tx.beachPoint.update({
        where: { id: beachPointId },
        data: {
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.openHour !== undefined ? { openHour: dto.openHour } : {}),
          ...(dto.closeHour !== undefined ? { closeHour: dto.closeHour } : {}),
          ...(dto.defaultHourlyPriceMinor !== undefined
            ? { defaultHourlyPriceMinor: dto.defaultHourlyPriceMinor }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.BEACH_POINT_UPDATED,
          entityType: 'BeachPoint',
          entityId: beachPointId,
          details: { code: bp.code, fields: Object.keys(dto) },
          requestId,
        },
        tx,
      );
      return bp;
    });
  }

  async updateSunbed(
    actor: Actor,
    sunbedId: string,
    dto: UpdateSunbedPortalDto,
    requestId?: string,
  ) {
    const { role } = await this.scope.assertSunbed(actor, sunbedId);
    const changed = Object.entries(dto).filter(([, value]) => value !== undefined);
    const staffSafe = changed.every(([key]) => key === 'status' || key === 'note');
    if (role === 'STAFF' && !staffSafe) {
      throw forbidden('Only a business owner can change sunbed hourly pricing.');
    }

    return this.prisma.$transaction(async (tx) => {
      const bed = await tx.sunbed.update({
        where: { id: sunbedId },
        data: {
          ...(dto.hourlyPriceMinor !== undefined ? { hourlyPriceMinor: dto.hourlyPriceMinor } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.note !== undefined ? { note: dto.note?.trim() || null } : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.SUNBED_UPDATED,
          entityType: 'Sunbed',
          entityId: sunbedId,
          details: { code: bed.code, fields: changed.map(([k]) => k) },
          requestId,
        },
        tx,
      );
      return bed;
    });
  }

  async updateDiningTable(
    actor: Actor,
    tableId: string,
    dto: UpdateDiningTableDto,
    requestId?: string,
  ) {
    await this.scope.assertDiningTable(actor, tableId);
    return this.prisma.$transaction(async (tx) => {
      const table = await tx.diningTable.update({
        where: { id: tableId },
        data: {
          isActive: dto.isActive,
          ...(dto.note !== undefined ? { note: dto.note?.trim() || null } : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.DINING_TABLE_UPDATED,
          entityType: 'DiningTable',
          entityId: tableId,
          details: { code: table.code, isActive: dto.isActive },
          requestId,
        },
        tx,
      );
      return table;
    });
  }

  private async fetchListingSummaries(
    where: Prisma.ListingWhereInput,
  ): Promise<PortalListingSummaryDto[]> {
    const rows = await this.prisma.listing.findMany({
      where,
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
      include: {
        provider: { select: { id: true, name: true, status: true } },
        destination: { select: { id: true, slug: true, name: true } },
        spot: { select: { id: true, name: true } },
        media: { orderBy: { sortOrder: 'asc' }, take: 1 },
        revisions: { where: { status: 'PENDING' }, select: { id: true } },
        hotel: { select: { slug: true } },
        diningVenue: { select: { code: true } },
        beachPoint: { select: { code: true } },
      },
    });
    return rows.map((row) => this.serializeSummary(row));
  }

  private serializeSummary(row: {
    id: string;
    publicId: string;
    slug: string;
    type: PortalListingSummaryDto['type'];
    bookingMode: PortalListingSummaryDto['bookingMode'];
    status: PortalListingSummaryDto['status'];
    statusReason: string | null;
    title: string;
    titleBn: string | null;
    summary: string;
    fromPriceMinor: number;
    currency: string;
    updatedAt: Date;
    provider: { id: string; name: string; status: PortalListingSummaryDto['providerStatus'] };
    destination: { id: string; slug: string; name: string };
    spot: { id: string; name: string } | null;
    media: Array<{ url: string }>;
    revisions: Array<{ id: string }>;
    hotel: { slug: string } | null;
    diningVenue: { code: string } | null;
    beachPoint: { code: string } | null;
  }): PortalListingSummaryDto {
    const engineRef: PortalListingSummaryDto['engineRef'] = row.hotel
      ? { kind: 'HOTEL', codeOrSlug: row.hotel.slug }
      : row.diningVenue
        ? { kind: 'DINING', codeOrSlug: row.diningVenue.code }
        : row.beachPoint
          ? { kind: 'SUNBED', codeOrSlug: row.beachPoint.code }
          : row.type === 'PHOTOGRAPHER'
            ? { kind: 'PHOTOGRAPHER', codeOrSlug: row.slug }
            : { kind: 'OFFERING', codeOrSlug: row.slug };

    return {
      id: row.id,
      publicId: row.publicId,
      slug: row.slug,
      type: row.type,
      bookingMode: row.bookingMode,
      status: row.status,
      statusReason: row.statusReason,
      title: row.title,
      titleBn: row.titleBn,
      summary: row.summary,
      providerId: row.provider.id,
      providerName: row.provider.name,
      providerStatus: row.provider.status,
      destinationId: row.destination.id,
      destinationSlug: row.destination.slug,
      destinationName: row.destination.name,
      spotId: row.spot?.id ?? null,
      spotName: row.spot?.name ?? null,
      fromPriceMinor: row.fromPriceMinor,
      currency: row.currency,
      featuredImage: row.media[0]?.url ?? null,
      hasPendingRevision: row.revisions.length > 0,
      engineRef,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private serializeRevision(
    rev: {
      id: string;
      listingId: string;
      payload: Prisma.JsonValue;
      status: ListingRevisionDto['status'];
      submittedBy: string;
      reviewedBy: string | null;
      reason: string | null;
      createdAt: Date;
      updatedAt: Date;
    },
    listing: {
      publicId: string;
      slug: string;
      title: string;
      titleBn: string | null;
      summary: string;
      description: string;
      fromPriceMinor: number;
      cancellationPolicy: Prisma.JsonValue;
      type: ListingRevisionDto['listingType'];
      provider: { id: string; name: string };
      destination: { name: string };
    },
    submittedByName: string | null,
  ): ListingRevisionDto {
    const payload = (rev.payload ?? {}) as Record<string, unknown>;
    return {
      id: rev.id,
      listingId: rev.listingId,
      listingPublicId: listing.publicId,
      listingSlug: listing.slug,
      listingTitle: listing.title,
      listingType: listing.type,
      providerId: listing.provider.id,
      providerName: listing.provider.name,
      destinationName: listing.destination.name,
      status: rev.status,
      submittedBy: rev.submittedBy,
      submittedByName,
      reviewedBy: rev.reviewedBy,
      reason: rev.reason,
      payload,
      diff: buildRevisionDiff(listing, payload),
      createdAt: rev.createdAt.toISOString(),
      updatedAt: rev.updatedAt.toISOString(),
    };
  }
}
