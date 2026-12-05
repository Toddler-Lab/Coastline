import { Injectable, Logger } from '@nestjs/common';
import {
  CHECKOUT_HOLD_MINUTES,
  type CheckoutDto,
  type CheckoutKind,
  type CheckoutQuoteLineDto,
  type PaymentMethod,
} from '@coastline/api-contracts';
import type { HotelBooking, Order, OrderItem, Payment, Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { conflict, forbidden, notFound, validation } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import { CreateOrderDto } from '../bookings/dto/create-order.dto';
import { serializePayment } from '../bookings/orders.serializer';
import { OrdersService } from '../bookings/orders.service';
import { CreateHotelOrderDto } from '../hotels/dto/create-hotel-order.dto';
import { HotelsService } from '../hotels/hotels.service';
import { paymentMethodOptions } from '../payments/payment-methods';
import { PaymentsService } from '../payments/payments.service';
import { CheckoutService } from './checkout.service';

type Tx = Prisma.TransactionClient;
type OrderWithParts = Order & {
  items: OrderItem[];
  hotelBookings: HotelBooking[];
  payments: Payment[];
};

const ORDER_PARTS = {
  items: { orderBy: { startAt: 'asc' } },
  hotelBookings: true,
  payments: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.OrderInclude;

function taka(minor: number): string {
  return `Tk ${(minor / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/**
 * Shared checkout (docs/workflows.md 3 and 6): hold, pay on the gateway,
 * confirm exactly once, or expire and release. Sunbed and stay orders are on
 * it today; their create endpoints still accept an immediate payment until the
 * web app no longer uses that path.
 */
@Injectable()
export class CheckoutSessionService {
  private readonly logger = new Logger(CheckoutSessionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly quotes: CheckoutService,
    private readonly orders: OrdersService,
    private readonly hotels: HotelsService,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
  ) {}

  /** Holds the booking for {@link CHECKOUT_HOLD_MINUTES}; nothing is charged. */
  async create(
    actor: Actor,
    kind: CheckoutKind,
    raw: Record<string, unknown>,
    requestId?: string,
  ): Promise<CheckoutDto> {
    if (actor.role !== 'TOURIST') {
      throw forbidden('Switch to a visitor account to book.');
    }
    if ('paymentMethod' in raw) {
      throw validation('Choose the payment method when you pay.', [
        'request.paymentMethod is not allowed',
      ]);
    }
    const hold = { expiresAt: new Date(Date.now() + CHECKOUT_HOLD_MINUTES * 60_000) };
    const order =
      kind === 'sunbed'
        ? await this.orders.createOrder(
            actor,
            await this.quotes.parse(CreateOrderDto, raw),
            requestId,
            hold,
          )
        : await this.hotels.createHotelBooking(
            actor,
            await this.quotes.parse(CreateHotelOrderDto, raw),
            requestId,
            hold,
          );
    return this.get(actor, order.publicRef);
  }

  async get(actor: Actor, ref: string): Promise<CheckoutDto> {
    const order = await this.prisma.order.findFirst({
      where: { publicRef: ref, touristId: actor.id },
      include: ORDER_PARTS,
    });
    if (!order) throw notFound('Checkout not found.');
    return this.toDto(order);
  }

  /**
   * Opens a charge on the gateway for a held booking. Paying again with the
   * same method resumes the open charge; another method replaces it.
   */
  async pay(actor: Actor, ref: string, method: PaymentMethod): Promise<CheckoutDto> {
    await this.prisma.$transaction(async (tx) => {
      const order = await this.lockOwnOrder(tx, actor, ref);
      if (order.status === 'CONFIRMED') return;
      this.assertHeld(order);

      const open = order.payments.find((p) => p.type === 'CHARGE' && p.status === 'PENDING');
      if (open && open.method === method) return;
      if (open) await this.payments.settleCharge(tx, open.id, 'FAILED');

      const attempt = order.payments.filter((p) => p.type === 'CHARGE').length + 1;
      await this.payments.beginCharge(tx, {
        target: { orderId: order.id },
        amountMinor: order.totalMinor,
        currency: order.currency.trim(),
        method,
        reference: `${order.publicRef}-P${attempt}`,
      });
    });
    return this.get(actor, ref);
  }

  /**
   * The sandbox gateway's result, sent from its Approve / Decline screen by
   * the tourist paying. Approval after the hold ended takes no money.
   */
  async sandboxResult(
    actor: Actor,
    externalRef: string,
    outcome: 'approve' | 'decline',
  ): Promise<CheckoutDto> {
    if (this.payments.providerName !== 'SANDBOX') {
      throw notFound('Not found.');
    }
    const payment = await this.prisma.payment.findUnique({
      where: { externalRef },
      include: { order: { select: { publicRef: true, touristId: true } } },
    });
    if (!payment?.order || payment.order.touristId !== actor.id) {
      throw notFound('Payment not found.');
    }
    const ref = payment.order.publicRef;

    const holdLost = await this.prisma.$transaction(async (tx) => {
      const order = await this.lockOwnOrder(tx, actor, ref);
      if (outcome === 'decline') {
        await this.payments.settleCharge(tx, payment.id, 'FAILED');
        return false;
      }
      const held =
        order.status === 'PENDING_PAYMENT' && (order.holdExpiresAt?.getTime() ?? 0) > Date.now();
      if (!held) {
        await this.payments.settleCharge(tx, payment.id, 'FAILED');
        return order.status !== 'CONFIRMED';
      }
      const { payment: settled, changed } = await this.payments.settleCharge(
        tx,
        payment.id,
        'SUCCEEDED',
      );
      if (!changed || settled.status !== 'SUCCEEDED') return false;

      // Confirms exactly once: only a held order moves, under the row lock.
      const confirmed = await tx.order.updateMany({
        where: { id: order.id, status: 'PENDING_PAYMENT' },
        data: { status: 'CONFIRMED', holdExpiresAt: null },
      });
      if (confirmed.count !== 1) {
        throw new Error(`Order ${ref} left PENDING_PAYMENT while locked`);
      }
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.ORDER_PAID,
          entityType: order.hotelBookings.length > 0 ? 'hotel_order' : 'order',
          entityId: order.id,
          details: {
            publicRef: ref,
            paymentId: settled.id,
            externalRef,
            method: settled.method,
            totalMinor: settled.amountMinor,
          },
        },
        tx,
      );
      return false;
    });

    if (holdLost) {
      throw conflict('Your hold ended before the payment was approved. Nothing was charged.');
    }
    return this.get(actor, ref);
  }

  /**
   * Releases holds that ran out, in small batches, each exactly once: the
   * order, its beds or room nights, and any charge still open on the gateway.
   */
  async expireHolds(now: Date = new Date(), batch = 50): Promise<number> {
    const due = await this.prisma.order.findMany({
      where: { status: 'PENDING_PAYMENT', holdExpiresAt: { lte: now } },
      orderBy: { holdExpiresAt: 'asc' },
      take: batch,
      select: { id: true, publicRef: true },
    });
    let expired = 0;
    for (const order of due) {
      const done = await this.prisma.$transaction(async (tx) => {
        const moved = await tx.order.updateMany({
          where: { id: order.id, status: 'PENDING_PAYMENT', holdExpiresAt: { lte: now } },
          data: { status: 'EXPIRED' },
        });
        if (moved.count !== 1) return false;
        await tx.orderItem.updateMany({
          where: { orderId: order.id },
          data: { status: 'CANCELLED' },
        });
        await tx.bookingSlot.updateMany({
          where: { orderItem: { orderId: order.id } },
          data: { isActive: false },
        });
        await tx.hotelBooking.updateMany({
          where: { orderId: order.id },
          data: { status: 'CANCELLED' },
        });
        await tx.hotelRoomNight.updateMany({
          where: { hotelBooking: { orderId: order.id } },
          data: { isActive: false },
        });
        await tx.payment.updateMany({
          where: { orderId: order.id, type: 'CHARGE', status: 'PENDING' },
          data: { status: 'FAILED' },
        });
        await this.audit.record(
          {
            actorUserId: null,
            action: AuditActions.ORDER_EXPIRED,
            entityType: 'order',
            entityId: order.id,
            details: { publicRef: order.publicRef },
          },
          tx,
        );
        return true;
      });
      if (done) expired += 1;
    }
    if (expired > 0) this.logger.log(`Released ${expired} unpaid checkout hold(s)`);
    return expired;
  }

  private async lockOwnOrder(tx: Tx, actor: Actor, ref: string): Promise<OrderWithParts> {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM orders WHERE public_ref = ${ref} AND tourist_id = ${actor.id}::uuid FOR UPDATE`;
    if (locked.length === 0) throw notFound('Checkout not found.');
    return tx.order.findUniqueOrThrow({ where: { id: locked[0]!.id }, include: ORDER_PARTS });
  }

  private assertHeld(order: Order): void {
    if (order.status === 'EXPIRED' || (order.holdExpiresAt?.getTime() ?? 0) <= Date.now()) {
      throw conflict('Your hold ended. Choose your booking again.');
    }
    if (order.status !== 'PENDING_PAYMENT') {
      throw conflict(`This checkout is ${order.status.toLowerCase()}.`);
    }
  }

  private toDto(order: OrderWithParts): CheckoutDto {
    const kind: CheckoutKind = order.hotelBookings.length > 0 ? 'stay' : 'sunbed';
    const lines: CheckoutQuoteLineDto[] =
      kind === 'stay'
        ? order.hotelBookings.map((stay) => ({
            label: `${stay.hotelName} — ${stay.roomTypeName}`,
            detail: `${plural(stay.nights, 'night')} × ${taka(stay.nightlyPriceMinor)}`,
            amountMinor: stay.totalMinor,
          }))
        : order.items.map((item) => ({
            label: `Sunbed ${item.sunbedCode}`,
            detail: `${item.beachPointName} · ${taka(item.unitPriceMinor)} × ${plural(
              Math.round((item.endAt.getTime() - item.startAt.getTime()) / 3_600_000),
              'hour',
            )}`,
            amountMinor: item.totalMinor,
          }));
    const title =
      kind === 'stay'
        ? (order.hotelBookings[0]?.hotelName ?? 'Stay')
        : `${plural(order.items.length, 'sunbed')} at ${order.items[0]?.beachPointName ?? 'the beach'}`;
    const open = order.payments.find((p) => p.type === 'CHARGE' && p.status === 'PENDING');

    return {
      ref: order.publicRef,
      kind,
      status: order.status,
      title,
      lines,
      totalMinor: order.totalMinor,
      currency: order.currency.trim(),
      holdExpiresAt:
        order.status === 'PENDING_PAYMENT' ? (order.holdExpiresAt?.toISOString() ?? null) : null,
      methods: paymentMethodOptions(),
      payments: order.payments.map(serializePayment),
      gateway:
        open && open.method && open.externalRef
          ? {
              provider: open.provider,
              externalRef: open.externalRef,
              method: open.method,
              amountMinor: open.amountMinor,
              currency: open.currency.trim(),
            }
          : null,
    };
  }
}
