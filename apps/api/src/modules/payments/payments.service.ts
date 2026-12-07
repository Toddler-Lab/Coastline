import { Inject, Injectable } from '@nestjs/common';
import type { PaymentMethod, PaymentMethodInput, PaymentPurpose } from '@coastline/api-contracts';
import type { Payment, Prisma } from '@coastline/db';
import { paymentFailed } from '../../common/errors/api-errors';
import { type AccountingPlan, PaymentAccountingService } from './payment-accounting.service';
import { PAYMENT_PROVIDER, type PaymentProvider } from './payment-provider';

type Tx = Prisma.TransactionClient;

/** The parent a payment row belongs to (exactly one, enforced in SQL). */
export type PaymentTarget =
  | { orderId: string }
  | { reservationId: string }
  | { foodOrderId: string }
  | { photoJobId: string }
  | { rideJobId: string }
  | { bookingId: string };

export interface ChargeInput {
  purpose?: PaymentPurpose;
  target: PaymentTarget;
  amountMinor: number;
  currency: string;
  method: PaymentMethod | null;
  /** Coastline reference, usually the booking's public reference. */
  reference: string;
}

export interface RefundInput {
  purpose?: PaymentPurpose;
  target: PaymentTarget;
  amountMinor: number;
  currency: string;
  /** Must be unique per refund: it becomes part of the stored external reference. */
  reference: string;
}

export const REFUND_FAILED_MESSAGE =
  'The refund could not be completed. Your booking has not been cancelled.';

/** Maps the request value to the stored method. */
// legacy: remove in WP-23 — 'MOCK' and an absent method are stored as null.
export function resolvePaymentMethod(input: PaymentMethodInput | undefined): PaymentMethod | null {
  if (input === undefined || input === 'MOCK') {
    return null;
  }
  return input;
}

/**
 * The only writer of `payments` rows. Every call runs inside the caller's
 * transaction, so a declined charge (thrown as `PAYMENT_FAILED`) rolls back
 * the booking and its inventory together with everything else.
 */
@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
    private readonly accounting: PaymentAccountingService,
  ) {}

  /** The adapter in use, as recorded in `payments.provider` (e.g. `SANDBOX`). */
  get providerName(): string {
    return this.provider.name;
  }

  async charge(tx: Tx, input: ChargeInput): Promise<Payment> {
    const plan = await this.accounting.planCharge(tx, input.target, input.amountMinor);
    const result = await this.provider.charge({
      amountMinor: input.amountMinor,
      currency: input.currency,
      method: input.method,
      reference: input.reference,
      idempotencyKey: `charge:${input.reference}`,
    });
    if (result.status !== 'SUCCEEDED') {
      throw paymentFailed();
    }

    const payment = await tx.payment.create({
      data: {
        ...input.target,
        ...commissionTotals(plan),
        type: 'CHARGE',
        purpose: input.purpose ?? ('reservationId' in input.target ? 'DEPOSIT' : 'FULL'),
        provider: this.provider.name,
        method: input.method,
        status: 'SUCCEEDED',
        amountMinor: input.amountMinor,
        currency: input.currency,
        externalRef: result.externalRef,
      },
    });
    await this.accounting.post(tx, payment, plan);
    return payment;
  }

  /**
   * Opens a checkout charge on the gateway. The row is PENDING with no
   * commission; `settleCharge` records the result. A gateway that refuses to
   * start throws PAYMENT_FAILED and writes nothing.
   */
  async beginCharge(tx: Tx, input: ChargeInput & { method: PaymentMethod }): Promise<Payment> {
    const result = await this.provider.startCharge({
      amountMinor: input.amountMinor,
      currency: input.currency,
      method: input.method,
      reference: input.reference,
      idempotencyKey: `charge:${input.reference}`,
    });
    if (result.status !== 'PENDING' || !result.externalRef) {
      throw paymentFailed();
    }
    return tx.payment.create({
      data: {
        ...input.target,
        type: 'CHARGE',
        purpose: input.purpose ?? ('reservationId' in input.target ? 'DEPOSIT' : 'FULL'),
        provider: this.provider.name,
        method: input.method,
        status: 'PENDING',
        amountMinor: input.amountMinor,
        currency: input.currency,
        externalRef: result.externalRef,
      },
    });
  }

  /**
   * Records the gateway result of a PENDING charge exactly once: the row is
   * locked, and a payment already settled is returned unchanged with
   * `changed: false`. Approval computes commission and posts the ledger.
   */
  async settleCharge(
    tx: Tx,
    paymentId: string,
    outcome: 'SUCCEEDED' | 'FAILED',
  ): Promise<{ payment: Payment; changed: boolean }> {
    await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
    const current = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (current.status !== 'PENDING' || current.type !== 'CHARGE') {
      return { payment: current, changed: false };
    }
    if (outcome === 'FAILED') {
      const payment = await tx.payment.update({
        where: { id: paymentId },
        data: { status: 'FAILED' },
      });
      return { payment, changed: true };
    }
    const plan = await this.accounting.planCharge(tx, targetOf(current), current.amountMinor);
    const payment = await tx.payment.update({
      where: { id: paymentId },
      data: { status: 'SUCCEEDED', ...commissionTotals(plan) },
    });
    await this.accounting.post(tx, payment, plan);
    return { payment, changed: true };
  }

  /** Refunds by reversal to the method of the parent's latest charge. */
  async refund(tx: Tx, input: RefundInput): Promise<Payment> {
    const charge = await tx.payment.findFirst({
      where: { ...input.target, type: 'CHARGE', status: 'SUCCEEDED' },
      orderBy: { createdAt: 'desc' },
      select: { method: true, purpose: true },
    });
    const method = charge?.method ?? null;
    // Refused here, before the gateway is asked, when it exceeds what is left.
    const plan = await this.accounting.planRefund(tx, input.target, input.amountMinor);

    const result = await this.provider.refund({
      amountMinor: input.amountMinor,
      currency: input.currency,
      method,
      reference: input.reference,
      idempotencyKey: `refund:${input.reference}`,
    });
    if (result.status !== 'SUCCEEDED') {
      throw paymentFailed(REFUND_FAILED_MESSAGE);
    }

    const payment = await tx.payment.create({
      data: {
        ...input.target,
        ...commissionTotals(plan),
        type: 'REFUND',
        purpose: input.purpose ?? charge?.purpose ?? 'FULL',
        provider: this.provider.name,
        method,
        status: 'SUCCEEDED',
        amountMinor: input.amountMinor,
        currency: input.currency,
        externalRef: result.externalRef,
      },
    });
    await this.accounting.post(tx, payment, plan);
    return payment;
  }
}

/** The parent a stored payment belongs to. */
export function targetOf(payment: Payment): PaymentTarget {
  if (payment.orderId) return { orderId: payment.orderId };
  if (payment.reservationId) return { reservationId: payment.reservationId };
  if (payment.foodOrderId) return { foodOrderId: payment.foodOrderId };
  if (payment.photoJobId) return { photoJobId: payment.photoJobId };
  if (payment.rideJobId) return { rideJobId: payment.rideJobId };
  if (payment.bookingId) return { bookingId: payment.bookingId };
  throw new Error(`Payment ${payment.id} has no parent`);
}

/** Totals stored on the payment row; null for money recorded before the ledger. */
function commissionTotals(plan: AccountingPlan): {
  commissionMinor: number | null;
  providerNetMinor: number | null;
} {
  if (!plan.allocations) return { commissionMinor: null, providerNetMinor: null };
  return {
    commissionMinor: plan.allocations.reduce((sum, a) => sum + a.commissionMinor, 0),
    providerNetMinor: plan.allocations.reduce((sum, a) => sum + a.providerNetMinor, 0),
  };
}
