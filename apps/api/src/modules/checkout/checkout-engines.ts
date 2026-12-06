import type { CheckoutKind, CheckoutQuoteLineDto, CheckoutStatus } from '@coastline/api-contracts';
import type { Payment, Prisma } from '@coastline/db';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { AuditActions } from '../audit/audit.actions';
import type { PaymentTarget } from '../payments/payments.service';

type Tx = Prisma.TransactionClient;
type Db = Tx | PrismaService;

/** One booking as checkout sees it, whatever engine it belongs to. */
export interface HeldBooking {
  id: string;
  ref: string;
  kind: CheckoutKind;
  status: CheckoutStatus;
  holdExpiresAt: Date | null;
  /** What checkout charges: the full total, or a table deposit. */
  amountMinor: number;
  currency: string;
  title: string;
  lines: CheckoutQuoteLineDto[];
  payments: Payment[];
  purpose?: import('@coastline/api-contracts').PaymentPurpose;
  target: PaymentTarget;
  /** Audit entity type of the booking. */
  entityType: string;
}

/**
 * What checkout needs from an engine. Every state change is a conditional
 * update on the held status, so it happens once even when callers race.
 */
export interface CheckoutEngine {
  /** Audit entity type of an expired hold. */
  readonly entityType: string;
  readonly paidAction: string;
  readonly expiredAction: string;
  owns(ref: string): boolean;
  find(db: Db, touristId: string, ref: string): Promise<HeldBooking | null>;
  /** Locks the booking row (FOR UPDATE) for the rest of the transaction. */
  lock(tx: Tx, touristId: string, ref: string): Promise<HeldBooking | null>;
  /** PENDING_PAYMENT -> paid state; false when the booking had already moved. */
  confirm(tx: Tx, held: HeldBooking, now: Date): Promise<boolean>;
  dueHolds(db: Db, now: Date, batch: number): Promise<Array<{ id: string; ref: string }>>;
  /** PENDING_PAYMENT -> EXPIRED, releasing inventory and open charges once. */
  expire(tx: Tx, id: string, now: Date): Promise<boolean>;
}

function taka(minor: number): string {
  return `Tk ${(minor / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

const byCreated = { orderBy: { createdAt: 'asc' } } as const;

/* Sunbed and stay orders ---------------------------------------------------- */

const ORDER_PARTS = {
  items: { orderBy: { startAt: 'asc' } },
  hotelBookings: true,
  payments: byCreated,
} satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof ORDER_PARTS }>;

export class OrderCheckoutEngine implements CheckoutEngine {
  readonly entityType = 'order';
  readonly paidAction = AuditActions.ORDER_PAID;
  readonly expiredAction = AuditActions.ORDER_EXPIRED;

  owns(ref: string): boolean {
    return ref.startsWith('BK-') || ref.startsWith('HTL-');
  }

  async find(db: Db, touristId: string, ref: string): Promise<HeldBooking | null> {
    const row = await db.order.findFirst({
      where: { publicRef: ref, touristId },
      include: ORDER_PARTS,
    });
    return row ? this.view(row) : null;
  }

  async lock(tx: Tx, touristId: string, ref: string): Promise<HeldBooking | null> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM orders WHERE public_ref = ${ref} AND tourist_id = ${touristId}::uuid FOR UPDATE`;
    return rows.length > 0 ? this.find(tx, touristId, ref) : null;
  }

  async confirm(tx: Tx, held: HeldBooking): Promise<boolean> {
    const moved = await tx.order.updateMany({
      where: { id: held.id, status: 'PENDING_PAYMENT' },
      data: { status: 'CONFIRMED', holdExpiresAt: null },
    });
    return moved.count === 1;
  }

  dueHolds(db: Db, now: Date, batch: number) {
    return db.order
      .findMany({
        where: { status: 'PENDING_PAYMENT', holdExpiresAt: { lte: now } },
        orderBy: { holdExpiresAt: 'asc' },
        take: batch,
        select: { id: true, publicRef: true },
      })
      .then((rows) => rows.map((row) => ({ id: row.id, ref: row.publicRef })));
  }

  async expire(tx: Tx, id: string, now: Date): Promise<boolean> {
    const moved = await tx.order.updateMany({
      where: { id, status: 'PENDING_PAYMENT', holdExpiresAt: { lte: now } },
      data: { status: 'EXPIRED' },
    });
    if (moved.count !== 1) return false;
    await tx.orderItem.updateMany({ where: { orderId: id }, data: { status: 'CANCELLED' } });
    await tx.bookingSlot.updateMany({
      where: { orderItem: { orderId: id } },
      data: { isActive: false },
    });
    await tx.hotelBooking.updateMany({ where: { orderId: id }, data: { status: 'CANCELLED' } });
    await tx.hotelRoomNight.updateMany({
      where: { hotelBooking: { orderId: id } },
      data: { isActive: false },
    });
    await tx.payment.updateMany({
      where: { orderId: id, type: 'CHARGE', status: 'PENDING' },
      data: { status: 'FAILED' },
    });
    return true;
  }

  private view(order: OrderRow): HeldBooking {
    const stay = order.hotelBookings.length > 0;
    const lines: CheckoutQuoteLineDto[] = stay
      ? order.hotelBookings.map((booking) => ({
          label: `${booking.hotelName} — ${booking.roomTypeName}`,
          detail: `${plural(booking.nights, 'night')} × ${taka(booking.nightlyPriceMinor)}`,
          amountMinor: booking.totalMinor,
        }))
      : order.items.map((item) => ({
          label: `Sunbed ${item.sunbedCode}`,
          detail: `${item.beachPointName} · ${taka(item.unitPriceMinor)} × ${plural(
            Math.round((item.endAt.getTime() - item.startAt.getTime()) / 3_600_000),
            'hour',
          )}`,
          amountMinor: item.totalMinor,
        }));
    return {
      id: order.id,
      ref: order.publicRef,
      kind: stay ? 'stay' : 'sunbed',
      status: order.status,
      holdExpiresAt: order.holdExpiresAt,
      amountMinor: order.totalMinor,
      currency: order.currency.trim(),
      title: stay
        ? (order.hotelBookings[0]?.hotelName ?? 'Stay')
        : `${plural(order.items.length, 'sunbed')} at ${order.items[0]?.beachPointName ?? 'the beach'}`,
      lines,
      payments: order.payments,
      target: { orderId: order.id },
      entityType: stay ? 'hotel_order' : 'order',
    };
  }
}

/* Table reservations (the deposit is what is charged) --------------------- */

type ReservationRow = Prisma.TableReservationGetPayload<{
  include: { payments: typeof byCreated };
}>;

export class ReservationCheckoutEngine implements CheckoutEngine {
  readonly entityType = 'table_reservation';
  readonly paidAction = AuditActions.RESERVATION_PAID;
  readonly expiredAction = AuditActions.RESERVATION_EXPIRED;

  owns(ref: string): boolean {
    return ref.startsWith('RS-');
  }

  async find(db: Db, touristId: string, ref: string): Promise<HeldBooking | null> {
    const row = await db.tableReservation.findFirst({
      where: { publicRef: ref, touristId },
      include: { payments: byCreated },
    });
    return row ? this.view(row) : null;
  }

  async lock(tx: Tx, touristId: string, ref: string): Promise<HeldBooking | null> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM table_reservations
      WHERE public_ref = ${ref} AND tourist_id = ${touristId}::uuid FOR UPDATE`;
    return rows.length > 0 ? this.find(tx, touristId, ref) : null;
  }

  async confirm(tx: Tx, held: HeldBooking): Promise<boolean> {
    const moved = await tx.tableReservation.updateMany({
      where: { id: held.id, status: 'PENDING_PAYMENT' },
      data: { status: 'CONFIRMED', holdExpiresAt: null },
    });
    return moved.count === 1;
  }

  dueHolds(db: Db, now: Date, batch: number) {
    return db.tableReservation
      .findMany({
        where: { status: 'PENDING_PAYMENT', holdExpiresAt: { lte: now } },
        orderBy: { holdExpiresAt: 'asc' },
        take: batch,
        select: { id: true, publicRef: true },
      })
      .then((rows) => rows.map((row) => ({ id: row.id, ref: row.publicRef })));
  }

  async expire(tx: Tx, id: string, now: Date): Promise<boolean> {
    const moved = await tx.tableReservation.updateMany({
      where: { id, status: 'PENDING_PAYMENT', holdExpiresAt: { lte: now } },
      data: { status: 'EXPIRED' },
    });
    if (moved.count !== 1) return false;
    await tx.tableSlot.updateMany({ where: { reservationId: id }, data: { isActive: false } });
    await tx.payment.updateMany({
      where: { reservationId: id, type: 'CHARGE', status: 'PENDING' },
      data: { status: 'FAILED' },
    });
    return true;
  }

  private view(row: ReservationRow): HeldBooking {
    const hours = Math.round((row.endAt.getTime() - row.startAt.getTime()) / 3_600_000);
    return {
      id: row.id,
      ref: row.publicRef,
      kind: 'table',
      status: row.status === 'CHECKED_IN' ? 'CONFIRMED' : row.status,
      holdExpiresAt: row.holdExpiresAt,
      amountMinor: row.depositMinor,
      currency: row.currency.trim(),
      title: row.venueName,
      lines: [
        {
          label: `Table ${row.tableCode} · ${plural(row.partySize, 'guest')}`,
          detail: `${plural(hours, 'hour')} · ${row.depositMinor > 0 ? 'deposit' : 'no deposit'}`,
          amountMinor: row.depositMinor,
        },
      ],
      payments: row.payments,
      target: { reservationId: row.id },
      entityType: 'table_reservation',
    };
  }
}

/* Food orders to a sunbed --------------------------------------------------- */

type FoodRow = Prisma.FoodOrderGetPayload<{
  include: { items: typeof byCreated; payments: typeof byCreated };
}>;

export class FoodOrderCheckoutEngine implements CheckoutEngine {
  readonly entityType = 'food_order';
  readonly paidAction = AuditActions.FOOD_ORDER_PAID;
  readonly expiredAction = AuditActions.FOOD_ORDER_EXPIRED;

  owns(ref: string): boolean {
    return ref.startsWith('FO-');
  }

  async find(db: Db, touristId: string, ref: string): Promise<HeldBooking | null> {
    const row = await db.foodOrder.findFirst({
      where: { publicRef: ref, touristId },
      include: { items: byCreated, payments: byCreated },
    });
    return row ? this.view(row) : null;
  }

  async lock(tx: Tx, touristId: string, ref: string): Promise<HeldBooking | null> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM food_orders
      WHERE public_ref = ${ref} AND tourist_id = ${touristId}::uuid FOR UPDATE`;
    return rows.length > 0 ? this.find(tx, touristId, ref) : null;
  }

  /** The kitchen sees the order from payment, so it is placed now. */
  async confirm(tx: Tx, held: HeldBooking, now: Date): Promise<boolean> {
    const moved = await tx.foodOrder.updateMany({
      where: { id: held.id, status: 'PENDING_PAYMENT' },
      data: { status: 'PLACED', placedAt: now, holdExpiresAt: null },
    });
    return moved.count === 1;
  }

  dueHolds(db: Db, now: Date, batch: number) {
    return db.foodOrder
      .findMany({
        where: { status: 'PENDING_PAYMENT', holdExpiresAt: { lte: now } },
        orderBy: { holdExpiresAt: 'asc' },
        take: batch,
        select: { id: true, publicRef: true },
      })
      .then((rows) => rows.map((row) => ({ id: row.id, ref: row.publicRef })));
  }

  async expire(tx: Tx, id: string, now: Date): Promise<boolean> {
    const moved = await tx.foodOrder.updateMany({
      where: { id, status: 'PENDING_PAYMENT', holdExpiresAt: { lte: now } },
      data: { status: 'EXPIRED' },
    });
    if (moved.count !== 1) return false;
    await tx.payment.updateMany({
      where: { foodOrderId: id, type: 'CHARGE', status: 'PENDING' },
      data: { status: 'FAILED' },
    });
    return true;
  }

  private view(row: FoodRow): HeldBooking {
    const paid: CheckoutStatus =
      row.status === 'PENDING_PAYMENT' || row.status === 'CANCELLED' || row.status === 'EXPIRED'
        ? row.status
        : 'CONFIRMED';
    return {
      id: row.id,
      ref: row.publicRef,
      kind: 'food',
      status: paid,
      holdExpiresAt: row.holdExpiresAt,
      amountMinor: row.totalMinor,
      currency: row.currency.trim(),
      title: `${row.venueName} to sunbed ${row.sunbedCode}`,
      lines: row.items.map((item) => ({
        label: item.itemName,
        detail: `${taka(item.unitPriceMinor)} × ${item.quantity}`,
        amountMinor: item.totalMinor,
      })),
      payments: row.payments,
      target: { foodOrderId: row.id },
      entityType: 'food_order',
    };
  }
}

/* Generic offerings (activities, boats, tours, rides, tickets) ------------- */

const OFFERING_PARTS = {
  listing: { select: { title: true } },
  lines: { include: { slot: true } },
  payments: byCreated,
} satisfies Prisma.OfferingBookingInclude;

type OfferingBookingRow = Prisma.OfferingBookingGetPayload<{ include: typeof OFFERING_PARTS }>;

export class OfferingCheckoutEngine implements CheckoutEngine {
  readonly entityType = 'offering_booking';
  readonly paidAction = AuditActions.OFFERING_BOOKING_PAID;
  readonly expiredAction = AuditActions.OFFERING_BOOKING_EXPIRED;

  owns(ref: string): boolean {
    return ref.startsWith('ACT-');
  }

  async find(db: Db, touristId: string, ref: string): Promise<HeldBooking | null> {
    const row = await db.offeringBooking.findFirst({
      where: { publicRef: ref, touristId },
      include: OFFERING_PARTS,
    });
    return row ? this.view(row) : null;
  }

  async lock(tx: Tx, touristId: string, ref: string): Promise<HeldBooking | null> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM bookings
      WHERE public_ref = ${ref} AND tourist_id = ${touristId}::uuid FOR UPDATE`;
    return rows.length > 0 ? this.find(tx, touristId, ref) : null;
  }

  async confirm(tx: Tx, held: HeldBooking): Promise<boolean> {
    const moved = await tx.offeringBooking.updateMany({
      where: { id: held.id, status: 'PENDING_PAYMENT' },
      data: { status: 'CONFIRMED', holdExpiresAt: null },
    });
    return moved.count === 1;
  }

  dueHolds(db: Db, now: Date, batch: number) {
    return db.offeringBooking
      .findMany({
        where: { status: 'PENDING_PAYMENT', holdExpiresAt: { lte: now } },
        orderBy: { holdExpiresAt: 'asc' },
        take: batch,
        select: { id: true, publicRef: true },
      })
      .then((rows) => rows.map((row) => ({ id: row.id, ref: row.publicRef })));
  }

  async expire(tx: Tx, id: string, now: Date): Promise<boolean> {
    const moved = await tx.offeringBooking.updateMany({
      where: { id, status: 'PENDING_PAYMENT', holdExpiresAt: { lte: now } },
      data: { status: 'EXPIRED' },
    });
    if (moved.count !== 1) return false;
    const lines = await tx.offeringBookingLine.findMany({
      where: { bookingId: id },
      select: { slotId: true, quantity: true },
    });
    for (const line of lines) {
      if (line.slotId) {
        await tx.offeringSlot.update({
          where: { id: line.slotId },
          data: { booked: { decrement: line.quantity } },
        });
      }
    }
    await tx.payment.updateMany({
      where: { bookingId: id, type: 'CHARGE', status: 'PENDING' },
      data: { status: 'FAILED' },
    });
    return true;
  }

  private view(row: OfferingBookingRow): HeldBooking {
    const status: CheckoutStatus =
      row.status === 'CHECKED_IN' || row.status === 'COMPLETED' || row.status === 'NO_SHOW'
        ? 'CONFIRMED'
        : row.status;
    return {
      id: row.id,
      ref: row.publicRef,
      kind: 'activity',
      status,
      holdExpiresAt: row.holdExpiresAt,
      amountMinor: row.totalMinor,
      currency: row.currency.trim(),
      title: row.listing.title,
      lines: row.lines.map((line) => ({
        label: line.nameSnapshot,
        detail: `${taka(line.unitPriceMinor)} × ${line.quantity}`,
        amountMinor: line.lineTotalMinor,
      })),
      payments: row.payments,
      target: { bookingId: row.id },
      entityType: 'offering_booking',
    };
  }
}

/* Photographer and custom ride jobs. Balances retain the delivered job on expiry. */
export class PhotoJobCheckoutEngine implements CheckoutEngine {
  readonly entityType = 'photo_job';
  readonly paidAction = AuditActions.PHOTO_JOB_PAID;
  readonly expiredAction = AuditActions.PHOTO_JOB_CHECKOUT_EXPIRED;
  owns(ref: string) {
    return ref.startsWith('PJOB-');
  }
  async find(db: Db, touristId: string, ref: string): Promise<HeldBooking | null> {
    const row = await db.photoJob.findFirst({
      where: { publicRef: ref, touristId },
      include: { payments: byCreated, provider: true },
    });
    if (!row) return null;
    const purpose =
      row.checkoutPurpose ?? (row.status === 'PENDING_PAYMENT' ? 'DEPOSIT' : 'BALANCE');
    const amount =
      purpose === 'DEPOSIT'
        ? row.depositMinor
        : Math.max(0, (row.finalTotalMinor ?? row.estimatedTotalMinor) - row.depositMinor);
    return {
      id: row.id,
      ref,
      kind: 'photo',
      status:
        row.status === 'CANCELLED' || row.status === 'DISPUTED'
          ? 'CANCELLED'
          : row.holdExpiresAt
            ? 'PENDING_PAYMENT'
            : row.status === 'PENDING_PAYMENT' ||
                (purpose === 'BALANCE' && row.status === 'DELIVERED')
              ? 'EXPIRED'
              : 'CONFIRMED',
      holdExpiresAt: row.holdExpiresAt,
      amountMinor: amount,
      currency: row.currency.trim(),
      title: `Photography with ${row.provider.name}`,
      lines: [
        {
          label: purpose === 'DEPOSIT' ? 'Photography deposit' : 'Photography balance',
          detail: '',
          amountMinor: amount,
        },
      ],
      payments: row.payments,
      purpose,
      target: { photoJobId: row.id },
      entityType: this.entityType,
    };
  }
  async lock(tx: Tx, touristId: string, ref: string) {
    await tx.$queryRaw`SELECT id FROM photo_jobs WHERE public_ref = ${ref} AND tourist_id = ${touristId}::uuid FOR UPDATE`;
    return this.find(tx, touristId, ref);
  }
  async confirm(tx: Tx, held: HeldBooking, now: Date) {
    const row = await tx.photoJob.findUniqueOrThrow({
      where: { id: held.id },
      include: { photographer: true },
    });
    const moved = await tx.photoJob.updateMany({
      where: { id: held.id, holdExpiresAt: { gt: now } },
      data: {
        holdExpiresAt: null,
        status:
          held.purpose === 'DEPOSIT'
            ? row.photographer.bookingMode === 'REQUEST_ONLY' && !row.bidId
              ? 'AWAITING_APPROVAL'
              : 'SCHEDULED'
            : 'SETTLED',
        ...(held.purpose === 'BALANCE' ? { settledAt: now } : {}),
      },
    });
    return moved.count === 1;
  }
  async dueHolds(db: Db, now: Date, batch: number) {
    return (
      await db.photoJob.findMany({
        where: { holdExpiresAt: { lte: now } },
        take: batch,
        orderBy: { holdExpiresAt: 'asc' },
        select: { id: true, publicRef: true },
      })
    ).map((r) => ({ id: r.id, ref: r.publicRef }));
  }
  async expire(tx: Tx, id: string, now: Date) {
    // Same row lock order as pay/approve: booking first, payment second.
    await tx.$queryRaw`SELECT id FROM photo_jobs WHERE id = ${id}::uuid FOR UPDATE`;
    const row = await tx.photoJob.findUniqueOrThrow({ where: { id } });
    const moved = await tx.photoJob.updateMany({
      where: { id, holdExpiresAt: { lte: now } },
      data: {
        holdExpiresAt: null,
        ...(row.checkoutPurpose === 'DEPOSIT' ? { status: 'CANCELLED' } : {}),
      },
    });
    if (moved.count !== 1) return false;
    await tx.payment.updateMany({
      where: { photoJobId: id, status: 'PENDING', type: 'CHARGE' },
      data: { status: 'FAILED' },
    });
    return true;
  }
}

export class RideJobCheckoutEngine implements CheckoutEngine {
  readonly entityType = 'ride_job';
  readonly paidAction = AuditActions.RIDE_JOB_PAID;
  readonly expiredAction = AuditActions.RIDE_JOB_CHECKOUT_EXPIRED;
  owns(ref: string) {
    return ref.startsWith('RIDE-');
  }
  async find(db: Db, touristId: string, ref: string): Promise<HeldBooking | null> {
    const row = await db.rideJob.findFirst({
      where: { publicRef: ref, touristId },
      include: { payments: byCreated },
    });
    if (!row) return null;
    const purpose =
      row.checkoutPurpose ?? (row.status === 'PENDING_DEPOSIT' ? 'DEPOSIT' : 'BALANCE');
    const amount = purpose === 'DEPOSIT' ? row.depositMinor : (row.balanceMinor ?? 0);
    return {
      id: row.id,
      ref,
      kind: 'ride',
      status:
        row.status === 'CANCELLED' || row.status === 'DISPUTED'
          ? 'CANCELLED'
          : row.holdExpiresAt
            ? 'PENDING_PAYMENT'
            : row.status === 'PENDING_DEPOSIT' ||
                (purpose === 'BALANCE' && row.status === 'COMPLETED')
              ? 'EXPIRED'
              : 'CONFIRMED',
      holdExpiresAt: row.holdExpiresAt,
      amountMinor: amount,
      currency: row.currency.trim(),
      title: row.vehicleLabel,
      lines: [
        {
          label: purpose === 'DEPOSIT' ? 'Ride deposit' : 'Ride balance',
          detail: '',
          amountMinor: amount,
        },
      ],
      payments: row.payments,
      purpose,
      target: { rideJobId: row.id },
      entityType: this.entityType,
    };
  }
  async lock(tx: Tx, touristId: string, ref: string) {
    await tx.$queryRaw`SELECT id FROM ride_jobs WHERE public_ref = ${ref} AND tourist_id = ${touristId}::uuid FOR UPDATE`;
    return this.find(tx, touristId, ref);
  }
  async confirm(tx: Tx, held: HeldBooking, now: Date) {
    const paid = held.payments.find(
      (p) => p.type === 'CHARGE' && p.status === 'PENDING' && p.purpose === held.purpose,
    );
    const moved = await tx.rideJob.updateMany({
      where: { id: held.id, holdExpiresAt: { gt: now } },
      data: {
        holdExpiresAt: null,
        ...(held.purpose === 'DEPOSIT'
          ? { status: 'CONFIRMED', depositPaidMinor: held.amountMinor, depositPaymentId: paid?.id }
          : {
              status: 'SETTLED',
              balancePaidMinor: held.amountMinor,
              balancePaymentId: paid?.id,
              settledAt: now,
            }),
      },
    });
    return moved.count === 1;
  }
  async dueHolds(db: Db, now: Date, batch: number) {
    return (
      await db.rideJob.findMany({
        where: { holdExpiresAt: { lte: now } },
        take: batch,
        orderBy: { holdExpiresAt: 'asc' },
        select: { id: true, publicRef: true },
      })
    ).map((r) => ({ id: r.id, ref: r.publicRef }));
  }
  async expire(tx: Tx, id: string, now: Date) {
    await tx.$queryRaw`SELECT id FROM ride_jobs WHERE id = ${id}::uuid FOR UPDATE`;
    const row = await tx.rideJob.findUniqueOrThrow({ where: { id } });
    const moved = await tx.rideJob.updateMany({
      where: { id, holdExpiresAt: { lte: now } },
      data: {
        holdExpiresAt: null,
        ...(row.checkoutPurpose === 'DEPOSIT' ? { status: 'CANCELLED' } : {}),
      },
    });
    if (moved.count !== 1) return false;
    await tx.payment.updateMany({
      where: { rideJobId: id, status: 'PENDING', type: 'CHARGE' },
      data: { status: 'FAILED' },
    });
    return true;
  }
}
