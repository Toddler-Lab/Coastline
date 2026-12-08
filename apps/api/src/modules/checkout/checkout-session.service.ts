import { Injectable, Logger } from '@nestjs/common';
import {
  CHECKOUT_HOLD_MINUTES,
  type CheckoutDto,
  type CheckoutKind,
  type PaymentMethod,
} from '@coastline/api-contracts';
import type { Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { conflict, forbidden, notFound, validation } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../messaging/notifications.service';
import { CreateOrderDto } from '../bookings/dto/create-order.dto';
import { serializePayment } from '../bookings/orders.serializer';
import { OrdersService } from '../bookings/orders.service';
import { CreateFoodOrderDto } from '../dining/delivery/dto/create-food-order.dto';
import { FoodOrdersService } from '../dining/delivery/food-orders.service';
import { CreateReservationDto } from '../dining/reservations/dto/create-reservation.dto';
import { ReservationsService } from '../dining/reservations/reservations.service';
import { CreateHotelOrderDto } from '../hotels/dto/create-hotel-order.dto';
import { HotelsService } from '../hotels/hotels.service';
import { CreateOfferingBookingDto } from '../offerings/dto/create-offering-booking.dto';
import { OfferingsService } from '../offerings/offerings.service';
import { paymentMethodOptions } from '../payments/payment-methods';
import { PaymentsService } from '../payments/payments.service';
import {
  type CheckoutEngine,
  FoodOrderCheckoutEngine,
  type HeldBooking,
  OfferingCheckoutEngine,
  PhotoJobCheckoutEngine,
  RideJobCheckoutEngine,
  OrderCheckoutEngine,
  ReservationCheckoutEngine,
} from './checkout-engines';
import { CheckoutService } from './checkout.service';

type Tx = Prisma.TransactionClient;

/**
 * Shared checkout (docs/workflows.md 3 and 6.1.1): hold, pay on the gateway,
 * confirm exactly once, or expire and release. Sunbeds, stays, tables (their
 * deposit), food orders and offering bookings use it; each engine owns its
 * rows and inventory.
 */
@Injectable()
export class CheckoutSessionService {
  private readonly logger = new Logger(CheckoutSessionService.name);
  private readonly engines: CheckoutEngine[] = [
    new OrderCheckoutEngine(),
    new ReservationCheckoutEngine(),
    new FoodOrderCheckoutEngine(),
    new OfferingCheckoutEngine(),
    new PhotoJobCheckoutEngine(),
    new RideJobCheckoutEngine(),
  ];

  constructor(
    private readonly prisma: PrismaService,
    private readonly quotes: CheckoutService,
    private readonly orders: OrdersService,
    private readonly hotels: HotelsService,
    private readonly reservations: ReservationsService,
    private readonly food: FoodOrdersService,
    private readonly offerings: OfferingsService,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Holds the booking for {@link CHECKOUT_HOLD_MINUTES}; nothing is charged. A
   * table with no deposit has nothing to pay and is confirmed at once.
   */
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
    let ref: string;
    switch (kind) {
      case 'photo':
      case 'ride':
        if (
          Object.keys(raw).length !== 1 ||
          typeof raw.ref !== 'string' ||
          !/^(PJOB|RIDE)-[A-Z0-9-]+$/.test(raw.ref) ||
          !this.engineFor(raw.ref).owns(kind === 'photo' ? 'PJOB-' : 'RIDE-')
        )
          throw validation('A matching job reference is required.');
        ref = raw.ref;
        await this.openJobCheckout(actor, kind, ref, hold.expiresAt);
        break;
      case 'sunbed':
        ref = (
          await this.orders.createOrder(
            actor,
            await this.quotes.parse(CreateOrderDto, raw),
            hold,
            requestId,
          )
        ).publicRef;
        break;
      case 'stay':
        ref = (
          await this.hotels.createHotelBooking(
            actor,
            await this.quotes.parse(CreateHotelOrderDto, raw),
            hold,
            requestId,
          )
        ).publicRef;
        break;
      case 'table':
        ref = (
          await this.reservations.create(
            actor,
            await this.quotes.parse(CreateReservationDto, raw),
            hold,
            requestId,
          )
        ).publicRef;
        break;
      case 'food':
        ref = (
          await this.food.createFoodOrder(
            actor,
            await this.quotes.parse(CreateFoodOrderDto, raw),
            hold,
            requestId,
          )
        ).publicRef;
        break;
      case 'activity':
        ref = (
          await this.offerings.createBooking(
            actor.id,
            await this.quotes.parse(CreateOfferingBookingDto, raw),
            hold,
            requestId,
          )
        ).publicRef;
        break;
    }
    const result = await this.get(actor, ref);
    if (result.status === 'CONFIRMED') {
      await this.notifications.notify({
        userId: actor.id,
        kind: 'BOOKING_CONFIRMED',
        title: `Booking confirmed (${ref})`,
        body: 'Your table reservation is confirmed and ready in Trips.',
        link: `/trips/${encodeURIComponent(ref)}`,
      });
    }
    return result;
  }

  async get(actor: Actor, ref: string): Promise<CheckoutDto> {
    const held = await this.engineFor(ref).find(this.prisma, actor.id, ref);
    if (!held) throw notFound('Checkout not found.');
    return this.toDto(held);
  }

  /**
   * Opens a charge on the gateway for a held booking. Paying again with the
   * same method resumes the open charge; another method replaces it.
   */
  async pay(actor: Actor, ref: string, method: PaymentMethod): Promise<CheckoutDto> {
    const engine = this.engineFor(ref);
    await this.prisma.$transaction(async (tx) => {
      const held = await this.lock(tx, engine, actor, ref);
      if (held.status === 'CONFIRMED') return;
      this.assertHeld(held);

      const open = held.payments.find((p) => p.type === 'CHARGE' && p.status === 'PENDING');
      if (open && open.method === method) return;
      if (open) await this.payments.settleCharge(tx, open.id, 'FAILED');

      const attempt = held.payments.filter((p) => p.type === 'CHARGE').length + 1;
      await this.payments.beginCharge(tx, {
        target: held.target,
        purpose: held.purpose,
        amountMinor: held.amountMinor,
        currency: held.currency,
        method,
        reference: `${held.ref}-P${attempt}`,
      });
    });
    const result = await this.get(actor, ref);
    if (result.status === 'CONFIRMED') {
      await this.notifications.notify({
        userId: actor.id,
        kind: 'BOOKING_CONFIRMED',
        title: `Booking confirmed (${ref})`,
        body: 'Your table reservation is confirmed and ready in Trips.',
        link: `/trips/${encodeURIComponent(ref)}`,
      });
    }
    return result;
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
      select: {
        id: true,
        status: true,
        purpose: true,
        photoJob: { select: { publicRef: true, touristId: true } },
        rideJob: { select: { publicRef: true, touristId: true } },
        order: { select: { publicRef: true, touristId: true } },
        reservation: { select: { publicRef: true, touristId: true } },
        foodOrder: { select: { publicRef: true, touristId: true } },
        offeringBooking: { select: { publicRef: true, touristId: true } },
      },
    });
    const parent =
      payment?.order ??
      payment?.reservation ??
      payment?.foodOrder ??
      payment?.offeringBooking ??
      payment?.photoJob ??
      payment?.rideJob;
    if (!payment || !parent || parent.touristId !== actor.id) {
      throw notFound('Payment not found.');
    }
    const ref = parent.publicRef;
    const engine = this.engineFor(ref);

    const holdLost = await this.prisma.$transaction(async (tx) => {
      const held = await this.lock(tx, engine, actor, ref);
      if (payment.status === 'SUCCEEDED') return false;
      if (held.purpose && held.purpose !== payment.purpose) return false;
      if (outcome === 'decline') {
        await this.payments.settleCharge(tx, payment.id, 'FAILED');
        return false;
      }
      const now = new Date();
      const holding =
        held.status === 'PENDING_PAYMENT' && (held.holdExpiresAt?.getTime() ?? 0) > now.getTime();
      if (!holding) {
        await this.payments.settleCharge(tx, payment.id, 'FAILED');
        return held.status !== 'CONFIRMED';
      }
      const { payment: settled, changed } = await this.payments.settleCharge(
        tx,
        payment.id,
        'SUCCEEDED',
      );
      if (!changed || settled.status !== 'SUCCEEDED') return false;

      // Confirms exactly once: only a held booking moves, under the row lock.
      if (!(await engine.confirm(tx, held, now))) {
        throw new Error(`${ref} left PENDING_PAYMENT while locked`);
      }
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: engine.paidAction,
          entityType: held.entityType,
          entityId: held.id,
          details: {
            publicRef: ref,
            paymentId: settled.id,
            purpose: settled.purpose,
            externalRef,
            method: settled.method,
            amountMinor: settled.amountMinor,
          },
        },
        tx,
      );
      await this.notifications.notify(
        {
          userId: actor.id,
          kind: 'BOOKING_CONFIRMED',
          title: `Booking confirmed (${ref})`,
          body: 'Your payment succeeded and your ticket is ready in Trips.',
          link: `/trips/${encodeURIComponent(ref)}`,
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
   * Releases holds that ran out, in small batches per engine, each exactly
   * once: the booking, its inventory and any charge still open on the gateway.
   */
  async expireHolds(now: Date = new Date(), batch = 50): Promise<number> {
    let expired = 0;
    for (const engine of this.engines) {
      for (const due of await engine.dueHolds(this.prisma, now, batch)) {
        const done = await this.prisma.$transaction(async (tx) => {
          if (!(await engine.expire(tx, due.id, now))) return false;
          await this.audit.record(
            {
              actorUserId: null,
              action: engine.expiredAction,
              entityType: engine.entityType,
              entityId: due.id,
              details: { publicRef: due.ref },
            },
            tx,
          );
          return true;
        });
        if (done) expired += 1;
      }
    }
    if (expired > 0) this.logger.log(`Released ${expired} unpaid checkout hold(s)`);
    return expired;
  }

  private async openJobCheckout(
    actor: Actor,
    kind: 'photo' | 'ride',
    ref: string,
    expiresAt: Date,
  ) {
    const engine = this.engineFor(ref);
    await this.prisma.$transaction(async (tx) => {
      const held = await this.lock(tx, engine, actor, ref);
      if (held.status === 'CANCELLED' || (held.status === 'EXPIRED' && held.purpose !== 'BALANCE'))
        throw conflict('This job is no longer available.');
      if (held.holdExpiresAt) {
        this.assertHeld(held);
        return;
      }
      if (kind === 'photo') {
        const job = await tx.photoJob.findUniqueOrThrow({ where: { id: held.id } });
        if (job.status === 'SETTLED') return;
        if (
          job.status !== 'DELIVERED' ||
          job.finalTotalMinor === null ||
          job.selectedCount === null
        )
          throw conflict('Select your delivered photos before paying the balance.');
        if (job.finalTotalMinor <= job.depositMinor) throw conflict('No balance is due.');
        await tx.photoJob.update({
          where: { id: job.id },
          data: { checkoutPurpose: 'BALANCE', holdExpiresAt: expiresAt },
        });
      } else {
        const job = await tx.rideJob.findUniqueOrThrow({ where: { id: held.id } });
        if (job.status === 'SETTLED') return;
        if (job.status !== 'COMPLETED')
          throw conflict('The ride must be completed before settlement.');
        const balance =
          job.finalTotalMinor !== null
            ? job.finalTotalMinor - job.depositPaidMinor - job.balancePaidMinor
            : (job.balanceMinor ?? 0);
        if (balance <= 0) {
          if (balance < 0) {
            await tx.payment.updateMany({
              where: { rideJobId: job.id, type: 'CHARGE', status: 'PENDING' },
              data: { status: 'FAILED' },
            });
            await this.payments.refund(tx, {
              target: { rideJobId: job.id },
              amountMinor: -balance,
              currency: job.currency,
              reference: `${ref}-SETTLE-REFUND`,
            });
          }
          await tx.rideJob.update({
            where: { id: job.id },
            data: {
              status: 'SETTLED',
              settledAt: new Date(),
              autoSettleAt: null,
              checkoutPurpose: null,
              holdExpiresAt: null,
            },
          });
          await this.audit.record(
            {
              actorUserId: actor.id,
              action: 'ride.job.settled',
              entityType: 'ride_job',
              entityId: job.id,
              details: { publicRef: ref, balanceMinor: balance },
            },
            tx,
          );
        } else
          await tx.rideJob.update({
            where: { id: job.id },
            data: { checkoutPurpose: 'BALANCE', holdExpiresAt: expiresAt },
          });
      }
    });
  }

  private engineFor(ref: string): CheckoutEngine {
    const engine = this.engines.find((candidate) => candidate.owns(ref));
    if (!engine) throw notFound('Checkout not found.');
    return engine;
  }

  private async lock(
    tx: Tx,
    engine: CheckoutEngine,
    actor: Actor,
    ref: string,
  ): Promise<HeldBooking> {
    const held = await engine.lock(tx, actor.id, ref);
    if (!held) throw notFound('Checkout not found.');
    return held;
  }

  private assertHeld(held: HeldBooking): void {
    if (held.status === 'EXPIRED' || (held.holdExpiresAt?.getTime() ?? 0) <= Date.now()) {
      throw conflict('Your hold ended. Choose your booking again.');
    }
    if (held.status !== 'PENDING_PAYMENT') {
      throw conflict(`This checkout is ${held.status.toLowerCase()}.`);
    }
  }

  private toDto(held: HeldBooking): CheckoutDto {
    const open = held.payments.find((p) => p.type === 'CHARGE' && p.status === 'PENDING');
    return {
      ref: held.ref,
      kind: held.kind,
      status: held.status,
      title: held.title,
      lines: held.lines,
      totalMinor: held.amountMinor,
      currency: held.currency,
      holdExpiresAt:
        held.status === 'PENDING_PAYMENT' ? (held.holdExpiresAt?.toISOString() ?? null) : null,
      methods: paymentMethodOptions(),
      payments: held.payments.map(serializePayment),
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
