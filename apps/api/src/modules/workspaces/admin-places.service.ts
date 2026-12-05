import { Injectable } from '@nestjs/common';
import type {
  AdminDestinationDetailDto,
  AdminDestinationDto,
  AdminEmergencyContactDto,
  AdminSpotDto,
  PortalAlertDto,
} from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { conflict, notFound, unprocessable } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import { destinationContent, spotContent } from '../places/places.service';
import type {
  CreateDestinationDto,
  CreatePortalAlertDto,
  CreateSpotDto,
  ReorderSpotsDto,
  UpdateDestinationDto,
  UpdateSpotDto,
  UpsertEmergencyContactDto,
} from './dto/portals.dto';
import type { Scope } from './workspace-scope.service';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function serializeOpenHours(
  value: Prisma.JsonValue | null,
): { open: number; close: number } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const obj = value as Record<string, unknown>;
  return typeof obj.open === 'number' && typeof obj.close === 'number'
    ? { open: obj.open, close: obj.close }
    : null;
}

@Injectable()
export class AdminPlacesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listDestinations(now: Date = new Date()): Promise<AdminDestinationDto[]> {
    const destinations = await this.prisma.destination.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { spots: true } },
        listings: { where: { status: 'ACTIVE' }, select: { id: true } },
        alerts: {
          where: { startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
          select: { id: true },
        },
      },
    });
    return destinations.map((d) => ({
      id: d.id,
      slug: d.slug,
      name: d.name,
      nameBn: d.nameBn,
      tagline: d.tagline,
      description: d.description,
      accent: d.accent,
      latitude: d.latitude,
      longitude: d.longitude,
      mapZoom: d.mapZoom,
      content: destinationContent(d.content),
      sortOrder: d.sortOrder,
      isActive: d.isActive,
      spotCount: d._count.spots,
      activeListingCount: d.listings.length,
      activeAlertCount: d.alerts.length,
    }));
  }

  async getDestination(
    idOrSlug: string,
    now: Date = new Date(),
  ): Promise<AdminDestinationDetailDto> {
    const d = await this.prisma.destination.findFirst({
      where: UUID_RE.test(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug },
      include: {
        spots: {
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          include: {
            beachPoint: { select: { code: true } },
            _count: { select: { listings: true } },
          },
        },
        emergencyContacts: { orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }] },
        alerts: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: {
            spot: { select: { slug: true, name: true } },
            createdBy: { select: { name: true } },
          },
        },
        listings: { where: { status: 'ACTIVE' }, select: { id: true } },
      },
    });
    if (!d) throw notFound('Destination not found.');

    const alerts: PortalAlertDto[] = d.alerts.map((a) => this.serializeAlert(a, d, now));
    return {
      id: d.id,
      slug: d.slug,
      name: d.name,
      nameBn: d.nameBn,
      tagline: d.tagline,
      description: d.description,
      accent: d.accent,
      latitude: d.latitude,
      longitude: d.longitude,
      mapZoom: d.mapZoom,
      content: destinationContent(d.content),
      sortOrder: d.sortOrder,
      isActive: d.isActive,
      spotCount: d.spots.length,
      activeListingCount: d.listings.length,
      activeAlertCount: alerts.filter((a) => a.isActiveNow).length,
      spots: d.spots.map((s) => this.serializeSpot(s)),
      emergencyContacts: d.emergencyContacts.map((c) => this.serializeContact(c)),
      alerts,
    };
  }

  async createDestination(
    actor: Actor,
    dto: CreateDestinationDto,
    requestId?: string,
  ): Promise<AdminDestinationDto> {
    const exists = await this.prisma.destination.findUnique({ where: { slug: dto.slug } });
    if (exists) throw conflict(`Destination slug "${dto.slug}" already exists.`);

    const created = await this.prisma.$transaction(async (tx) => {
      const dest = await tx.destination.create({
        data: {
          slug: dto.slug,
          name: dto.name.trim(),
          nameBn: dto.nameBn?.trim() || null,
          tagline: dto.tagline.trim(),
          description: dto.description?.trim() || null,
          accent: dto.accent ?? 'NEUTRAL',
          latitude: dto.latitude,
          longitude: dto.longitude,
          mapZoom: dto.mapZoom ?? 11,
          content: (dto.content ?? {}) as Prisma.InputJsonValue,
          sortOrder: dto.sortOrder ?? 10,
          isActive: dto.isActive ?? true,
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.DESTINATION_CREATED,
          entityType: 'Destination',
          entityId: dest.id,
          details: {
            slug: dest.slug,
            name: dest.name,
            accent: dest.accent,
            isActive: dest.isActive,
          },
          requestId,
        },
        tx,
      );
      return dest;
    });

    return {
      id: created.id,
      slug: created.slug,
      name: created.name,
      nameBn: created.nameBn,
      tagline: created.tagline,
      description: created.description,
      accent: created.accent,
      latitude: created.latitude,
      longitude: created.longitude,
      mapZoom: created.mapZoom,
      content: destinationContent(created.content),
      sortOrder: created.sortOrder,
      isActive: created.isActive,
      spotCount: 0,
      activeListingCount: 0,
      activeAlertCount: 0,
    };
  }

  async updateDestination(
    actor: Actor,
    id: string,
    dto: UpdateDestinationDto,
    requestId?: string,
  ): Promise<AdminDestinationDetailDto> {
    if (!UUID_RE.test(id)) throw notFound('Destination not found.');
    const existing = await this.prisma.destination.findUnique({ where: { id } });
    if (!existing) throw notFound('Destination not found.');

    const mergedContent =
      dto.content !== undefined
        ? { ...destinationContent(existing.content), ...dto.content }
        : undefined;

    await this.prisma.$transaction(async (tx) => {
      await tx.destination.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn?.trim() || null } : {}),
          ...(dto.tagline !== undefined ? { tagline: dto.tagline.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.accent !== undefined ? { accent: dto.accent } : {}),
          ...(dto.latitude !== undefined ? { latitude: dto.latitude } : {}),
          ...(dto.longitude !== undefined ? { longitude: dto.longitude } : {}),
          ...(dto.mapZoom !== undefined ? { mapZoom: dto.mapZoom } : {}),
          ...(mergedContent !== undefined
            ? { content: mergedContent as Prisma.InputJsonValue }
            : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.DESTINATION_UPDATED,
          entityType: 'Destination',
          entityId: id,
          details: {
            slug: existing.slug,
            before: { name: existing.name, isActive: existing.isActive, accent: existing.accent },
            after: {
              name: dto.name ?? existing.name,
              isActive: dto.isActive ?? existing.isActive,
              accent: dto.accent ?? existing.accent,
            },
          },
          requestId,
        },
        tx,
      );
    });

    return this.getDestination(id);
  }

  async createSpot(
    actor: Actor,
    destinationId: string,
    dto: CreateSpotDto,
    requestId?: string,
  ): Promise<AdminSpotDto> {
    if (!UUID_RE.test(destinationId)) throw notFound('Destination not found.');
    const dest = await this.prisma.destination.findUnique({ where: { id: destinationId } });
    if (!dest) throw notFound('Destination not found.');

    if (dto.openHours && dto.openHours.close <= dto.openHours.open) {
      throw unprocessable('Spot closing hour must be after opening hour.');
    }

    const dup = await this.prisma.spot.findUnique({
      where: { destinationId_slug: { destinationId, slug: dto.slug } },
    });
    if (dup) throw conflict(`Spot slug "${dto.slug}" already exists in ${dest.name}.`);

    const created = await this.prisma.$transaction(async (tx) => {
      const spot = await tx.spot.create({
        data: {
          destinationId,
          slug: dto.slug,
          name: dto.name.trim(),
          nameBn: dto.nameBn?.trim() || null,
          kind: dto.kind,
          description: dto.description?.trim() || null,
          latitude: dto.latitude,
          longitude: dto.longitude,
          openHours: dto.openHours
            ? (dto.openHours as unknown as Prisma.InputJsonValue)
            : undefined,
          entryInfo: dto.entryInfo?.trim() || null,
          content: (dto.content ?? { rules: [], tips: [] }) as Prisma.InputJsonValue,
          sortOrder: dto.sortOrder ?? 10,
          isActive: dto.isActive ?? true,
        },
        include: {
          beachPoint: { select: { code: true } },
          _count: { select: { listings: true } },
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.SPOT_CREATED,
          entityType: 'Spot',
          entityId: spot.id,
          details: {
            destinationSlug: dest.slug,
            slug: spot.slug,
            name: spot.name,
            kind: spot.kind,
          },
          requestId,
        },
        tx,
      );
      return spot;
    });

    return this.serializeSpot(created);
  }

  async updateSpot(
    actor: Actor,
    spotId: string,
    dto: UpdateSpotDto,
    requestId?: string,
  ): Promise<AdminSpotDto> {
    if (!UUID_RE.test(spotId)) throw notFound('Spot not found.');
    const existing = await this.prisma.spot.findUnique({ where: { id: spotId } });
    if (!existing) throw notFound('Spot not found.');
    if (dto.openHours && dto.openHours.close <= dto.openHours.open) {
      throw unprocessable('Spot closing hour must be after opening hour.');
    }

    const mergedContent =
      dto.content !== undefined ? { ...spotContent(existing.content), ...dto.content } : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      const spot = await tx.spot.update({
        where: { id: spotId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.nameBn !== undefined ? { nameBn: dto.nameBn?.trim() || null } : {}),
          ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.latitude !== undefined ? { latitude: dto.latitude } : {}),
          ...(dto.longitude !== undefined ? { longitude: dto.longitude } : {}),
          ...(dto.openHours !== undefined
            ? {
                openHours: dto.openHours
                  ? (dto.openHours as unknown as Prisma.InputJsonValue)
                  : undefined,
              }
            : {}),
          ...(dto.entryInfo !== undefined ? { entryInfo: dto.entryInfo?.trim() || null } : {}),
          ...(mergedContent !== undefined
            ? { content: mergedContent as Prisma.InputJsonValue }
            : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: {
          beachPoint: { select: { code: true } },
          _count: { select: { listings: true } },
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.SPOT_UPDATED,
          entityType: 'Spot',
          entityId: spot.id,
          details: {
            slug: existing.slug,
            before: { name: existing.name, isActive: existing.isActive },
            after: { name: spot.name, isActive: spot.isActive },
          },
          requestId,
        },
        tx,
      );
      return spot;
    });

    return this.serializeSpot(updated);
  }

  async reorderSpots(
    actor: Actor,
    destinationId: string,
    dto: ReorderSpotsDto,
    requestId?: string,
  ): Promise<AdminSpotDto[]> {
    if (!UUID_RE.test(destinationId)) throw notFound('Destination not found.');
    const spots = await this.prisma.spot.findMany({
      where: { destinationId },
      select: { id: true },
    });
    const known = new Set(spots.map((s) => s.id));
    for (const spotId of dto.spotIds) {
      if (!known.has(spotId)) {
        throw unprocessable(`Spot ${spotId} does not belong to this destination.`);
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const [index, spotId] of dto.spotIds.entries()) {
        await tx.spot.update({ where: { id: spotId }, data: { sortOrder: index + 1 } });
      }
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.SPOTS_REORDERED,
          entityType: 'Destination',
          entityId: destinationId,
          details: { spotIds: dto.spotIds },
          requestId,
        },
        tx,
      );
    });

    const refreshed = await this.prisma.spot.findMany({
      where: { destinationId },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        beachPoint: { select: { code: true } },
        _count: { select: { listings: true } },
      },
    });
    return refreshed.map((s) => this.serializeSpot(s));
  }

  async createEmergencyContact(
    actor: Actor,
    destinationId: string,
    dto: UpsertEmergencyContactDto,
    requestId?: string,
  ): Promise<AdminEmergencyContactDto> {
    if (!UUID_RE.test(destinationId)) throw notFound('Destination not found.');
    const dest = await this.prisma.destination.findUnique({ where: { id: destinationId } });
    if (!dest) throw notFound('Destination not found.');

    const created = await this.prisma.$transaction(async (tx) => {
      const contact = await tx.emergencyContact.create({
        data: {
          destinationId,
          label: dto.label.trim(),
          labelBn: dto.labelBn?.trim() || null,
          phone: dto.phone.trim(),
          kind: dto.kind,
          sortOrder: dto.sortOrder ?? 10,
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.EMERGENCY_CONTACT_CREATED,
          entityType: 'EmergencyContact',
          entityId: contact.id,
          details: { destinationId, label: contact.label, kind: contact.kind },
          requestId,
        },
        tx,
      );
      return contact;
    });

    return this.serializeContact(created);
  }

  async updateEmergencyContact(
    actor: Actor,
    contactId: string,
    dto: UpsertEmergencyContactDto,
    requestId?: string,
  ): Promise<AdminEmergencyContactDto> {
    if (!UUID_RE.test(contactId)) throw notFound('Emergency contact not found.');
    const existing = await this.prisma.emergencyContact.findUnique({ where: { id: contactId } });
    if (!existing) throw notFound('Emergency contact not found.');

    const updated = await this.prisma.$transaction(async (tx) => {
      const contact = await tx.emergencyContact.update({
        where: { id: contactId },
        data: {
          label: dto.label.trim(),
          labelBn: dto.labelBn?.trim() || null,
          phone: dto.phone.trim(),
          kind: dto.kind,
          sortOrder: dto.sortOrder ?? existing.sortOrder,
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.EMERGENCY_CONTACT_UPDATED,
          entityType: 'EmergencyContact',
          entityId: contact.id,
          details: { label: contact.label, kind: contact.kind },
          requestId,
        },
        tx,
      );
      return contact;
    });

    return this.serializeContact(updated);
  }

  async deleteEmergencyContact(
    actor: Actor,
    contactId: string,
    requestId?: string,
  ): Promise<{ deleted: true }> {
    if (!UUID_RE.test(contactId)) throw notFound('Emergency contact not found.');
    const existing = await this.prisma.emergencyContact.findUnique({ where: { id: contactId } });
    if (!existing) throw notFound('Emergency contact not found.');

    await this.prisma.$transaction(async (tx) => {
      await tx.emergencyContact.delete({ where: { id: contactId } });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.EMERGENCY_CONTACT_DELETED,
          entityType: 'EmergencyContact',
          entityId: contactId,
          details: { destinationId: existing.destinationId, label: existing.label },
          requestId,
        },
        tx,
      );
    });

    return { deleted: true };
  }

  async listAlerts(
    scope: Scope,
    destinationSlug?: string,
    now: Date = new Date(),
  ): Promise<PortalAlertDto[]> {
    const where: Prisma.SpotAlertWhereInput = {};
    if (scope !== null) {
      where.destinationId = { in: scope };
    }
    if (destinationSlug) {
      where.destination = { slug: destinationSlug };
    }

    const alerts = await this.prisma.spotAlert.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
      include: {
        destination: { select: { id: true, slug: true, name: true } },
        spot: { select: { slug: true, name: true } },
        createdBy: { select: { name: true } },
      },
    });

    return alerts.map((a) => this.serializeAlert(a, a.destination, now));
  }

  async createAlert(
    actor: Actor,
    scope: Scope,
    dto: CreatePortalAlertDto,
    requestId?: string,
  ): Promise<PortalAlertDto> {
    if (scope !== null && !scope.includes(dto.destinationId)) {
      throw notFound('Destination not found.');
    }
    const dest = await this.prisma.destination.findUnique({ where: { id: dto.destinationId } });
    if (!dest) throw notFound('Destination not found.');

    if (dto.spotId) {
      const spot = await this.prisma.spot.findFirst({
        where: { id: dto.spotId, destinationId: dto.destinationId },
      });
      if (!spot) throw notFound('Spot not found in this destination.');
    }

    const startsAt = dto.startsAt ? new Date(dto.startsAt) : new Date();
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    if (Number.isNaN(startsAt.getTime())) throw unprocessable('Invalid startsAt timestamp.');
    if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= startsAt)) {
      throw unprocessable('endsAt must be a valid timestamp after startsAt.');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const alert = await tx.spotAlert.create({
        data: {
          destinationId: dto.destinationId,
          spotId: dto.spotId ?? null,
          kind: dto.kind,
          severity: dto.severity,
          title: dto.title.trim(),
          body: dto.body?.trim() || null,
          startsAt,
          endsAt,
          createdById: actor.id,
        },
        include: {
          destination: { select: { id: true, slug: true, name: true } },
          spot: { select: { slug: true, name: true } },
          createdBy: { select: { name: true } },
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.ALERT_CREATED,
          entityType: 'SpotAlert',
          entityId: alert.id,
          details: {
            destinationSlug: dest.slug,
            kind: alert.kind,
            severity: alert.severity,
            title: alert.title,
          },
          requestId,
        },
        tx,
      );
      return alert;
    });

    return this.serializeAlert(created, created.destination, new Date());
  }

  async endAlert(
    actor: Actor,
    scope: Scope,
    alertId: string,
    requestId?: string,
  ): Promise<PortalAlertDto> {
    if (!UUID_RE.test(alertId)) throw notFound('Alert not found.');
    const existing = await this.prisma.spotAlert.findUnique({
      where: { id: alertId },
      include: { destination: { select: { id: true, slug: true, name: true } } },
    });
    if (!existing || (scope !== null && !scope.includes(existing.destinationId))) {
      throw notFound('Alert not found.');
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const alert = await tx.spotAlert.update({
        where: { id: alertId },
        data: { endsAt: now },
        include: {
          destination: { select: { id: true, slug: true, name: true } },
          spot: { select: { slug: true, name: true } },
          createdBy: { select: { name: true } },
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.ALERT_ENDED,
          entityType: 'SpotAlert',
          entityId: alert.id,
          details: { destinationSlug: existing.destination.slug, title: existing.title },
          requestId,
        },
        tx,
      );
      return alert;
    });

    return this.serializeAlert(updated, updated.destination, now);
  }

  private serializeSpot(s: {
    id: string;
    destinationId: string;
    slug: string;
    name: string;
    nameBn: string | null;
    kind: AdminSpotDto['kind'];
    description: string | null;
    latitude: number;
    longitude: number;
    openHours: Prisma.JsonValue | null;
    entryInfo: string | null;
    content: Prisma.JsonValue;
    sortOrder: number;
    isActive: boolean;
    beachPoint: { code: string } | null;
    _count: { listings: number };
  }): AdminSpotDto {
    return {
      id: s.id,
      destinationId: s.destinationId,
      slug: s.slug,
      name: s.name,
      nameBn: s.nameBn,
      kind: s.kind,
      description: s.description,
      latitude: s.latitude,
      longitude: s.longitude,
      openHours: serializeOpenHours(s.openHours),
      entryInfo: s.entryInfo,
      content: spotContent(s.content),
      sortOrder: s.sortOrder,
      isActive: s.isActive,
      beachPointCode: s.beachPoint?.code ?? null,
      listingCount: s._count.listings,
    };
  }

  private serializeContact(c: {
    id: string;
    destinationId: string;
    label: string;
    labelBn: string | null;
    phone: string;
    kind: AdminEmergencyContactDto['kind'];
    sortOrder: number;
  }): AdminEmergencyContactDto {
    return {
      id: c.id,
      destinationId: c.destinationId,
      label: c.label,
      labelBn: c.labelBn,
      phone: c.phone,
      kind: c.kind,
      sortOrder: c.sortOrder,
    };
  }

  private serializeAlert(
    a: {
      id: string;
      destinationId: string;
      spotId: string | null;
      kind: PortalAlertDto['kind'];
      severity: PortalAlertDto['severity'];
      title: string;
      body: string | null;
      startsAt: Date;
      endsAt: Date | null;
      createdAt: Date;
      spot: { slug: string; name: string } | null;
      createdBy: { name: string } | null;
    },
    destination: { id: string; slug: string; name: string },
    now: Date,
  ): PortalAlertDto {
    const isActiveNow = a.startsAt <= now && (a.endsAt === null || a.endsAt > now);
    return {
      id: a.id,
      destinationId: destination.id,
      destinationSlug: destination.slug,
      destinationName: destination.name,
      spotId: a.spotId,
      spotSlug: a.spot?.slug ?? null,
      spotName: a.spot?.name ?? null,
      kind: a.kind,
      severity: a.severity,
      title: a.title,
      body: a.body,
      startsAt: a.startsAt.toISOString(),
      endsAt: a.endsAt?.toISOString() ?? null,
      isActiveNow,
      createdByName: a.createdBy?.name ?? null,
      createdAt: a.createdAt.toISOString(),
    };
  }
}
