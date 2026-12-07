import { Injectable } from '@nestjs/common';
import type {
  AdminPaymentDto,
  AdminPaymentsPageDto,
  CommissionRuleDto,
  FinanceProviderRefDto,
  FinanceSummaryDto,
  LedgerBalanceDto,
  LedgerPageDto,
  PayoutDto,
  ProviderEarningsDto,
  ProviderEarningsLineDto,
} from '@coastline/api-contracts';
import { type Payment, Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { conflict, notFound, unprocessable } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import { payoutLines } from '../payments/money-rules';
import { PaymentsService, targetOf } from '../payments/payments.service';
import { WorkspaceScopeService } from '../workspaces/workspace-scope.service';
import type {
  AdminPaymentsQueryDto,
  AdminRefundPaymentDto,
  CommissionRuleQueryDto,
  CreateCommissionRuleDto,
  CreatePayoutDto,
  FinanceDateRangeQueryDto,
  LedgerQueryDto,
  MarkPayoutPaidDto,
  PayoutsQueryDto,
  ProviderEarningsQueryDto,
} from './dto/finance.dto';

const PROVIDER_REF = { select: { id: true, publicId: true, name: true } } as const;

const providerRef = (
  provider: { id: string; publicId: string; name: string } | null,
): FinanceProviderRefDto | null =>
  provider ? { id: provider.id, publicId: provider.publicId, name: provider.name } : null;

/** Admin finance views and payouts (WP-10 / WP-19). */
@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly payments: PaymentsService,
    private readonly scope: WorkspaceScopeService,
  ) {}

  async listCommissionRules(query: CommissionRuleQueryDto): Promise<CommissionRuleDto[]> {
    const rows = await this.prisma.commissionRule.findMany({
      where: {
        ...(query.listingType ? { listingType: query.listingType } : {}),
        ...(query.providerId ? { providerId: query.providerId } : {}),
        ...(query.includeClosed ? {} : { effectiveTo: null }),
      },
      orderBy: [{ listingType: 'asc' }, { effectiveFrom: 'desc' }],
      include: { provider: PROVIDER_REF, createdBy: { select: { name: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      listingType: row.listingType,
      provider: providerRef(row.provider),
      rateBps: row.rateBps,
      effectiveFrom: row.effectiveFrom.toISOString(),
      effectiveTo: row.effectiveTo?.toISOString() ?? null,
      createdByName: row.createdBy?.name ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  /**
   * Adds a rule and closes the open one for the same service type and
   * provider at the new rule's start. Rules are never edited or deleted.
   */
  async createCommissionRule(
    actor: Actor,
    dto: CreateCommissionRuleDto,
    requestId?: string,
  ): Promise<CommissionRuleDto> {
    const providerId = dto.providerId ?? null;
    const now = new Date();
    const effectiveFrom = dto.effectiveFrom ? new Date(dto.effectiveFrom) : now;
    if (effectiveFrom.getTime() < now.getTime() - 60_000) {
      throw unprocessable('A commission rule cannot start in the past.');
    }

    try {
      const id = await this.prisma.$transaction(async (tx) => {
        if (providerId) {
          const provider = await tx.provider.findUnique({ where: { id: providerId } });
          if (!provider) throw notFound('Provider not found.');
        }
        const open = await tx.commissionRule.findFirst({
          where: { listingType: dto.listingType, providerId, effectiveTo: null },
        });
        if (open) {
          if (open.effectiveFrom >= effectiveFrom) {
            throw conflict('A newer rule for this service type and provider is already scheduled.');
          }
          await tx.commissionRule.update({
            where: { id: open.id },
            data: { effectiveTo: effectiveFrom },
          });
        }
        const rule = await tx.commissionRule.create({
          data: {
            listingType: dto.listingType,
            providerId,
            rateBps: dto.rateBps,
            effectiveFrom,
            createdById: actor.id,
          },
        });
        await this.audit.record(
          {
            actorUserId: actor.id,
            action: AuditActions.COMMISSION_RULE_CREATED,
            entityType: 'commission_rule',
            entityId: rule.id,
            details: {
              listingType: dto.listingType,
              providerId,
              rateBps: dto.rateBps,
              effectiveFrom: effectiveFrom.toISOString(),
              closedRuleId: open?.id ?? null,
              previousRateBps: open?.rateBps ?? null,
            },
            requestId,
          },
          tx,
        );
        return rule.id;
      });
      const [created] = (await this.listCommissionRules({ includeClosed: true })).filter(
        (rule) => rule.id === id,
      );
      return created!;
    } catch (error) {
      // The one-open-rule index lost a race with a concurrent create.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw conflict('Another rule for this service type and provider was just added.');
      }
      throw error;
    }
  }

  async listLedger(query: LedgerQueryDto): Promise<LedgerPageDto> {
    const take = query.limit ?? 30;
    const rows = await this.prisma.ledgerEntry.findMany({
      where: {
        ...(query.sourceId ? { sourceId: query.sourceId } : {}),
        ...(query.providerId ? { lines: { some: { providerId: query.providerId } } } : {}),
      },
      orderBy: [{ postedAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      include: { lines: { include: { provider: PROVIDER_REF }, orderBy: { debitMinor: 'desc' } } },
    });
    const page = rows.slice(0, take);
    const paymentIds = page
      .filter((entry) => entry.sourceType.startsWith('PAYMENT_'))
      .map((entry) => entry.sourceId);
    const payments = new Map(
      (
        await this.prisma.payment.findMany({
          where: { id: { in: paymentIds } },
          select: {
            id: true,
            type: true,
            purpose: true,
            provider: true,
            method: true,
            externalRef: true,
            amountMinor: true,
            currency: true,
          },
        })
      ).map((payment) => [payment.id, { ...payment, currency: payment.currency.trim() }]),
    );
    return {
      items: page.map((entry) => ({
        id: entry.id,
        sourceType: entry.sourceType,
        sourceId: entry.sourceId,
        memo: entry.memo,
        postedAt: entry.postedAt.toISOString(),
        reversesEntryId: entry.reversesEntryId,
        payment: payments.get(entry.sourceId) ?? null,
        lines: entry.lines.map((line) => ({
          account: line.account,
          provider: providerRef(line.provider),
          debitMinor: line.debitMinor,
          creditMinor: line.creditMinor,
          currency: line.currency.trim(),
        })),
      })),
      nextCursor: rows.length > take ? page[page.length - 1]!.id : null,
    };
  }

  /** Debit minus credit per account, provider and currency. */
  async ledgerBalances(): Promise<LedgerBalanceDto[]> {
    const sums = await this.prisma.ledgerLine.groupBy({
      by: ['account', 'providerId', 'currency'],
      _sum: { debitMinor: true, creditMinor: true },
      orderBy: [{ account: 'asc' }, { currency: 'asc' }],
    });
    const providerIds = sums.flatMap((row) => (row.providerId ? [row.providerId] : []));
    const providers = await this.prisma.provider.findMany({
      where: { id: { in: providerIds } },
      ...PROVIDER_REF,
    });
    const byId = new Map(providers.map((provider) => [provider.id, provider]));
    return sums.map((row) => ({
      account: row.account,
      provider: providerRef(row.providerId ? (byId.get(row.providerId) ?? null) : null),
      currency: row.currency.trim(),
      balanceMinor: (row._sum.debitMinor ?? 0) - (row._sum.creditMinor ?? 0),
    }));
  }

  async listPayments(query: AdminPaymentsQueryDto): Promise<AdminPaymentsPageDto> {
    const take = query.limit ?? 25;
    const createdAt: Prisma.DateTimeFilter = {
      ...(query.from ? { gte: new Date(query.from) } : {}),
      ...(query.to ? { lt: new Date(query.to) } : {}),
    };
    const rows = await this.prisma.payment.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...(query.type ? { type: query.type } : {}),
        ...(query.method ? { method: query.method } : {}),
        ...(query.from || query.to ? { createdAt } : {}),
        ...(query.providerId ? { allocations: { some: { providerId: query.providerId } } } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      include: {
        allocations: {
          include: { provider: PROVIDER_REF },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    const page = rows.slice(0, take);
    const refundableMap = await this.computeRefundableByChargeId(page);
    return {
      items: page.map((payment) =>
        this.serializeAdminPayment(payment, refundableMap.get(payment.id) ?? 0),
      ),
      nextCursor: rows.length > take ? page[page.length - 1]!.id : null,
    };
  }

  async refundPayment(
    actor: Actor,
    paymentId: string,
    dto: AdminRefundPaymentDto,
    requestId?: string,
  ): Promise<AdminPaymentDto> {
    const refundId = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;
      const charge = await tx.payment.findUnique({ where: { id: paymentId } });
      if (!charge) throw notFound('Payment not found.');
      if (charge.type !== 'CHARGE' || charge.status !== 'SUCCEEDED') {
        throw conflict('Only succeeded charges can be refunded.');
      }
      const target = targetOf(charge);
      const existingRefunds = await tx.payment.aggregate({
        where: { ...target, type: 'REFUND', status: 'SUCCEEDED' },
        _sum: { amountMinor: true },
      });
      const existingCharges = await tx.payment.aggregate({
        where: { ...target, type: 'CHARGE', status: 'SUCCEEDED' },
        _sum: { amountMinor: true },
      });
      const totalRemaining =
        (existingCharges._sum.amountMinor ?? 0) - (existingRefunds._sum.amountMinor ?? 0);
      const refundable = Math.min(charge.amountMinor, Math.max(0, totalRemaining));
      const amountMinor = dto.amountMinor ?? refundable;
      if (amountMinor <= 0) {
        throw conflict('This payment has already been fully refunded.');
      }
      if (amountMinor > refundable) {
        throw conflict('The refund is larger than what is left to refund on this payment.');
      }

      const refund = await this.payments.refund(tx, {
        target,
        purpose: charge.purpose,
        amountMinor,
        currency: charge.currency.trim(),
        reference: `admin-refund-${paymentId}-${Date.now()}`,
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PAYMENT_REFUNDED,
          entityType: 'payment',
          entityId: refund.id,
          details: {
            chargePaymentId: charge.id,
            amountMinor,
            currency: charge.currency.trim(),
            reason: dto.reason,
            provider: refund.provider,
          },
          requestId,
        },
        tx,
      );
      return refund.id;
    });

    const created = await this.prisma.payment.findUniqueOrThrow({
      where: { id: refundId },
      include: { allocations: { include: { provider: PROVIDER_REF } } },
    });
    return this.serializeAdminPayment(created, 0);
  }

  async financeSummary(query: FinanceDateRangeQueryDto): Promise<FinanceSummaryDto[]> {
    const createdAt: Prisma.DateTimeFilter = {
      ...(query.from ? { gte: new Date(query.from) } : {}),
      ...(query.to ? { lt: new Date(query.to) } : {}),
    };
    const paymentWhere: Prisma.PaymentWhereInput = {
      status: 'SUCCEEDED',
      ...(query.from || query.to ? { createdAt } : {}),
    };
    const paymentAgg = await this.prisma.payment.groupBy({
      by: ['type', 'currency'],
      where: paymentWhere,
      _sum: { amountMinor: true, commissionMinor: true },
    });

    const ledgerLines = await this.prisma.ledgerLine.groupBy({
      by: ['account', 'currency'],
      where: query.from || query.to ? { entry: { postedAt: createdAt } } : undefined,
      _sum: { debitMinor: true, creditMinor: true },
    });

    const byCurrency = new Map<string, FinanceSummaryDto>();
    const ensure = (rawCurrency: string): FinanceSummaryDto => {
      const currency = rawCurrency.trim();
      const existing = byCurrency.get(currency);
      if (existing) return existing;
      const fresh: FinanceSummaryDto = {
        currency,
        grossChargedMinor: 0,
        refundedMinor: 0,
        netCollectedMinor: 0,
        commissionEarnedMinor: 0,
        providerPayableMinor: 0,
        paidOutMinor: 0,
      };
      byCurrency.set(currency, fresh);
      return fresh;
    };

    for (const row of paymentAgg) {
      const item = ensure(row.currency);
      const amount = row._sum.amountMinor ?? 0;
      if (row.type === 'CHARGE') {
        item.grossChargedMinor += amount;
      } else {
        item.refundedMinor += amount;
      }
      item.netCollectedMinor = item.grossChargedMinor - item.refundedMinor;
    }

    for (const line of ledgerLines) {
      const item = ensure(line.currency);
      const creditMinusDebit = (line._sum.creditMinor ?? 0) - (line._sum.debitMinor ?? 0);
      if (line.account === 'COMMISSION_REVENUE') {
        item.commissionEarnedMinor += creditMinusDebit;
      } else if (line.account === 'PROVIDER_PAYABLE') {
        item.providerPayableMinor += creditMinusDebit;
      } else if (line.account === 'PAYOUTS_CLEARING') {
        item.paidOutMinor += creditMinusDebit;
      }
    }

    return [...byCurrency.values()].sort((a, b) => a.currency.localeCompare(b.currency));
  }

  async exportCsv(query: FinanceDateRangeQueryDto): Promise<string> {
    const createdAt: Prisma.DateTimeFilter = {
      ...(query.from ? { gte: new Date(query.from) } : {}),
      ...(query.to ? { lt: new Date(query.to) } : {}),
    };
    const payments = await this.prisma.payment.findMany({
      where: query.from || query.to ? { createdAt } : undefined,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 5000,
      include: {
        allocations: {
          include: { provider: PROVIDER_REF },
        },
      },
    });

    const header = [
      'payment_id',
      'created_at',
      'type',
      'status',
      'purpose',
      'payment_provider',
      'method',
      'external_ref',
      'currency',
      'gross_minor',
      'commission_minor',
      'provider_net_minor',
      'provider_name',
    ].join(',');

    const lines = [header];
    for (const payment of payments) {
      const providerNames = [
        ...new Set(
          payment.allocations
            .map((a) => a.provider?.name)
            .filter((name): name is string => Boolean(name)),
        ),
      ].join('; ');
      lines.push(
        [
          csvCell(payment.id),
          csvCell(payment.createdAt.toISOString()),
          csvCell(payment.type),
          csvCell(payment.status),
          csvCell(payment.purpose),
          csvCell(payment.provider),
          csvCell(payment.method ?? ''),
          csvCell(payment.externalRef ?? ''),
          csvCell(payment.currency.trim()),
          csvCell(String(payment.amountMinor)),
          csvCell(payment.commissionMinor == null ? '' : String(payment.commissionMinor)),
          csvCell(payment.providerNetMinor == null ? '' : String(payment.providerNetMinor)),
          csvCell(providerNames),
        ].join(','),
      );
    }
    return lines.join('\r\n');
  }

  async listPayouts(query: PayoutsQueryDto): Promise<PayoutDto[]> {
    const rows = await this.prisma.payout.findMany({
      where: {
        ...(query.providerId ? { providerId: query.providerId } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        provider: PROVIDER_REF,
        _count: { select: { items: true } },
      },
    });
    return rows.map((row) => this.serializePayout(row));
  }

  async createPayoutDraft(
    actor: Actor,
    dto: CreatePayoutDto,
    requestId?: string,
  ): Promise<PayoutDto> {
    const periodStart = new Date(dto.periodStart);
    const periodEnd = new Date(dto.periodEnd);
    if (periodEnd <= periodStart) {
      throw unprocessable('Payout period end must be after period start.');
    }
    const currency = (dto.currency ?? 'BDT').trim().toUpperCase();

    try {
      const id = await this.prisma.$transaction(async (tx) => {
        const provider = await tx.provider.findUnique({
          where: { id: dto.providerId },
          select: { id: true, payoutMethodLabel: true },
        });
        if (!provider) throw notFound('Provider not found.');

        // Lock eligible allocations for this provider to serialize concurrent drafts.
        const allocations = await tx.paymentAllocation.findMany({
          where: {
            providerId: dto.providerId,
            currency,
            payoutItem: null,
            payment: {
              status: 'SUCCEEDED',
              createdAt: { gte: periodStart, lt: periodEnd },
            },
          },
          include: {
            payment: { select: { id: true, type: true, method: true } },
          },
        });
        if (allocations.length === 0) {
          throw conflict('No payable payments found for this provider and period.');
        }

        const items = allocations.map((a) => {
          let amountMinor: number;
          if (a.payment.type === 'CHARGE' && a.payment.method === 'PAY_AT_VENUE') {
            amountMinor = -a.commissionMinor;
          } else if (a.payment.type === 'CHARGE') {
            amountMinor = a.providerNetMinor;
          } else {
            amountMinor = -a.providerNetMinor;
          }
          return {
            paymentId: a.paymentId,
            paymentAllocationId: a.id,
            amountMinor,
          };
        });
        const totalMinor = items.reduce((sum, item) => sum + item.amountMinor, 0);
        if (totalMinor <= 0) {
          throw conflict('Net payable amount for this period is not positive.');
        }

        const publicRef = `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const payout = await tx.payout.create({
          data: {
            publicRef,
            providerId: dto.providerId,
            periodStart,
            periodEnd,
            amountMinor: totalMinor,
            currency,
            status: 'DRAFT',
            methodLabel: dto.methodLabel ?? provider.payoutMethodLabel ?? null,
            createdById: actor.id,
            items: { create: items },
          },
        });

        await this.audit.record(
          {
            actorUserId: actor.id,
            action: AuditActions.PAYOUT_DRAFTED,
            entityType: 'payout',
            entityId: payout.id,
            details: {
              publicRef: payout.publicRef,
              providerId: dto.providerId,
              amountMinor: totalMinor,
              currency,
              itemCount: items.length,
            },
            requestId,
          },
          tx,
        );
        return payout.id;
      });

      const created = await this.prisma.payout.findUniqueOrThrow({
        where: { id },
        include: {
          provider: PROVIDER_REF,
          _count: { select: { items: true } },
        },
      });
      return this.serializePayout(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw conflict('Some payments are already included in another payout.');
      }
      throw error;
    }
  }

  async approvePayout(actor: Actor, id: string, requestId?: string): Promise<PayoutDto> {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.payout.updateMany({
        where: { id, status: 'DRAFT' },
        data: { status: 'APPROVED', approvedById: actor.id, approvedAt: new Date() },
      });
      if (updated.count === 0) {
        const existing = await tx.payout.findUnique({ where: { id }, select: { status: true } });
        if (!existing) throw notFound('Payout not found.');
        throw conflict(`Only DRAFT payouts can be approved (current status: ${existing.status}).`);
      }
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PAYOUT_APPROVED,
          entityType: 'payout',
          entityId: id,
          details: {},
          requestId,
        },
        tx,
      );
    });

    const row = await this.prisma.payout.findUniqueOrThrow({
      where: { id },
      include: { provider: PROVIDER_REF, _count: { select: { items: true } } },
    });
    return this.serializePayout(row);
  }

  async markPayoutPaid(
    actor: Actor,
    id: string,
    dto: MarkPayoutPaidDto,
    requestId?: string,
  ): Promise<PayoutDto> {
    const reference = dto.reference.trim();
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payouts WHERE id = ${id}::uuid FOR UPDATE`;
      const payout = await tx.payout.findUnique({ where: { id } });
      if (!payout) throw notFound('Payout not found.');
      if (payout.status !== 'APPROVED') {
        throw conflict(
          `Only APPROVED payouts can be marked paid (current status: ${payout.status}).`,
        );
      }

      const paidAt = new Date();
      await tx.payout.update({
        where: { id },
        data: { status: 'PAID', reference, paidAt, paidById: actor.id },
      });

      const currency = payout.currency.trim();
      const lines = payoutLines(payout.amountMinor).map((line) => ({
        ...line,
        providerId: line.account === 'PROVIDER_PAYABLE' ? payout.providerId : null,
        currency,
      }));
      if (lines.length > 0) {
        await tx.ledgerEntry.create({
          data: {
            sourceType: 'PAYOUT_PAID',
            sourceId: payout.id,
            memo: `Payout ${payout.publicRef} (${reference})`,
            lines: { create: lines },
          },
        });
      }

      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditActions.PAYOUT_MARKED_PAID,
          entityType: 'payout',
          entityId: id,
          details: { publicRef: payout.publicRef, reference, amountMinor: payout.amountMinor },
          requestId,
        },
        tx,
      );
    });

    const row = await this.prisma.payout.findUniqueOrThrow({
      where: { id },
      include: { provider: PROVIDER_REF, _count: { select: { items: true } } },
    });
    return this.serializePayout(row);
  }

  private serializePayout(row: {
    id: string;
    publicRef: string;
    periodStart: Date;
    periodEnd: Date;
    amountMinor: number;
    currency: string;
    status: PayoutDto['status'];
    methodLabel: string | null;
    reference: string | null;
    paidAt: Date | null;
    approvedAt: Date | null;
    createdAt: Date;
    provider: { id: string; publicId: string; name: string };
    _count: { items: number };
  }): PayoutDto {
    return {
      id: row.id,
      publicRef: row.publicRef,
      provider: { id: row.provider.id, publicId: row.provider.publicId, name: row.provider.name },
      periodStart: row.periodStart.toISOString(),
      periodEnd: row.periodEnd.toISOString(),
      amountMinor: row.amountMinor,
      currency: row.currency.trim(),
      status: row.status,
      methodLabel: row.methodLabel,
      reference: row.reference,
      paidAt: row.paidAt?.toISOString() ?? null,
      approvedAt: row.approvedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      itemCount: row._count.items,
    };
  }

  private async resolveScopedProviderId(actor: Actor, requestedId?: string): Promise<string> {
    const allowed = await this.scope.providerScope(actor);
    if (allowed === null) {
      if (requestedId) {
        const exists = await this.prisma.provider.findUnique({
          where: { id: requestedId },
          ...PROVIDER_REF,
        });
        if (!exists) throw notFound('Provider not found.');
        return exists.id;
      }
      const first = await this.prisma.provider.findFirst({ orderBy: { createdAt: 'asc' } });
      if (!first) throw notFound('Provider not found.');
      return first.id;
    }

    if (requestedId) {
      if (!allowed.includes(requestedId)) {
        throw notFound('Provider not found.');
      }
      return requestedId;
    }
    if (allowed.length === 0) {
      throw notFound('No approved provider workspace found for this account.');
    }
    return allowed[0]!;
  }

  async providerEarnings(
    actor: Actor,
    query: ProviderEarningsQueryDto,
  ): Promise<ProviderEarningsDto> {
    const providerId = await this.resolveScopedProviderId(actor, query.providerId);
    const provider = await this.prisma.provider.findUniqueOrThrow({
      where: { id: providerId },
      ...PROVIDER_REF,
    });

    const createdAt: Prisma.DateTimeFilter = {
      ...(query.from ? { gte: new Date(query.from) } : {}),
      ...(query.to ? { lt: new Date(query.to) } : {}),
    };
    const allocations = await this.prisma.paymentAllocation.findMany({
      where: {
        providerId,
        payment: {
          status: 'SUCCEEDED',
          ...(query.from || query.to ? { createdAt } : {}),
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        payment: {
          select: { id: true, type: true, provider: true, method: true, externalRef: true },
        },
        payoutItem: {
          select: { payout: { select: { publicRef: true } } },
        },
      },
    });

    let grossMinor = 0;
    let commissionMinor = 0;
    let refundedMinor = 0;
    let netEarnedMinor = 0;
    const items: ProviderEarningsLineDto[] = allocations.map((a) => {
      if (a.payment.type === 'CHARGE') {
        grossMinor += a.grossMinor;
        commissionMinor += a.commissionMinor;
        if (a.payment.method === 'PAY_AT_VENUE') {
          netEarnedMinor -= a.commissionMinor;
        } else {
          netEarnedMinor += a.providerNetMinor;
        }
      } else {
        refundedMinor += a.grossMinor;
        commissionMinor -= a.commissionMinor;
        netEarnedMinor -= a.providerNetMinor;
      }
      return {
        allocationId: a.id,
        paymentId: a.payment.id,
        paymentType: a.payment.type,
        paymentProvider: a.payment.provider,
        paymentMethod: a.payment.method,
        externalRef: a.payment.externalRef,
        listingType: a.listingType,
        rateBps: a.rateBps,
        grossMinor: a.grossMinor,
        commissionMinor: a.commissionMinor,
        providerNetMinor: a.providerNetMinor,
        currency: a.currency.trim(),
        payoutRef: a.payoutItem?.payout.publicRef ?? null,
        createdAt: a.createdAt.toISOString(),
      };
    });

    const payableSum = await this.prisma.ledgerLine.aggregate({
      where: { providerId, account: 'PROVIDER_PAYABLE', currency: 'BDT' },
      _sum: { debitMinor: true, creditMinor: true },
    });
    const payableMinor = (payableSum._sum.creditMinor ?? 0) - (payableSum._sum.debitMinor ?? 0);

    const paidSum = await this.prisma.payout.aggregate({
      where: { providerId, status: 'PAID', currency: 'BDT' },
      _sum: { amountMinor: true },
    });
    const paidOutMinor = paidSum._sum.amountMinor ?? 0;

    return {
      provider: { id: provider.id, publicId: provider.publicId, name: provider.name },
      currency: 'BDT',
      grossMinor,
      commissionMinor,
      refundedMinor,
      netEarnedMinor,
      paidOutMinor,
      payableMinor,
      items,
    };
  }

  async providerPayouts(actor: Actor, query: PayoutsQueryDto): Promise<PayoutDto[]> {
    const providerId = await this.resolveScopedProviderId(actor, query.providerId);
    return this.listPayouts({ providerId, status: query.status });
  }

  private async computeRefundableByChargeId(payments: Payment[]): Promise<Map<string, number>> {
    const charges = payments.filter((p) => p.type === 'CHARGE' && p.status === 'SUCCEEDED');
    const result = new Map<string, number>();
    if (charges.length === 0) return result;

    // Group by parent key to query sibling charges & refunds in one batch per parent type.
    const parentOr: Prisma.PaymentWhereInput[] = [];
    for (const c of charges) {
      parentOr.push(targetOf(c));
    }
    const siblings = await this.prisma.payment.findMany({
      where: { status: 'SUCCEEDED', OR: parentOr },
      select: {
        id: true,
        type: true,
        amountMinor: true,
        orderId: true,
        reservationId: true,
        foodOrderId: true,
        photoJobId: true,
        rideJobId: true,
        bookingId: true,
      },
    });
    const netByParent = new Map<string, number>();
    for (const s of siblings) {
      const key = parentKey(s);
      const delta = s.type === 'CHARGE' ? s.amountMinor : -s.amountMinor;
      netByParent.set(key, (netByParent.get(key) ?? 0) + delta);
    }
    for (const c of charges) {
      const remaining = Math.max(0, netByParent.get(parentKey(c)) ?? 0);
      result.set(c.id, Math.min(c.amountMinor, remaining));
    }
    return result;
  }

  private serializeAdminPayment(
    payment: Payment & {
      allocations: Array<{
        id: string;
        listingType: CommissionRuleDto['listingType'];
        rateBps: number;
        grossMinor: number;
        commissionMinor: number;
        providerNetMinor: number;
        currency: string;
        provider: { id: string; publicId: string; name: string } | null;
      }>;
    },
    refundableMinor: number,
  ): AdminPaymentDto {
    return {
      id: payment.id,
      type: payment.type,
      purpose: payment.purpose,
      provider: payment.provider,
      method: payment.method,
      status: payment.status,
      amountMinor: payment.amountMinor,
      commissionMinor: payment.commissionMinor,
      providerNetMinor: payment.providerNetMinor,
      refundableMinor,
      currency: payment.currency.trim(),
      externalRef: payment.externalRef,
      createdAt: payment.createdAt.toISOString(),
      allocations: payment.allocations.map((a) => ({
        id: a.id,
        provider: providerRef(a.provider),
        listingType: a.listingType,
        rateBps: a.rateBps,
        grossMinor: a.grossMinor,
        commissionMinor: a.commissionMinor,
        providerNetMinor: a.providerNetMinor,
        currency: a.currency.trim(),
      })),
    };
  }
}

function parentKey(p: {
  orderId: string | null;
  reservationId: string | null;
  foodOrderId: string | null;
  photoJobId: string | null;
  rideJobId: string | null;
  bookingId: string | null;
}): string {
  if (p.orderId) return `order:${p.orderId}`;
  if (p.reservationId) return `res:${p.reservationId}`;
  if (p.foodOrderId) return `food:${p.foodOrderId}`;
  if (p.photoJobId) return `photo:${p.photoJobId}`;
  if (p.rideJobId) return `ride:${p.rideJobId}`;
  if (p.bookingId) return `booking:${p.bookingId}`;
  return 'none';
}

function csvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
