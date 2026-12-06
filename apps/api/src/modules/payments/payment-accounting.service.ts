import { Injectable } from '@nestjs/common';
import type { ListingType, Payment, Prisma } from '@coastline/db';
import { conflict } from '../../common/errors/api-errors';
import {
  chargeLines,
  type LedgerLine,
  refundCommissionShare,
  refundLines,
  splitByWeights,
  splitCharge,
} from './money-rules';
import type { PaymentTarget } from './payments.service';

type Tx = Prisma.TransactionClient;

/** Used when no rule and no `default_commission_bps` setting exist (PRD: 10 %). */
export const FALLBACK_COMMISSION_BPS = 1000;

/** One provider's share of a payment, before it is written. */
export interface AllocationPlan {
  providerId: string | null;
  listingType: ListingType;
  rateBps: number;
  grossMinor: number;
  commissionMinor: number;
  providerNetMinor: number;
}

/** `null` allocations: a refund of money charged before the ledger existed. */
export interface AccountingPlan {
  allocations: AllocationPlan[] | null;
}

interface Share {
  providerId: string | null;
  listingType: ListingType;
  weight: number;
  /** A rate already snapshotted on the booking, if it has one. */
  snapshotBps?: number;
}

const groupKey = (a: { providerId: string | null; listingType: ListingType; rateBps: number }) =>
  `${a.providerId ?? '-'}|${a.listingType}|${a.rateBps}`;

/**
 * Commission and ledger posting for every payment (docs/workflows.md 6.2-6.3).
 * The amounts come from the database, never from a request: the provider and
 * service type of each share are read from the payment's parent record.
 */
@Injectable()
export class PaymentAccountingService {
  /**
   * Rate for one provider and service type at `at`: the provider's override,
   * else its own rule, else the service-type rule, else the default setting.
   */
  async resolveRateBps(
    tx: Tx,
    providerId: string | null,
    listingType: ListingType,
    at: Date = new Date(),
  ): Promise<number> {
    if (providerId) {
      const provider = await tx.provider.findUnique({
        where: { id: providerId },
        select: { commissionOverrideBps: true },
      });
      if (provider?.commissionOverrideBps != null) {
        return provider.commissionOverrideBps;
      }
    }

    const active = {
      listingType,
      effectiveFrom: { lte: at },
      OR: [{ effectiveTo: null }, { effectiveTo: { gt: at } }],
    } satisfies Prisma.CommissionRuleWhereInput;
    const latest = (where: Prisma.CommissionRuleWhereInput) =>
      tx.commissionRule.findFirst({
        where: { ...active, ...where },
        orderBy: { effectiveFrom: 'desc' },
        select: { rateBps: true },
      });
    const rule =
      (providerId ? await latest({ providerId }) : null) ?? (await latest({ providerId: null }));
    if (rule) {
      return rule.rateBps;
    }

    const setting = await tx.setting.findUnique({ where: { key: 'default_commission_bps' } });
    const value = Number(setting?.value);
    return Number.isInteger(value) && value >= 0 && value <= 10_000
      ? value
      : FALLBACK_COMMISSION_BPS;
  }

  async planCharge(tx: Tx, target: PaymentTarget, amountMinor: number): Promise<AccountingPlan> {
    const shares = mergeShares(await this.sharesOf(tx, target));
    // A later charge on the same parent (a balance after a deposit) keeps the
    // rate snapshotted by the first one.
    const earlier = await tx.paymentAllocation.findMany({
      where: { payment: { ...target, type: 'CHARGE', status: 'SUCCEEDED' } },
      orderBy: { createdAt: 'asc' },
      select: { providerId: true, listingType: true, rateBps: true },
    });

    const grossParts = splitByWeights(
      amountMinor,
      shares.map((share) => share.weight),
    );
    const allocations: AllocationPlan[] = [];
    for (const [index, share] of shares.entries()) {
      const rateBps =
        share.snapshotBps ??
        earlier.find(
          (row) => row.providerId === share.providerId && row.listingType === share.listingType,
        )?.rateBps ??
        (await this.resolveRateBps(tx, share.providerId, share.listingType));
      const grossMinor = grossParts[index]!;
      const { commissionMinor, providerNetMinor } = splitCharge(grossMinor, rateBps);
      allocations.push({
        providerId: share.providerId,
        listingType: share.listingType,
        rateBps,
        grossMinor,
        commissionMinor,
        providerNetMinor,
      });
    }
    return { allocations };
  }

  /**
   * Splits a refund over what each provider share has left to refund, and
   * reverses commission in proportion so a full refund reverses it exactly.
   */
  async planRefund(tx: Tx, target: PaymentTarget, amountMinor: number): Promise<AccountingPlan> {
    const charges = await tx.payment.findMany({
      where: { ...target, type: 'CHARGE', status: 'SUCCEEDED' },
      select: { allocations: true },
    });
    if (charges.length === 0 || charges.some((charge) => charge.allocations.length === 0)) {
      // Charged before the ledger existed: nothing to reverse against.
      return { allocations: null };
    }
    const refunds = await tx.paymentAllocation.findMany({
      where: { payment: { ...target, type: 'REFUND', status: 'SUCCEEDED' } },
    });

    const groups = new Map<
      string,
      {
        plan: Omit<AllocationPlan, 'grossMinor' | 'commissionMinor' | 'providerNetMinor'>;
        charged: number;
        commission: number;
        refunded: number;
      }
    >();
    for (const allocation of charges.flatMap((charge) => charge.allocations)) {
      const key = groupKey(allocation);
      const group = groups.get(key) ?? {
        plan: {
          providerId: allocation.providerId,
          listingType: allocation.listingType,
          rateBps: allocation.rateBps,
        },
        charged: 0,
        commission: 0,
        refunded: 0,
      };
      group.charged += allocation.grossMinor;
      group.commission += allocation.commissionMinor;
      groups.set(key, group);
    }
    for (const refund of refunds) {
      const group = groups.get(groupKey(refund));
      if (group) group.refunded += refund.grossMinor;
    }

    const list = [...groups.values()];
    const remaining = list.map((group) => group.charged - group.refunded);
    const refundable = remaining.reduce((acc, value) => acc + value, 0);
    if (amountMinor > refundable) {
      throw conflict('The refund is larger than what is left to refund on this payment.');
    }
    const parts = splitByWeights(amountMinor, remaining);
    const allocations = list
      .map((group, index): AllocationPlan => {
        const grossMinor = parts[index]!;
        const commissionMinor = refundCommissionShare({
          chargedMinor: group.charged,
          commissionMinor: group.commission,
          refundedBeforeMinor: group.refunded,
          refundMinor: grossMinor,
        });
        return {
          ...group.plan,
          grossMinor,
          commissionMinor,
          providerNetMinor: grossMinor - commissionMinor,
        };
      })
      .filter((allocation) => allocation.grossMinor > 0);
    return { allocations };
  }

  /** Writes allocations and one balanced ledger entry for a recorded payment. */
  async post(tx: Tx, payment: Payment, plan: AccountingPlan): Promise<void> {
    if (!plan.allocations) {
      // Historical charges have no rate snapshot. Record the gross reversal without
      // inventing commission or assigning an unknown liability to a provider.
      const refund = payment.type === 'REFUND';
      await tx.ledgerEntry.create({
        data: {
          sourceType: refund ? 'PAYMENT_REFUND' : 'PAYMENT_CHARGE',
          sourceId: payment.id,
          memo: `Legacy ${refund ? 'refund' : 'charge'} ${payment.externalRef ?? payment.id} via ${payment.provider}; commission and provider allocation unknown`,
          lines: {
            create: [
              {
                account: 'GATEWAY_CLEARING',
                debitMinor: refund ? 0 : payment.amountMinor,
                creditMinor: refund ? payment.amountMinor : 0,
                currency: payment.currency.trim(),
              },
              {
                account: 'LEGACY_CLEARING',
                debitMinor: refund ? payment.amountMinor : 0,
                creditMinor: refund ? 0 : payment.amountMinor,
                currency: payment.currency.trim(),
              },
            ],
          },
        },
      });
      return;
    }
    const currency = payment.currency.trim();
    await tx.paymentAllocation.createMany({
      data: plan.allocations.map((allocation) => ({
        ...allocation,
        paymentId: payment.id,
        currency,
      })),
    });

    const lines = plan.allocations.flatMap((allocation) => {
      const built: LedgerLine[] =
        payment.type === 'CHARGE'
          ? chargeLines(allocation.grossMinor, allocation.commissionMinor)
          : refundLines(allocation.grossMinor, allocation.commissionMinor);
      return built.map((line) => ({
        ...line,
        // The gateway holds the tourist's money, not any one provider's.
        providerId: line.account === 'GATEWAY_CLEARING' ? null : allocation.providerId,
        currency,
      }));
    });
    if (lines.length === 0) return;

    await tx.ledgerEntry.create({
      data: {
        sourceType: payment.type === 'CHARGE' ? 'PAYMENT_CHARGE' : 'PAYMENT_REFUND',
        sourceId: payment.id,
        memo: `${payment.type === 'CHARGE' ? 'Charge' : 'Refund'} ${payment.externalRef ?? payment.id} via ${payment.provider}`,
        lines: { create: lines },
      },
    });
  }

  /** The providers and service types a parent's money belongs to, weighted by value. */
  private async sharesOf(tx: Tx, target: PaymentTarget): Promise<Share[]> {
    if ('orderId' in target) {
      const order = await tx.order.findUniqueOrThrow({
        where: { id: target.orderId },
        select: {
          items: {
            select: {
              totalMinor: true,
              sunbed: { select: { beachPoint: { select: { providerId: true } } } },
            },
          },
          hotelBookings: { select: { totalMinor: true, hotel: { select: { providerId: true } } } },
        },
      });
      const shares: Share[] = [
        ...order.items.map((item) => ({
          providerId: item.sunbed.beachPoint.providerId,
          listingType: 'SUNBED' as const,
          weight: item.totalMinor,
        })),
        ...order.hotelBookings.map((booking) => ({
          providerId: booking.hotel.providerId,
          listingType: 'STAY' as const,
          weight: booking.totalMinor,
        })),
      ];
      if (shares.length === 0) {
        throw new Error(`Order ${target.orderId} has nothing to charge for`);
      }
      return shares;
    }
    if ('reservationId' in target) {
      const row = await tx.tableReservation.findUniqueOrThrow({
        where: { id: target.reservationId },
        select: { venue: { select: { providerId: true } } },
      });
      return [{ providerId: row.venue.providerId, listingType: 'DINING', weight: 1 }];
    }
    if ('foodOrderId' in target) {
      const row = await tx.foodOrder.findUniqueOrThrow({
        where: { id: target.foodOrderId },
        select: { venue: { select: { providerId: true } } },
      });
      return [{ providerId: row.venue.providerId, listingType: 'DINING', weight: 1 }];
    }
    if ('photoJobId' in target) {
      const row = await tx.photoJob.findUniqueOrThrow({
        where: { id: target.photoJobId },
        select: { providerId: true },
      });
      return [{ providerId: row.providerId, listingType: 'PHOTOGRAPHER', weight: 1 }];
    }
    if ('rideJobId' in target) {
      const row = await tx.rideJob.findUniqueOrThrow({
        where: { id: target.rideJobId },
        select: { providerId: true },
      });
      return [{ providerId: row.providerId, listingType: 'RIDE', weight: 1 }];
    }
    const row = await tx.offeringBooking.findUniqueOrThrow({
      where: { id: target.bookingId },
      select: { providerId: true, commissionBps: true, listing: { select: { type: true } } },
    });
    return [
      {
        providerId: row.providerId,
        listingType: row.listing.type,
        weight: 1,
        snapshotBps: row.commissionBps,
      },
    ];
  }
}

/** One share per provider and service type, so each gets one allocation row. */
function mergeShares(shares: Share[]): Share[] {
  const merged = new Map<string, Share>();
  for (const share of shares) {
    const key = `${share.providerId ?? '-'}|${share.listingType}|${share.snapshotBps ?? ''}`;
    const existing = merged.get(key);
    if (existing) {
      existing.weight += share.weight;
    } else {
      merged.set(key, { ...share });
    }
  }
  return [...merged.values()];
}
