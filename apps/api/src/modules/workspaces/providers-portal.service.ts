import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import type {
  AdminProviderDetailDto,
  AdminProviderSummaryDto,
  PortalListingSummaryDto,
  ProviderStatus,
} from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { conflict, notFound, unprocessable } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import type {
  AdminProviderQueryDto,
  ProviderApplicationDto,
  ProviderDecisionDto,
  UpdateProviderProfileDto,
  UpsertProviderMemberDto,
  UpsertProviderServiceTypeDto,
} from './dto/portals.dto';
import { WorkspaceScopeService } from './workspace-scope.service';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveListingEngineRef(row: {
  slug: string;
  type: string;
  hotel?: { slug: string } | null;
  diningVenue?: { code: string } | null;
  beachPoint?: { code: string } | null;
}): PortalListingSummaryDto['engineRef'] {
  if (row.hotel) return { kind: 'HOTEL', codeOrSlug: row.hotel.slug };
  if (row.diningVenue) return { kind: 'DINING', codeOrSlug: row.diningVenue.code };
  if (row.beachPoint) return { kind: 'SUNBED', codeOrSlug: row.beachPoint.code };
  if (row.type === 'PHOTOGRAPHER') return { kind: 'PHOTOGRAPHER', codeOrSlug: row.slug };
  return { kind: 'OFFERING', codeOrSlug: row.slug };
}

@Injectable()
export class ProvidersPortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: WorkspaceScopeService,
    private readonly audit: AuditService,
  ) {}

  async submitApplication(
    actor: Actor,
    dto: ProviderApplicationDto,
    requestId?: string,
  ): Promise<AdminProviderDetailDto> {
    const dest = await this.prisma.destination.findUnique({ where: { id: dto.destinationId } });
    if (!dest) throw notFound('Destination not found.');

    const uniqueTypes = Array.from(new Set(dto.serviceTypes));
    const publicId = `PRV-${randomBytes(4).toString('hex').toUpperCase()}`;

    const providerId = await this.prisma.$transaction(async (tx) => {
      const provider = await tx.provider.create({
        data: {
          publicId,
          name: dto.name.trim(),
          nameBn: dto.nameBn?.trim() || null,
          kindSummary: dto.kindSummary?.trim() || null,
          destinationId: dto.destinationId,
          phone: dto.phone.trim(),
          email: dto.email?.trim() || actor.email || null,
          about: dto.about?.trim() || null,
          payoutMethodLabel: dto.payoutMethodLabel?.trim() || null,
          documentMediaIds: dto.documentMediaIds ?? [],
          status: 'APPLIED',
          serviceTypes: {
            create: uniqueTypes.map((listingType) => ({
              listingType,
              status: 'APPLIED',
            })),
          },
          members: {
            create: {
              userId: actor.id,
              role: 'OWNER',
            },
          },
        },
      });

      if (actor.role === 'TOURIST') {
        await tx.user.update({
          where: { id: actor.id },
          data: { role: 'PROVIDER' },
        });
      }

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PROVIDER_APPLIED,
          entityType: 'Provider',
          entityId: provider.id,
          details: {
            publicId: provider.publicId,
            name: provider.name,
            destinationSlug: dest.slug,
            serviceTypes: uniqueTypes,
          },
          requestId,
        },
        tx,
      );

      return provider.id;
    });

    return this.getAdminProvider(providerId);
  }

  async listMyProviders(actor: Actor): Promise<AdminProviderDetailDto[]> {
    const scope = await this.scope.providerScope(actor, { includeUnapproved: true });
    const rows = await this.prisma.provider.findMany({
      where: scope === null ? {} : { id: { in: scope } },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    return Promise.all(rows.map((row) => this.getAdminProvider(row.id)));
  }

  async updateMyProviderProfile(
    actor: Actor,
    providerId: string,
    dto: UpdateProviderProfileDto,
    requestId?: string,
  ): Promise<AdminProviderDetailDto> {
    await this.scope.assertProvider(actor, providerId, {
      ownerOnly: 'Only a business owner can edit provider profile and payout details.',
      includeUnapproved: true,
    });
    const existing = await this.prisma.provider.findUnique({ where: { id: providerId } });
    if (!existing) throw notFound('Provider not found.');

    const shouldResubmit = existing.status === 'CHANGES_REQUESTED';

    await this.prisma.$transaction(async (tx) => {
      await tx.provider.update({
        where: { id: providerId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn?.trim() || null } : {}),
          ...(dto.kindSummary !== undefined
            ? { kindSummary: dto.kindSummary?.trim() || null }
            : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
          ...(dto.email !== undefined ? { email: dto.email?.trim() || null } : {}),
          ...(dto.about !== undefined ? { about: dto.about?.trim() || null } : {}),
          ...(dto.payoutMethodLabel !== undefined
            ? { payoutMethodLabel: dto.payoutMethodLabel?.trim() || null }
            : {}),
          ...(shouldResubmit ? { status: 'APPLIED', reviewNote: null } : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PROVIDER_UPDATED,
          entityType: 'Provider',
          entityId: providerId,
          details: { resubmitted: shouldResubmit, fields: Object.keys(dto) },
          requestId,
        },
        tx,
      );
    });

    return this.getAdminProvider(providerId);
  }

  async listAdminProviders(query: AdminProviderQueryDto): Promise<AdminProviderSummaryDto[]> {
    const where: Prisma.ProviderWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.destination ? { destination: { slug: query.destination } } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { publicId: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.provider.findMany({
      where,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      include: {
        destination: { select: { slug: true, name: true } },
        serviceTypes: { orderBy: { listingType: 'asc' } },
        _count: { select: { members: true, listings: true } },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      publicId: row.publicId,
      name: row.name,
      nameBn: row.nameBn,
      kindSummary: row.kindSummary,
      destinationId: row.destinationId,
      destinationSlug: row.destination.slug,
      destinationName: row.destination.name,
      phone: row.phone,
      email: row.email,
      status: row.status,
      reviewNote: row.reviewNote,
      payoutMethodLabel: row.payoutMethodLabel,
      verifiedAt: row.verifiedAt?.toISOString() ?? null,
      commissionOverrideBps: row.commissionOverrideBps,
      serviceTypes: row.serviceTypes.map((st) => ({
        id: st.id,
        listingType: st.listingType,
        status: st.status,
      })),
      memberCount: row._count.members,
      listingCount: row._count.listings,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async getAdminProvider(idOrPublicId: string): Promise<AdminProviderDetailDto> {
    const row = await this.prisma.provider.findFirst({
      where: UUID_RE.test(idOrPublicId) ? { id: idOrPublicId } : { publicId: idOrPublicId },
      include: {
        destination: { select: { slug: true, name: true } },
        serviceTypes: { orderBy: { listingType: 'asc' } },
        members: {
          orderBy: { createdAt: 'asc' },
          include: { user: { select: { id: true, name: true, email: true } } },
        },
        listings: {
          orderBy: { updatedAt: 'desc' },
          include: {
            destination: { select: { slug: true, name: true } },
            spot: { select: { name: true } },
            media: { orderBy: { sortOrder: 'asc' }, take: 1 },
            revisions: { where: { status: 'PENDING' }, select: { id: true } },
            hotel: { select: { slug: true } },
            diningVenue: { select: { code: true } },
            beachPoint: { select: { code: true } },
          },
        },
      },
    });
    if (!row) throw notFound('Provider not found.');

    return {
      id: row.id,
      publicId: row.publicId,
      name: row.name,
      nameBn: row.nameBn,
      kindSummary: row.kindSummary,
      destinationId: row.destinationId,
      destinationSlug: row.destination.slug,
      destinationName: row.destination.name,
      phone: row.phone,
      email: row.email,
      about: row.about,
      documentMediaIds: row.documentMediaIds,
      status: row.status,
      reviewNote: row.reviewNote,
      payoutMethodLabel: row.payoutMethodLabel,
      verifiedAt: row.verifiedAt?.toISOString() ?? null,
      commissionOverrideBps: row.commissionOverrideBps,
      serviceTypes: row.serviceTypes.map((st) => ({
        id: st.id,
        listingType: st.listingType,
        status: st.status,
      })),
      memberCount: row.members.length,
      listingCount: row.listings.length,
      createdAt: row.createdAt.toISOString(),
      members: row.members.map((m) => ({
        id: m.id,
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        createdAt: m.createdAt.toISOString(),
      })),
      listings: row.listings.map((l) => ({
        id: l.id,
        publicId: l.publicId,
        slug: l.slug,
        type: l.type,
        bookingMode: l.bookingMode,
        status: l.status,
        statusReason: l.statusReason,
        title: l.title,
        titleBn: l.titleBn,
        summary: l.summary,
        providerId: row.id,
        providerName: row.name,
        providerStatus: row.status,
        destinationId: l.destinationId,
        destinationSlug: l.destination.slug,
        destinationName: l.destination.name,
        spotId: l.spotId,
        spotName: l.spot?.name ?? null,
        fromPriceMinor: l.fromPriceMinor,
        currency: l.currency,
        featuredImage: l.media[0]?.url ?? null,
        hasPendingRevision: l.revisions.length > 0,
        engineRef: resolveListingEngineRef(l),
        updatedAt: l.updatedAt.toISOString(),
      })),
    };
  }

  async decideProvider(
    actor: Actor,
    providerId: string,
    dto: ProviderDecisionDto,
    requestId?: string,
  ): Promise<AdminProviderDetailDto> {
    if (!UUID_RE.test(providerId)) throw notFound('Provider not found.');
    const existing = await this.prisma.provider.findUnique({ where: { id: providerId } });
    if (!existing) throw notFound('Provider not found.');

    const targetMap: Record<ProviderDecisionDto['action'], ProviderStatus> = {
      approve: 'APPROVED',
      'request-changes': 'CHANGES_REQUESTED',
      reject: 'REJECTED',
      suspend: 'SUSPENDED',
      reinstate: 'APPROVED',
    };
    const nextStatus = targetMap[dto.action];

    if (
      (dto.action === 'request-changes' || dto.action === 'reject' || dto.action === 'suspend') &&
      !dto.reason?.trim()
    ) {
      throw unprocessable('A reason is required for this decision.');
    }
    if (dto.action === 'reinstate' && existing.status !== 'SUSPENDED') {
      throw conflict('Only suspended providers can be reinstated.');
    }
    if (dto.action === 'suspend' && existing.status !== 'APPROVED') {
      throw conflict('Only approved providers can be suspended.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.provider.update({
        where: { id: providerId },
        data: {
          status: nextStatus,
          reviewNote: dto.reason?.trim() || null,
          ...(nextStatus === 'APPROVED' && !existing.verifiedAt ? { verifiedAt: new Date() } : {}),
          ...(dto.commissionOverrideBps !== undefined
            ? { commissionOverrideBps: dto.commissionOverrideBps }
            : {}),
        },
      });

      if (dto.action === 'approve') {
        await tx.providerServiceType.updateMany({
          where: { providerId, status: { in: ['APPLIED', 'CHANGES_REQUESTED'] } },
          data: { status: 'APPROVED' },
        });
      }

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PROVIDER_DECISION,
          entityType: 'Provider',
          entityId: providerId,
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

    return this.getAdminProvider(providerId);
  }

  async upsertServiceType(
    actor: Actor,
    providerId: string,
    dto: UpsertProviderServiceTypeDto,
    requestId?: string,
  ): Promise<AdminProviderDetailDto> {
    if (!UUID_RE.test(providerId)) throw notFound('Provider not found.');
    const existing = await this.prisma.provider.findUnique({ where: { id: providerId } });
    if (!existing) throw notFound('Provider not found.');

    await this.prisma.$transaction(async (tx) => {
      await tx.providerServiceType.upsert({
        where: { providerId_listingType: { providerId, listingType: dto.listingType } },
        update: { status: dto.status },
        create: { providerId, listingType: dto.listingType, status: dto.status },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PROVIDER_SERVICE_TYPE_UPDATED,
          entityType: 'Provider',
          entityId: providerId,
          details: { listingType: dto.listingType, status: dto.status },
          requestId,
        },
        tx,
      );
    });

    return this.getAdminProvider(providerId);
  }

  async upsertMember(
    actor: Actor,
    providerId: string,
    dto: UpsertProviderMemberDto,
    requestId?: string,
  ): Promise<AdminProviderDetailDto> {
    if (!UUID_RE.test(providerId)) throw notFound('Provider not found.');
    const [provider, user] = await Promise.all([
      this.prisma.provider.findUnique({ where: { id: providerId } }),
      this.prisma.user.findUnique({ where: { id: dto.userId } }),
    ]);
    if (!provider) throw notFound('Provider not found.');
    if (!user) throw notFound('User not found.');

    await this.prisma.$transaction(async (tx) => {
      await tx.providerMember.upsert({
        where: { providerId_userId: { providerId, userId: dto.userId } },
        update: { role: dto.role },
        create: { providerId, userId: dto.userId, role: dto.role },
      });
      if (user.role === 'TOURIST') {
        await tx.user.update({ where: { id: dto.userId }, data: { role: 'PROVIDER' } });
      }
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PROVIDER_MEMBER_ADDED,
          entityType: 'Provider',
          entityId: providerId,
          details: { userId: dto.userId, role: dto.role },
          requestId,
        },
        tx,
      );
    });

    return this.getAdminProvider(providerId);
  }

  async removeMember(
    actor: Actor,
    providerId: string,
    userId: string,
    requestId?: string,
  ): Promise<AdminProviderDetailDto> {
    if (!UUID_RE.test(providerId) || !UUID_RE.test(userId)) {
      throw notFound('Provider member not found.');
    }
    const member = await this.prisma.providerMember.findUnique({
      where: { providerId_userId: { providerId, userId } },
    });
    if (!member) throw notFound('Provider member not found.');

    await this.prisma.$transaction(async (tx) => {
      await tx.providerMember.delete({ where: { id: member.id } });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PROVIDER_MEMBER_REMOVED,
          entityType: 'Provider',
          entityId: providerId,
          details: { userId, removedRole: member.role },
          requestId,
        },
        tx,
      );
    });

    return this.getAdminProvider(providerId);
  }
}
