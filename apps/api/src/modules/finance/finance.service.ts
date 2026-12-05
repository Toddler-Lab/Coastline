import { Injectable } from '@nestjs/common';
import type {
  CommissionRuleDto,
  FinanceProviderRefDto,
  LedgerBalanceDto,
  LedgerPageDto,
} from '@coastline/api-contracts';
import { Prisma } from '@coastline/db';
import type { Actor } from '../../common/auth/actor';
import { conflict, notFound, unprocessable } from '../../common/errors/api-errors';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AuditActions } from '../audit/audit.actions';
import { AuditService } from '../audit/audit.service';
import type {
  CommissionRuleQueryDto,
  CreateCommissionRuleDto,
  LedgerQueryDto,
} from './dto/finance.dto';

const PROVIDER_REF = { select: { id: true, publicId: true, name: true } } as const;

const providerRef = (
  provider: { id: string; publicId: string; name: string } | null,
): FinanceProviderRefDto | null =>
  provider ? { id: provider.id, publicId: provider.publicId, name: provider.name } : null;

/** Admin finance views (WP-10). Payouts and the summary report follow in WP-19. */
@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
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
}
