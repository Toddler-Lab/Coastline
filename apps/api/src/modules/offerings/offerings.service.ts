import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import type {
  CancellationPolicyDto,
  OfferingBookingDto,
  OfferingSlotDto,
} from '@coastline/api-contracts';
import type { Payment } from '@coastline/db';
import { conflict, notFound, unprocessable } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { isDateKey } from '../../common/time/dhaka';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import { serializePayment } from '../bookings/orders.serializer';
import { TicketService } from '../bookings/ticket.service';
import { PaymentAccountingService } from '../payments/payment-accounting.service';
import { PaymentsService } from '../payments/payments.service';
import type {
  CancelOfferingBookingDto,
  CreateOfferingBookingDto,
} from './dto/create-offering-booking.dto';

const HOLD_MINUTES = 10;

export const PLACED_OFFERING_BOOKING_STATUSES = [
  'CONFIRMED',
  'CHECKED_IN',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const;

@Injectable()
export class OfferingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly accounting: PaymentAccountingService,
    private readonly tickets: TicketService,
    private readonly audit: AuditService,
  ) {}

  async getAvailability(
    slugOrId: string,
    dateKey: string,
    offeringId?: string,
  ): Promise<OfferingSlotDto[]> {
    if (!isDateKey(dateKey)) {
      throw unprocessable('date must be YYYY-MM-DD in Asia/Dhaka.');
    }
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    const listing = await this.prisma.listing.findFirst({
      where: {
        status: 'ACTIVE',
        provider: { status: 'APPROVED' },
        OR: [{ slug: slugOrId }, { publicId: slugOrId }, ...(isUuid ? [{ id: slugOrId }] : [])],
      },
      include: { offerings: { where: { isActive: true }, select: { id: true } } },
    });
    if (!listing) throw notFound('Listing not found.');

    const targetOfferingIds = offeringId
      ? listing.offerings.filter((o) => o.id === offeringId).map((o) => o.id)
      : listing.offerings.map((o) => o.id);
    if (targetOfferingIds.length === 0) return [];

    const dayStart = new Date(`${dateKey}T00:00:00+06:00`);
    const dayEnd = new Date(dayStart.getTime() + 86_400_000);

    const slots = await this.prisma.offeringSlot.findMany({
      where: {
        offeringId: { in: targetOfferingIds },
        startsAt: { gte: dayStart, lt: dayEnd },
      },
      orderBy: { startsAt: 'asc' },
    });

    return slots.map((s) => ({
      id: s.id,
      offeringId: s.offeringId,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      capacity: s.capacity,
      booked: s.booked,
      remaining: s.isBlocked ? 0 : Math.max(0, s.capacity - s.booked),
      isBlocked: s.isBlocked,
    }));
  }

  async createBooking(
    touristId: string,
    dto: CreateOfferingBookingDto,
    hold?: { expiresAt: Date },
    requestId?: string,
  ): Promise<OfferingBookingDto> {
    const listing = await this.prisma.listing.findFirst({
      where: {
        id: dto.listingId,
        status: 'ACTIVE',
        provider: { status: 'APPROVED' },
        destination: { isActive: true },
      },
      include: {
        provider: { select: { id: true, name: true } },
        destination: { select: { id: true, slug: true, name: true } },
        spot: { select: { id: true, name: true } },
      },
    });
    if (!listing) throw notFound('Listing not found.');

    const offering = await this.prisma.offering.findFirst({
      where: { id: dto.offeringId, listingId: listing.id, isActive: true },
    });
    if (!offering) throw notFound('Offering not found.');

    if (dto.quantity < offering.minQty || dto.quantity > offering.maxQty) {
      throw unprocessable(`Quantity must be between ${offering.minQty} and ${offering.maxQty}.`);
    }

    const totalMinor = offering.priceMinor * dto.quantity;
    const publicRef = `ACT-${randomBytes(3).toString('hex').toUpperCase()}`;
    const holdExpiresAt = hold?.expiresAt ?? new Date(Date.now() + HOLD_MINUTES * 60_000);

    const booking = await this.prisma.$transaction(async (tx) => {
      if (dto.slotId) {
        const locked = await tx.$queryRaw<
          Array<{
            id: string;
            offering_id: string;
            starts_at: Date;
            capacity: number;
            booked: number;
            is_blocked: boolean;
          }>
        >`SELECT id, offering_id, starts_at, capacity, booked, is_blocked FROM offering_slots WHERE id = ${dto.slotId}::uuid FOR UPDATE`;

        const slot = locked[0];
        if (!slot) throw notFound('Selected slot not found.');
        if (slot.offering_id !== offering.id) {
          throw unprocessable('Selected slot does not belong to this offering.');
        }
        if (slot.starts_at.getTime() <= Date.now()) {
          throw conflict('This slot has already started.');
        }
        if (slot.is_blocked) {
          throw conflict('This time slot has been blocked by the provider.');
        }
        if (slot.booked + dto.quantity > slot.capacity) {
          throw conflict(
            `Only ${Math.max(0, slot.capacity - slot.booked)} spots left in this slot.`,
          );
        }
        await tx.offeringSlot.update({
          where: { id: slot.id },
          data: { booked: { increment: dto.quantity } },
        });
      }

      // Snapshot the rule in force now; later charges and refunds use this rate.
      const commissionBps = await this.accounting.resolveRateBps(
        tx,
        listing.provider.id,
        listing.type,
      );

      const created = await tx.offeringBooking.create({
        data: {
          publicRef,
          touristId,
          listingId: listing.id,
          providerId: listing.provider.id,
          destinationId: listing.destination.id,
          spotId: listing.spot?.id ?? null,
          status: 'PENDING_PAYMENT',
          totalMinor,
          currency: offering.currency,
          commissionBps,
          cancellationPolicy: listing.cancellationPolicy ?? {},
          snapshot: {
            listingTitle: listing.title,
            offeringName: offering.name,
            note: dto.note ?? null,
          },
          holdExpiresAt,
          lines: {
            create: {
              offeringId: offering.id,
              slotId: dto.slotId ?? null,
              quantity: dto.quantity,
              unitPriceMinor: offering.priceMinor,
              lineTotalMinor: totalMinor,
              nameSnapshot: `${listing.title} — ${offering.name}`,
            },
          },
        },
        include: {
          listing: { select: { slug: true, title: true, type: true } },
          destination: { select: { slug: true, name: true } },
          spot: { select: { name: true } },
          provider: { select: { name: true } },
          lines: { include: { slot: true } },
          payments: { orderBy: { createdAt: 'asc' } },
        },
      });

      await this.audit.record(
        {
          actorUserId: touristId,
          action: AuditActions.OFFERING_BOOKING_HELD,
          entityType: 'OfferingBooking',
          entityId: created.id,
          details: { publicRef, totalMinor, quantity: dto.quantity },
          requestId,
        },
        tx,
      );

      return created;
    });

    return this.serialize(booking);
  }

  async cancelBooking(
    touristId: string,
    publicRef: string,
    dto: CancelOfferingBookingDto,
    requestId?: string,
  ): Promise<OfferingBookingDto> {
    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM bookings WHERE public_ref = ${publicRef} AND tourist_id = ${touristId}::uuid FOR UPDATE`;
      if (locked.length === 0) throw notFound('Booking not found.');

      const booking = await tx.offeringBooking.findUnique({
        where: { id: locked[0].id },
        include: { lines: { include: { slot: true } } },
      });
      if (!booking) throw notFound('Booking not found.');
      if (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING_PAYMENT') {
        throw unprocessable(`Cannot cancel booking in ${booking.status} status.`);
      }

      const now = Date.now();
      let refundMinor = 0;
      if (booking.status === 'CONFIRMED') {
        const policy = (booking.cancellationPolicy ?? {}) as Partial<CancellationPolicyDto>;
        const freeHours = policy.freeUntilHours ?? 6;
        const latePct = policy.lateRefundPercent ?? 50;
        const startsAt = booking.lines[0]?.slot?.startsAt;
        if (!startsAt || startsAt.getTime() - now >= freeHours * 3_600_000) {
          refundMinor = booking.totalMinor;
        } else if (startsAt.getTime() > now) {
          refundMinor = Math.round((booking.totalMinor * latePct) / 100);
        }
      }

      const moved = await tx.offeringBooking.updateMany({
        where: { id: booking.id, status: booking.status },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(now),
          cancelReason: dto.reason ?? 'Cancelled by tourist',
          holdExpiresAt: null,
        },
      });
      if (moved.count !== 1) {
        throw conflict('Booking status changed.');
      }

      for (const line of booking.lines) {
        if (line.slotId) {
          await tx.offeringSlot.update({
            where: { id: line.slotId },
            data: { booked: { decrement: line.quantity } },
          });
        }
      }

      if (booking.status === 'PENDING_PAYMENT') {
        await tx.payment.updateMany({
          where: { bookingId: booking.id, type: 'CHARGE', status: 'PENDING' },
          data: { status: 'FAILED' },
        });
      }

      if (refundMinor > 0) {
        await this.payments.refund(tx, {
          target: { bookingId: booking.id },
          amountMinor: refundMinor,
          currency: booking.currency.trim(),
          reference: `${booking.publicRef}-REFUND`,
        });
      }

      await this.audit.record(
        {
          actorUserId: touristId,
          action: AuditActions.OFFERING_BOOKING_CANCELLED,
          entityType: 'OfferingBooking',
          entityId: booking.id,
          details: { publicRef, refundMinor },
          requestId,
        },
        tx,
      );
    });

    return this.findByRef(touristId, publicRef);
  }

  async findMyBookings(touristId: string): Promise<OfferingBookingDto[]> {
    const rows = await this.prisma.offeringBooking.findMany({
      where: {
        touristId,
        status: { in: [...PLACED_OFFERING_BOOKING_STATUSES] },
      },
      include: {
        listing: { select: { slug: true, title: true, type: true } },
        destination: { select: { slug: true, name: true } },
        spot: { select: { name: true } },
        provider: { select: { name: true } },
        lines: { include: { slot: true } },
        payments: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => this.serialize(r));
  }

  async findByRef(touristId: string, publicRef: string): Promise<OfferingBookingDto> {
    const row = await this.prisma.offeringBooking.findFirst({
      where: { publicRef, touristId },
      include: {
        listing: { select: { slug: true, title: true, type: true } },
        destination: { select: { slug: true, name: true } },
        spot: { select: { name: true } },
        provider: { select: { name: true } },
        lines: { include: { slot: true } },
        payments: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!row) throw notFound('Booking not found.');
    return this.serialize(row);
  }

  private serialize(row: {
    id: string;
    publicRef: string;
    status: OfferingBookingDto['status'];
    listingId: string;
    totalMinor: number;
    currency: string;
    cancellationPolicy: unknown;
    holdExpiresAt: Date | null;
    checkedInAt: Date | null;
    cancelledAt: Date | null;
    cancelReason: string | null;
    createdAt: Date;
    listing: { slug: string; title: string; type: OfferingBookingDto['listingType'] };
    destination: { slug: string; name: string };
    spot: { name: string } | null;
    provider: { name: string };
    payments: Payment[];
    lines: Array<{
      id: string;
      offeringId: string;
      slotId: string | null;
      quantity: number;
      unitPriceMinor: number;
      lineTotalMinor: number;
      nameSnapshot: string;
      slot: { startsAt: Date; endsAt: Date } | null;
    }>;
  }): OfferingBookingDto {
    const policy = (row.cancellationPolicy ?? {}) as Partial<CancellationPolicyDto>;
    return {
      id: row.id,
      publicRef: row.publicRef,
      status: row.status,
      listingId: row.listingId,
      listingSlug: row.listing.slug,
      listingTitle: row.listing.title,
      listingType: row.listing.type,
      destinationSlug: row.destination.slug,
      destinationName: row.destination.name,
      spotName: row.spot?.name ?? null,
      providerName: row.provider.name,
      totalMinor: row.totalMinor,
      currency: row.currency.trim(),
      holdExpiresAt: row.holdExpiresAt?.toISOString() ?? null,
      checkedInAt: row.checkedInAt?.toISOString() ?? null,
      cancelledAt: row.cancelledAt?.toISOString() ?? null,
      cancelReason: row.cancelReason,
      createdAt: row.createdAt.toISOString(),
      cancellationPolicy: {
        freeUntilHours: policy.freeUntilHours ?? 6,
        lateRefundPercent: policy.lateRefundPercent ?? 50,
        noShowRefundPercent: policy.noShowRefundPercent ?? 0,
      },
      payments: row.payments.map(serializePayment),
      lines: row.lines.map((l) => ({
        id: l.id,
        offeringId: l.offeringId,
        slotId: l.slotId,
        quantity: l.quantity,
        unitPriceMinor: l.unitPriceMinor,
        lineTotalMinor: l.lineTotalMinor,
        nameSnapshot: l.nameSnapshot,
        startsAt: l.slot?.startsAt.toISOString() ?? null,
        endsAt: l.slot?.endsAt.toISOString() ?? null,
      })),
      ticket: this.tickets.ticketFor(row.publicRef, row.status),
    };
  }
}
