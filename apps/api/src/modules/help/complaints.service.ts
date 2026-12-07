import { Injectable } from '@nestjs/common';
import {
  COMPLAINT_ACTIVE_STATUSES,
  type ComplaintAction,
  type ComplaintOwnDto,
  type ComplaintOwnSummaryDto,
  type ComplaintPersonDto,
  type ComplaintPublicEventDto,
  type ComplaintStaffDto,
  type ComplaintStaffRowDto,
  type ComplaintStatus,
} from '@coastline/api-contracts';
import type { Complaint, Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
  validation,
} from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../messaging/notifications.service';
import { WorkspaceScopeService, type Scope } from '../workspaces/workspace-scope.service';
import {
  REOPEN_DENIAL_MESSAGE,
  ackHours,
  acknowledgeDue,
  parseDeskHours,
  canAcknowledge,
  canAssign,
  canEscalate,
  canNote,
  canResolve,
  closeCutoff,
  generateComplaintRef,
  isOverdue,
  reopenDeadline,
  reopenDenial,
  staffActions,
  statusAfterAssign,
  statusAfterNote,
  type StaffRole,
} from './complaints.rules';
import type {
  AssignComplaintDto,
  ComplaintNoteDto,
  ComplaintStaffQueryDto,
  CreateComplaintDto,
  EscalateComplaintDto,
  ReopenComplaintDto,
  ResolveComplaintDto,
} from './dto/complaints.dto';

type Tx = Prisma.TransactionClient;
type ComplaintRow = Complaint;

const STAFF_PAGE = 200;
const OWN_PAGE = 100;
/** New complaints per tourist per hour. */
const CREATE_RATE_LIMIT = 5;
const CREATE_RATE_WINDOW_MS = 60 * 60 * 1000;

const PLACE_SELECT = {
  destination: { select: { slug: true, name: true } },
  spot: { select: { slug: true, name: true } },
} as const;

const PERSON_SELECT = { select: { id: true, name: true, role: true } } as const;

const ROW_INCLUDE = {
  ...PLACE_SELECT,
  tourist: { select: { name: true } },
  provider: { select: { name: true } },
  assignedTo: PERSON_SELECT,
} satisfies Prisma.ComplaintInclude;

const STAFF_INCLUDE = {
  ...ROW_INCLUDE,
  media: { orderBy: { sortOrder: 'asc' }, select: { mediaId: true } },
  events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: { actor: PERSON_SELECT } },
} satisfies Prisma.ComplaintInclude;

type RowItem = Prisma.ComplaintGetPayload<{ include: typeof ROW_INCLUDE }>;
type StaffItem = Prisma.ComplaintGetPayload<{ include: typeof STAFF_INCLUDE }>;

interface NoteInput {
  text: string;
  visibleToTourist: boolean;
}

interface LinkedBooking {
  ref: string;
  destinationId: string | null;
  providerId: string | null;
}

function place(row: { slug: string; name: string } | null): { slug: string; name: string } | null {
  return row ? { slug: row.slug, name: row.name } : null;
}

function person(row: { id: string; name: string; role: string } | null): ComplaintPersonDto | null {
  return row ? { id: row.id, name: row.name, role: row.role } : null;
}

/** How a staff action is labelled to the tourist: never a staff member's name. */
function publicActor(actorRole: string | null | undefined, isTourist: boolean): string {
  if (isTourist) return 'You';
  if (actorRole === 'DESK') return 'Coastline desk';
  if (actorRole === 'ADMIN') return 'Coastline operations';
  return 'Coastline';
}

function staffRole(actor: Actor): StaffRole {
  return actor.role === 'ADMIN' ? 'ADMIN' : 'DESK';
}

/**
 * Complaints (WP-22, workflows.md section 8) and the desk queue (WP-23).
 * The API owns every transition. Desk scope comes from `desk_assignments`,
 * never from request input; records outside scope answer 404. Internal notes
 * are filtered out in the database query for the tourist view, so they cannot
 * leak through a serialiser mistake.
 */
@Injectable()
export class ComplaintsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: WorkspaceScopeService,
    private readonly notifications: NotificationsService,
  ) {}

  /* ------------------------------------------------------------------------ */
  /* Serialisers                                                              */
  /* ------------------------------------------------------------------------ */

  private toOwnSummary(row: Prisma.ComplaintGetPayload<{ include: typeof PLACE_SELECT }>) {
    return {
      ref: row.publicRef,
      category: row.category,
      status: row.status,
      destination: place(row.destination)!,
      spot: place(row.spot),
      bookingRef: row.bookingRef,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      acknowledgeDueAt: row.acknowledgeDueAt.toISOString(),
    } satisfies ComplaintOwnSummaryDto;
  }

  private toRow(row: RowItem, now: Date): ComplaintStaffRowDto {
    return {
      ref: row.publicRef,
      category: row.category,
      status: row.status,
      destination: place(row.destination)!,
      spot: place(row.spot),
      bookingRef: row.bookingRef,
      providerName: row.provider?.name ?? null,
      touristName: row.tourist.name,
      summary: row.description.length > 140 ? `${row.description.slice(0, 139)}…` : row.description,
      assignedTo: person(row.assignedTo),
      acknowledgeDueAt: row.acknowledgeDueAt.toISOString(),
      overdue: isOverdue(row.status, row.acknowledgeDueAt, now),
      reopenCount: row.reopenCount,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private async toStaff(row: StaffItem, actor: Actor): Promise<ComplaintStaffDto> {
    const role = staffRole(actor);
    return {
      ...this.toRow(row, new Date()),
      description: row.description,
      acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
      escalatedAt: row.escalatedAt?.toISOString() ?? null,
      resolvedAt: row.resolvedAt?.toISOString() ?? null,
      closedAt: row.closedAt?.toISOString() ?? null,
      media: row.media.map((media) => ({
        id: media.mediaId,
        url: `/api/v1/media/${media.mediaId}`,
      })),
      events: row.events.map((event) => ({
        id: event.id,
        action: event.action,
        note: event.note,
        visibleToTourist: event.visibleToTourist,
        actor: person(event.actor),
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        at: event.createdAt.toISOString(),
      })),
      actions: staffActions(row.status, role),
      assignees: role === 'ADMIN' ? await this.assigneesFor(row.destinationId) : [],
    };
  }

  /* ------------------------------------------------------------------------ */
  /* Helpers                                                                  */
  /* ------------------------------------------------------------------------ */

  private async resolvePlace(
    destinationSlug: string,
    spotSlug: string | undefined,
  ): Promise<{ destinationId: string; spotId: string | null }> {
    const destination = await this.prisma.destination.findFirst({
      where: { slug: destinationSlug, isActive: true },
      select: { id: true },
    });
    if (!destination) throw validation('Unknown destination.');
    if (!spotSlug) return { destinationId: destination.id, spotId: null };
    const spot = await this.prisma.spot.findFirst({
      where: { destinationId: destination.id, slug: spotSlug, isActive: true },
      select: { id: true },
    });
    if (!spot) throw validation('Unknown spot for this destination.');
    return { destinationId: destination.id, spotId: spot.id };
  }

  /**
   * Finds one of the tourist's own bookings by reference in any engine and
   * derives its destination and provider. Another tourist's booking is not
   * found, exactly like a reference that does not exist.
   */
  private async resolveBooking(touristId: string, ref: string): Promise<LinkedBooking | null> {
    const where = { publicRef: { equals: ref, mode: 'insensitive' as const }, touristId };
    const venue = { select: { destinationId: true, providerId: true } } as const;
    const [order, reservation, foodOrder, offering, photoJob, rideJob] = await Promise.all([
      this.prisma.order.findFirst({
        where,
        select: {
          publicRef: true,
          items: {
            take: 1,
            select: {
              sunbed: {
                select: {
                  beachPoint: {
                    select: { providerId: true, spot: { select: { destinationId: true } } },
                  },
                },
              },
            },
          },
          hotelBookings: { take: 1, select: { hotel: venue } },
        },
      }),
      this.prisma.tableReservation.findFirst({ where, select: { publicRef: true, venue } }),
      this.prisma.foodOrder.findFirst({ where, select: { publicRef: true, venue } }),
      this.prisma.offeringBooking.findFirst({
        where,
        select: { publicRef: true, destinationId: true, providerId: true },
      }),
      this.prisma.photoJob.findFirst({
        where,
        select: {
          publicRef: true,
          providerId: true,
          provider: { select: { destinationId: true } },
        },
      }),
      this.prisma.rideJob.findFirst({
        where,
        select: {
          publicRef: true,
          providerId: true,
          provider: { select: { destinationId: true } },
          request: { select: { destinationId: true } },
        },
      }),
    ]);
    if (order) {
      const point = order.items[0]?.sunbed.beachPoint;
      const hotel = order.hotelBookings[0]?.hotel;
      return {
        ref: order.publicRef,
        destinationId: point?.spot.destinationId ?? hotel?.destinationId ?? null,
        providerId: point?.providerId ?? hotel?.providerId ?? null,
      };
    }
    const dining = reservation ?? foodOrder;
    if (dining) {
      return {
        ref: dining.publicRef,
        destinationId: dining.venue.destinationId,
        providerId: dining.venue.providerId,
      };
    }
    if (offering) {
      return {
        ref: offering.publicRef,
        destinationId: offering.destinationId,
        providerId: offering.providerId,
      };
    }
    if (photoJob) {
      return {
        ref: photoJob.publicRef,
        destinationId: photoJob.provider.destinationId,
        providerId: photoJob.providerId,
      };
    }
    if (rideJob) {
      return {
        ref: rideJob.publicRef,
        destinationId: rideJob.request?.destinationId ?? rideJob.provider.destinationId,
        providerId: rideJob.providerId,
      };
    }
    return null;
  }

  private async acknowledgementTarget(from: Date): Promise<Date> {
    const settings = await this.prisma.setting.findMany({
      where: { key: { in: ['complaint_ack_hours', 'desk_open_hour', 'desk_close_hour'] } },
      select: { key: true, value: true },
    });
    const values = new Map(settings.map((s) => [s.key, s.value]));
    return acknowledgeDue(
      from,
      ackHours(values.get('complaint_ack_hours')),
      parseDeskHours(values.get('desk_open_hour'), values.get('desk_close_hour')),
    );
  }

  /** Links uploaded photos; they must be the actor's own unlinked COMPLAINT uploads. */
  private async attachMedia(tx: Tx, actor: Actor, complaintId: string, mediaIds: string[] = []) {
    const ids = [...new Set(mediaIds)];
    if (ids.length === 0) return;
    const rows = await tx.media.findMany({
      where: {
        id: { in: ids },
        ownerUserId: actor.id,
        purpose: 'COMPLAINT',
        complaintMedia: null,
      },
      select: { id: true },
    });
    if (rows.length !== ids.length) {
      throw validation('Photos must be your own complaint uploads, used once.');
    }
    await tx.media.updateMany({ where: { id: { in: ids } }, data: { visibility: 'PRIVATE' } });
    await tx.complaintMedia.createMany({
      data: ids.map((mediaId, sortOrder) => ({ complaintId, mediaId, sortOrder })),
    });
  }

  /**
   * Appends history for one transition. A status change is shown to the
   * tourist; an internal reason goes in a separate internal NOTE event so the
   * status line never carries it. `ASSIGNED` is internal entirely.
   */
  private async appendEvents(
    tx: Tx,
    complaintId: string,
    actorId: string | null,
    action: ComplaintAction,
    from: ComplaintStatus | null,
    to: ComplaintStatus | null,
    note?: NoteInput,
  ): Promise<void> {
    if (action === 'NOTE') {
      if (!note) throw new Error('A NOTE event needs a note.');
      await tx.complaintEvent.create({
        data: {
          complaintId,
          actorId,
          action,
          note: note.text,
          visibleToTourist: note.visibleToTourist,
          fromStatus: from,
          toStatus: to,
        },
      });
      return;
    }
    const internalOnly = action === 'ASSIGNED';
    // An internal event carries its note inline; a public one only a public note.
    const inline = !!note && (internalOnly || note.visibleToTourist);
    await tx.complaintEvent.create({
      data: {
        complaintId,
        actorId,
        action,
        note: inline ? note.text : null,
        visibleToTourist: !internalOnly,
        fromStatus: from,
        toStatus: to,
      },
    });
    if (note && !inline) {
      await tx.complaintEvent.create({
        data: {
          complaintId,
          actorId,
          action: 'NOTE',
          note: note.text,
          visibleToTourist: false,
          fromStatus: to,
          toStatus: to,
        },
      });
    }
  }

  private async recordAudit(
    tx: Tx,
    actorId: string | null,
    action: string,
    complaint: { id: string; publicRef: string },
    details: Record<string, string | number | boolean | null> = {},
  ): Promise<void> {
    await this.audit.record(
      {
        actorUserId: actorId,
        action,
        entityType: 'complaint',
        entityId: complaint.id,
        // A safe summary only: never note text, which may hold personal details.
        details: { ref: complaint.publicRef, ...details },
      },
      tx,
    );
  }

  /** Locks the complaint row; 404 when missing or outside the actor's desk scope. */
  private async lockForStaff(tx: Tx, scope: Scope, ref: string): Promise<ComplaintRow> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM complaints WHERE upper(public_ref) = upper(${ref.trim()}) FOR UPDATE`;
    const id = rows[0]?.id;
    const row = id ? await tx.complaint.findUnique({ where: { id } }) : null;
    if (!row || !this.scope.inScope(scope, row.destinationId)) {
      throw notFound('Complaint not found.');
    }
    return row;
  }

  /** Runs one staff transition inside a transaction and returns the fresh staff view. */
  private async mutate(
    actor: Actor,
    ref: string,
    work: (tx: Tx, row: ComplaintRow) => Promise<void>,
  ): Promise<ComplaintStaffDto> {
    const scope = await this.scope.deskScope(actor);
    const id = await this.prisma.$transaction(async (tx) => {
      const row = await this.lockForStaff(tx, scope, ref);
      await work(tx, row);
      return row.id;
    });
    return this.loadStaff(id, actor);
  }

  private async loadStaff(id: string, actor: Actor): Promise<ComplaintStaffDto> {
    const row = await this.prisma.complaint.findUniqueOrThrow({
      where: { id },
      include: STAFF_INCLUDE,
    });
    return this.toStaff(row, actor);
  }

  /** Admins, plus desk staff assigned to the complaint's destination. */
  private async assigneesFor(destinationId: string): Promise<ComplaintPersonDto[]> {
    const users = await this.prisma.user.findMany({
      where: {
        isActive: true,
        OR: [{ role: 'ADMIN' }, { role: 'DESK', deskAssignments: { some: { destinationId } } }],
      },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, role: true },
      take: 100,
    });
    return users.map((user) => person(user)!);
  }

  /** Counted in the database, so the limit holds across API instances. */
  private async checkCreateRate(userId: string, now: Date): Promise<void> {
    const recent = await this.prisma.complaint.count({
      where: {
        touristId: userId,
        createdAt: { gte: new Date(now.getTime() - CREATE_RATE_WINDOW_MS) },
      },
    });
    if (recent >= CREATE_RATE_LIMIT) {
      throw unprocessable('Too many complaints in a short time. Try again later.', {
        rateLimited: true,
      });
    }
  }

  /* ------------------------------------------------------------------------ */
  /* Tourist                                                                  */
  /* ------------------------------------------------------------------------ */

  async create(actor: Actor, dto: CreateComplaintDto): Promise<ComplaintOwnDto> {
    if (actor.role !== 'TOURIST') throw forbidden('Only visitors can file a complaint.');
    const now = new Date();
    const { destinationId, spotId } = await this.resolvePlace(dto.destination, dto.spot);

    let booking: LinkedBooking | null = null;
    if (dto.bookingRef) {
      booking = await this.resolveBooking(actor.id, dto.bookingRef);
      if (!booking) throw validation('Link one of your own bookings by its reference.');
      if (booking.destinationId && booking.destinationId !== destinationId) {
        throw validation('That booking is at a different destination.');
      }
    }
    await this.checkCreateRate(actor.id, now);
    const acknowledgeDueAt = await this.acknowledgementTarget(now);

    const ref = await this.prisma.$transaction(async (tx) => {
      const complaint = await tx.complaint.create({
        data: {
          publicRef: generateComplaintRef(),
          touristId: actor.id,
          destinationId,
          spotId,
          bookingRef: booking?.ref ?? null,
          providerId: booking?.providerId ?? null,
          category: dto.category,
          description: dto.description,
          status: 'OPEN',
          acknowledgeDueAt,
        },
        select: { id: true, publicRef: true },
      });
      await this.attachMedia(tx, actor, complaint.id, dto.mediaIds);
      await this.appendEvents(tx, complaint.id, actor.id, 'CREATED', null, 'OPEN');
      await this.recordAudit(tx, actor.id, 'complaint.created', complaint, {
        category: dto.category,
        bookingLinked: booking !== null,
        photos: dto.mediaIds?.length ?? 0,
      });
      return complaint.publicRef;
    });
    return this.detail(actor, ref);
  }

  async mine(actor: Actor): Promise<ComplaintOwnSummaryDto[]> {
    const rows = await this.prisma.complaint.findMany({
      where: { touristId: actor.id },
      include: PLACE_SELECT,
      orderBy: { createdAt: 'desc' },
      take: OWN_PAGE,
    });
    return rows.map((row) => this.toOwnSummary(row));
  }

  /** The tourist's own complaint. Anyone else's answers 404, staff included. */
  async detail(actor: Actor, ref: string): Promise<ComplaintOwnDto> {
    const row = await this.prisma.complaint.findFirst({
      where: { publicRef: { equals: ref.trim(), mode: 'insensitive' }, touristId: actor.id },
      include: {
        ...PLACE_SELECT,
        media: { orderBy: { sortOrder: 'asc' }, select: { mediaId: true } },
        // Internal notes never leave the database for the tourist view.
        events: {
          where: { visibleToTourist: true },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            action: true,
            note: true,
            toStatus: true,
            createdAt: true,
            actorId: true,
            actor: { select: { role: true } },
          },
        },
      },
    });
    if (!row) throw notFound('Complaint not found.');
    const now = new Date();
    const events: ComplaintPublicEventDto[] = row.events.map((event) => ({
      action: event.action,
      note: event.note,
      by: publicActor(event.actor?.role, event.actorId === actor.id),
      toStatus: event.toStatus,
      at: event.createdAt.toISOString(),
    }));
    return {
      ...this.toOwnSummary(row),
      description: row.description,
      acknowledgedAt: row.acknowledgedAt?.toISOString() ?? null,
      resolvedAt: row.resolvedAt?.toISOString() ?? null,
      canReopen: reopenDenial(row, now) === null,
      reopenUntil:
        row.status === 'RESOLVED' && row.resolvedAt
          ? reopenDeadline(row.resolvedAt).toISOString()
          : null,
      reopenCount: row.reopenCount,
      media: row.media.map((media) => ({
        id: media.mediaId,
        url: `/api/v1/media/${media.mediaId}`,
      })),
      events,
    };
  }

  /** Once, within 7 days of resolution (workflows.md section 8). */
  async reopen(actor: Actor, ref: string, dto: ReopenComplaintDto): Promise<ComplaintOwnDto> {
    const now = new Date();
    const acknowledgeDueAt = await this.acknowledgementTarget(now);
    const publicRef = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM complaints
        WHERE upper(public_ref) = upper(${ref.trim()}) AND tourist_id = ${actor.id}::uuid
        FOR UPDATE`;
      const id = rows[0]?.id;
      if (!id) throw notFound('Complaint not found.');
      const row = await tx.complaint.findUniqueOrThrow({ where: { id } });
      const denial = reopenDenial(row, now);
      if (denial) throw conflict(REOPEN_DENIAL_MESSAGE[denial], { reason: denial });
      await tx.complaint.update({
        where: { id },
        data: {
          status: 'OPEN',
          reopenCount: { increment: 1 },
          resolvedAt: null,
          acknowledgeDueAt,
        },
      });
      await this.appendEvents(tx, id, actor.id, 'REOPENED', 'RESOLVED', 'OPEN', {
        text: dto.reason,
        visibleToTourist: true,
      });
      await this.recordAudit(tx, actor.id, 'complaint.reopened', row, {
        from: 'RESOLVED',
        to: 'OPEN',
      });
      return row.publicRef;
    });
    return this.detail(actor, publicRef);
  }

  /* ------------------------------------------------------------------------ */
  /* Desk and admin                                                           */
  /* ------------------------------------------------------------------------ */

  async staffList(actor: Actor, query: ComplaintStaffQueryDto): Promise<ComplaintStaffRowDto[]> {
    const scope = await this.scope.deskScope(actor);
    if (scope !== null && scope.length === 0) return [];
    const where: Prisma.ComplaintWhereInput = {
      ...(scope === null ? {} : { destinationId: { in: scope } }),
      ...(query.destination ? { destination: { slug: query.destination } } : {}),
      ...(query.category ? { category: query.category } : {}),
    };
    if (query.status === 'ACTIVE') where.status = { in: [...COMPLAINT_ACTIVE_STATUSES] };
    else if (query.status) where.status = query.status;
    if (query.q) {
      where.OR = [
        { publicRef: { contains: query.q, mode: 'insensitive' } },
        { bookingRef: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    if (query.assigned === 'me') where.assignedToId = actor.id;
    else if (query.assigned === 'unassigned') where.assignedToId = null;

    const rows = await this.prisma.complaint.findMany({
      where,
      include: ROW_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: STAFF_PAGE,
    });
    const now = new Date();
    return rows.map((row) => this.toRow(row, now));
  }

  async staffDetail(actor: Actor, ref: string): Promise<ComplaintStaffDto> {
    const scope = await this.scope.deskScope(actor);
    const row = await this.prisma.complaint.findFirst({
      where: { publicRef: { equals: ref.trim(), mode: 'insensitive' } },
      include: STAFF_INCLUDE,
    });
    if (!row || !this.scope.inScope(scope, row.destinationId)) {
      throw notFound('Complaint not found.');
    }
    return this.toStaff(row, actor);
  }

  async acknowledge(actor: Actor, ref: string): Promise<ComplaintStaffDto> {
    return this.mutate(actor, ref, async (tx, row) => {
      if (!canAcknowledge(row.status)) {
        throw conflict(`A complaint cannot be acknowledged while it is ${row.status}.`);
      }
      await tx.complaint.update({
        where: { id: row.id },
        data: { status: 'ACKNOWLEDGED', acknowledgedAt: new Date() },
      });
      await this.appendEvents(tx, row.id, actor.id, 'ACKNOWLEDGED', row.status, 'ACKNOWLEDGED');
      await this.recordAudit(tx, actor.id, 'complaint.acknowledged', row, {
        from: row.status,
        to: 'ACKNOWLEDGED',
      });
      await this.notifications.notify(
        {
          userId: row.touristId,
          kind: 'COMPLAINT_UPDATED',
          title: `Complaint ${row.publicRef} acknowledged`,
          body: 'Coastline desk has acknowledged your report and is reviewing it.',
          link: `/help/complaints/${encodeURIComponent(row.publicRef)}`,
        },
        tx,
      );
    });
  }

  async note(actor: Actor, ref: string, dto: ComplaintNoteDto): Promise<ComplaintStaffDto> {
    return this.mutate(actor, ref, async (tx, row) => {
      if (!canNote(row.status)) throw conflict('A closed complaint takes no more notes.');
      const to = statusAfterNote(row.status);
      if (to !== row.status) {
        await tx.complaint.update({ where: { id: row.id }, data: { status: to } });
      }
      await this.appendEvents(tx, row.id, actor.id, 'NOTE', row.status, to, {
        text: dto.note,
        visibleToTourist: dto.visibleToTourist,
      });
      await this.recordAudit(tx, actor.id, 'complaint.noted', row, {
        from: row.status,
        to,
        visibleToTourist: dto.visibleToTourist,
      });
      if (dto.visibleToTourist) {
        await this.notifications.notify(
          {
            userId: row.touristId,
            kind: 'COMPLAINT_UPDATED',
            title: `Update on complaint ${row.publicRef}`,
            body: dto.note.length > 140 ? `${dto.note.slice(0, 137)}...` : dto.note,
            link: `/help/complaints/${encodeURIComponent(row.publicRef)}`,
          },
          tx,
        );
      }
    });
  }

  async escalate(actor: Actor, ref: string, dto: EscalateComplaintDto): Promise<ComplaintStaffDto> {
    return this.mutate(actor, ref, async (tx, row) => {
      if (!canEscalate(row.status)) {
        throw conflict(`A complaint cannot be escalated while it is ${row.status}.`);
      }
      await tx.complaint.update({
        where: { id: row.id },
        data: { status: 'ESCALATED', escalatedAt: new Date() },
      });
      await this.appendEvents(tx, row.id, actor.id, 'ESCALATED', row.status, 'ESCALATED', {
        text: dto.reason,
        visibleToTourist: false,
      });
      await this.recordAudit(tx, actor.id, 'complaint.escalated', row, {
        from: row.status,
        to: 'ESCALATED',
      });
    });
  }

  async resolve(actor: Actor, ref: string, dto: ResolveComplaintDto): Promise<ComplaintStaffDto> {
    const role = staffRole(actor);
    return this.mutate(actor, ref, async (tx, row) => {
      if (!canResolve(row.status, role)) {
        throw conflict(
          row.status === 'ESCALATED'
            ? 'This complaint is escalated; Coastline operations resolve it.'
            : `A complaint cannot be resolved while it is ${row.status}.`,
        );
      }
      const now = new Date();
      await tx.complaint.update({
        where: { id: row.id },
        data: {
          status: 'RESOLVED',
          resolvedAt: now,
          acknowledgedAt: row.acknowledgedAt ?? now,
        },
      });
      await this.appendEvents(tx, row.id, actor.id, 'RESOLVED', row.status, 'RESOLVED', {
        text: dto.resolution,
        visibleToTourist: true,
      });
      await this.recordAudit(tx, actor.id, 'complaint.resolved', row, {
        from: row.status,
        to: 'RESOLVED',
      });
      await this.notifications.notify(
        {
          userId: row.touristId,
          kind: 'COMPLAINT_UPDATED',
          title: `Complaint ${row.publicRef} resolved`,
          body: dto.resolution.length > 140 ? `${dto.resolution.slice(0, 137)}...` : dto.resolution,
          link: `/help/complaints/${encodeURIComponent(row.publicRef)}`,
        },
        tx,
      );
    });
  }

  /** Admin only: to an admin, or to desk staff of the complaint's destination. */
  async assign(actor: Actor, ref: string, dto: AssignComplaintDto): Promise<ComplaintStaffDto> {
    if (actor.role !== 'ADMIN') throw forbidden('Only Coastline operations assign complaints.');
    return this.mutate(actor, ref, async (tx, row) => {
      if (!canAssign(row.status)) {
        throw conflict(`A complaint cannot be assigned while it is ${row.status}.`);
      }
      const assignee = await tx.user.findFirst({
        where: {
          id: dto.assigneeId,
          isActive: true,
          OR: [
            { role: 'ADMIN' },
            { role: 'DESK', deskAssignments: { some: { destinationId: row.destinationId } } },
          ],
        },
        select: { id: true, name: true },
      });
      if (!assignee) {
        throw validation('Assign to an admin or to desk staff of this destination.');
      }
      const now = new Date();
      const to = statusAfterAssign(row.status);
      await tx.complaint.update({
        where: { id: row.id },
        data: {
          assignedToId: assignee.id,
          status: to,
          ...(row.status === 'OPEN' ? { acknowledgedAt: now } : {}),
        },
      });
      await this.appendEvents(tx, row.id, actor.id, 'ASSIGNED', row.status, to, {
        text: `Assigned to ${assignee.name}.`,
        visibleToTourist: false,
      });
      if (to !== row.status && row.status === 'OPEN') {
        // The tourist sees that the complaint was picked up, not by whom.
        await this.appendEvents(tx, row.id, actor.id, 'ACKNOWLEDGED', row.status, to);
      }
      await this.recordAudit(tx, actor.id, 'complaint.assigned', row, {
        from: row.status,
        to,
        assigneeId: assignee.id,
        previousAssigneeId: row.assignedToId,
      });
    });
  }

  /**
   * Closes resolved complaints whose reopen window has passed. Idempotent:
   * each close is a conditional update, so overlapping sweeps do nothing twice.
   */
  async closeDue(now: Date = new Date()): Promise<{ closed: number }> {
    const due = await this.prisma.complaint.findMany({
      where: { status: 'RESOLVED', resolvedAt: { lt: closeCutoff(now) } },
      select: { id: true, publicRef: true },
      take: 500,
    });
    let closed = 0;
    for (const row of due) {
      const done = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.complaint.updateMany({
          where: { id: row.id, status: 'RESOLVED' },
          data: { status: 'CLOSED', closedAt: now },
        });
        if (updated.count === 0) return false;
        await this.appendEvents(tx, row.id, null, 'CLOSED', 'RESOLVED', 'CLOSED');
        await this.recordAudit(tx, null, 'complaint.closed', row, {
          from: 'RESOLVED',
          to: 'CLOSED',
        });
        return true;
      });
      if (done) closed += 1;
    }
    return { closed };
  }
}
