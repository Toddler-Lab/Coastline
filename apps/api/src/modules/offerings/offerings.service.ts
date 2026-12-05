import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import type {
  CancellationPolicyDto,
  OfferingBookingDto,
  OfferingSlotDto,
} from '@coastline/api-contracts';
import { conflict, notFound, unprocessable } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { isDateKey } from '../../common/time/dhaka';
import { AuditService } from '../audit/audit.service';
import { TicketService } from '../bookings/ticket.service';
import { PaymentsService } from '../payments/payments.service';
import { PaymentAccountingService } from '../payments/payment-accounting.service';
import type {
  CancelOfferingBookingDto,
  CreateOfferingBookingDto,
  PayOfferingBookingDto,
} from './dto/create-offering-booking.dto';

const HOLD_MINUTES = 10;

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
    const holdExpiresAt = new Date(Date.now() + HOLD_MINUTES * 60_000);

    const booking = await this.prisma.$transaction(async (tx) => {
      if (dto.slotId) {
        const locked = await tx.$queryRaw<
          Array<{ id: string; capacity: number; booked: number; is_blocked: boolean }>
        >`SELECT id, capacity, booked, is_blocked FROM offering_slots WHERE id = ${dto.slotId}::uuid FOR UPDATE`;

        const slot = locked[0];
        if (!slot) throw notFound('Selected slot not found.');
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

      return tx.offeringBooking.create({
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
        },
      });
    });

    return this.serialize(booking);
  }

  async payBooking(
    touristId: string,
    publicRef: string,
    dto: PayOfferingBookingDto,
  ): Promise<OfferingBookingDto> {
    const existing = await this.prisma.offeringBooking.findFirst({
      where: { publicRef, touristId },
    });
    if (!existing) throw notFound('Booking not found.');
    if (existing.status === 'CONFIRMED') {
      return this.findByRef(touristId, publicRef);
    }
    if (existing.status !== 'PENDING_PAYMENT') {
      throw unprocessable(`Cannot pay booking in ${existing.status} status.`);
    }
    if (existing.holdExpiresAt && existing.holdExpiresAt < new Date()) {
      throw conflict('Your 10-minute hold expired. Please pick a slot again.');
    }

    const method = dto.method ?? 'BKASH';
    await this.prisma.$transaction(async (tx) => {
      await this.payments.charge(tx, {
        target: { bookingId: existing.id },
        amountMinor: existing.totalMinor,
        currency: existing.currency,
        method,
        reference: existing.publicRef,
      });

      await tx.offeringBooking.update({
        where: { id: existing.id },
        data: { status: 'CONFIRMED', holdExpiresAt: null },
      });

      await this.audit.record(
        {
          actorUserId: touristId,
          action: 'offering_booking.confirmed',
          entityType: 'OfferingBooking',
          entityId: existing.id,
          details: { publicRef, method, totalMinor: existing.totalMinor },
        },
        tx,
      );
    });

    return this.findByRef(touristId, publicRef);
  }

  async cancelBooking(
    touristId: string,
    publicRef: string,
    dto: CancelOfferingBookingDto,
  ): Promise<OfferingBookingDto> {
    const booking = await this.prisma.offeringBooking.findFirst({
      where: { publicRef, touristId },
      include: { lines: { include: { slot: true } } },
    });
    if (!booking) throw notFound('Booking not found.');
    if (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING_PAYMENT') {
      throw unprocessable(`Cannot cancel booking in ${booking.status} status.`);
    }

    let refundMinor = 0;
    if (booking.status === 'CONFIRMED') {
      const policy = (booking.cancellationPolicy ?? {}) as Partial<CancellationPolicyDto>;
      const freeHours = policy.freeUntilHours ?? 6;
      const latePct = policy.lateRefundPercent ?? 50;
      const startsAt = booking.lines[0]?.slot?.startsAt;
      if (!startsAt || startsAt.getTime() - Date.now() >= freeHours * 3_600_000) {
        refundMinor = booking.totalMinor;
      } else if (startsAt.getTime() > Date.now()) {
        refundMinor = Math.round((booking.totalMinor * latePct) / 100);
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const line of booking.lines) {
        if (line.slotId) {
          await tx.offeringSlot.update({
            where: { id: line.slotId },
            data: { booked: { decrement: line.quantity } },
          });
        }
      }
      await tx.offeringBooking.update({
        where: { id: booking.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelReason: dto.reason ?? 'Cancelled by tourist',
        },
      });
      if (refundMinor > 0) {
        await this.payments.refund(tx, {
          target: { bookingId: booking.id },
          amountMinor: refundMinor,
          currency: booking.currency,
          reference: `${booking.publicRef}-REFUND`,
        });
      }

      await this.audit.record(
        {
          actorUserId: touristId,
          action: 'offering_booking.cancelled',
          entityType: 'OfferingBooking',
          entityId: booking.id,
          details: { publicRef, refundMinor },
        },
        tx,
      );
    });

    return this.findByRef(touristId, publicRef);
  }

  async findMyBookings(touristId: string): Promise<OfferingBookingDto[]> {
    const rows = await this.prisma.offeringBooking.findMany({
      where: { touristId },
      include: {
        listing: { select: { slug: true, title: true, type: true } },
        destination: { select: { slug: true, name: true } },
        spot: { select: { name: true } },
        provider: { select: { name: true } },
        lines: { include: { slot: true } },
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
    holdExpiresAt: Date | null;
    checkedInAt: Date | null;
    cancelledAt: Date | null;
    cancelReason: string | null;
    createdAt: Date;
    listing: { slug: string; title: string; type: OfferingBookingDto['listingType'] };
    destination: { slug: string; name: string };
    spot: { name: string } | null;
    provider: { name: string };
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
      currency: row.currency,
      holdExpiresAt: row.holdExpiresAt?.toISOString() ?? null,
      checkedInAt: row.checkedInAt?.toISOString() ?? null,
      cancelledAt: row.cancelledAt?.toISOString() ?? null,
      cancelReason: row.cancelReason,
      createdAt: row.createdAt.toISOString(),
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
