import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type { OrderDto } from '@coastline/api-contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TEST_BEDS,
  TEST_DESTINATION,
  TEST_POINTS,
  TEST_USERS,
  auth,
  createTestApp,
  testDbReady,
} from '../../common/testing/integration-fixture';
import { dhakaDateKey, dhakaHourToUtc } from '../../common/time/dhaka';
import { reseedTestDatabase } from '../catalogue/testing/test-database';
import { PaymentAccountingService } from './payment-accounting.service';
import { PaymentsService } from './payments.service';

const describeDb = testDbReady() ? describe : describe.skip;
const API = '/api/v1';
const TIMEOUT = 30_000;

const PROVIDERS = {
  kolatoli: '72000000-0000-4000-8000-000000000001',
  sugandha: '72000000-0000-4000-8000-000000000002',
} as const;

function dayKey(offset: number): string {
  return new Date(Date.parse(`${dhakaDateKey()}T00:00:00.000Z`) + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

describeDb('commission and ledger (WP-10)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, TIMEOUT);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);
    await prisma.setting.upsert({
      where: { key: 'default_commission_bps' },
      update: { value: 1000 },
      create: { key: 'default_commission_bps', value: 1000 },
    });
    await prisma.provider.createMany({
      data: [
        {
          id: PROVIDERS.kolatoli,
          publicId: 'PRV-KOL',
          name: 'Kolatoli Beds',
          destinationId: TEST_DESTINATION,
        },
        {
          id: PROVIDERS.sugandha,
          publicId: 'PRV-SUG',
          name: 'Sugandha Beds',
          destinationId: TEST_DESTINATION,
        },
      ],
    });
    await prisma.beachPoint.update({
      where: { id: TEST_POINTS.kolatoli },
      data: { providerId: PROVIDERS.kolatoli },
    });
    await prisma.beachPoint.update({
      where: { id: TEST_POINTS.sugandha },
      data: { providerId: PROVIDERS.sugandha },
    });
  }, TIMEOUT);

  afterAll(async () => {
    await app?.close();
  }, TIMEOUT);

  const startsAt = () => dhakaHourToUtc(dayKey(1), 10).toISOString();
  const book = (sunbedIds: string[], key?: string) => {
    const req = request(app.getHttpServer())
      .post(`${API}/orders`)
      .set(auth(TEST_USERS.tourist))
      .send({
        items: sunbedIds.map((sunbedId) => ({ sunbedId, startsAt: startsAt(), hours: 2 })),
        paymentMethod: 'BKASH',
      });
    return key ? req.set('Idempotency-Key', key) : req;
  };

  const orderId = async (ref: string) =>
    (await prisma.order.findUniqueOrThrow({ where: { publicRef: ref } })).id;

  /** Sum of debit minus credit per account (and provider) over every line. */
  const balances = async () => {
    const lines = await prisma.ledgerLine.findMany();
    const out: Record<string, number> = {};
    for (const line of lines) {
      const key = `${line.account}${line.providerId ? `:${line.providerId}` : ''}`;
      out[key] = (out[key] ?? 0) + line.debitMinor - line.creditMinor;
    }
    return out;
  };

  it(
    'records commission on a charge and posts one balanced entry',
    async () => {
      const order = (await book([TEST_BEDS.kol001]).expect(201)).body.data as OrderDto;
      const id = await orderId(order.publicRef);
      const payment = await prisma.payment.findFirstOrThrow({
        where: { orderId: id },
        include: { allocations: true },
      });

      const gross = payment.amountMinor;
      const commission = Math.floor((gross * 1000 + 5000) / 10_000);
      expect(payment.commissionMinor).toBe(commission);
      expect(payment.providerNetMinor).toBe(gross - commission);
      expect(payment.allocations).toEqual([
        expect.objectContaining({
          providerId: PROVIDERS.kolatoli,
          listingType: 'SUNBED',
          rateBps: 1000,
          grossMinor: gross,
          commissionMinor: commission,
        }),
      ]);

      const entries = await prisma.ledgerEntry.findMany({ include: { lines: true } });
      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatchObject({ sourceType: 'PAYMENT_CHARGE', sourceId: payment.id });
      expect(await balances()).toEqual({
        GATEWAY_CLEARING: gross,
        [`PROVIDER_PAYABLE:${PROVIDERS.kolatoli}`]: -(gross - commission),
        [`COMMISSION_REVENUE:${PROVIDERS.kolatoli}`]: -commission,
      });
      // Tourists never see the commission split.
      expect(Object.keys(order.payments[0]!)).not.toContain('commissionMinor');
    },
    TIMEOUT,
  );

  it(
    'splits a multi-provider order by line value, each at its own rate',
    async () => {
      await prisma.provider.update({
        where: { id: PROVIDERS.sugandha },
        data: { commissionOverrideBps: 1500 },
      });
      const order = (await book([TEST_BEDS.kol001, TEST_BEDS.sug001]).expect(201)).body
        .data as OrderDto;
      const payment = await prisma.payment.findFirstOrThrow({
        where: { orderId: await orderId(order.publicRef) },
        include: { allocations: { orderBy: { rateBps: 'asc' } } },
      });
      const items = await prisma.orderItem.findMany({
        where: { orderId: payment.orderId! },
        include: { sunbed: true },
      });
      const lineTotal = (bed: string) => items.find((item) => item.sunbedId === bed)!.totalMinor;

      expect(payment.allocations.map((a) => [a.providerId, a.rateBps, a.grossMinor])).toEqual([
        [PROVIDERS.kolatoli, 1000, lineTotal(TEST_BEDS.kol001)],
        [PROVIDERS.sugandha, 1500, lineTotal(TEST_BEDS.sug001)],
      ]);
      expect(payment.allocations.reduce((sum, a) => sum + a.grossMinor, 0)).toBe(
        payment.amountMinor,
      );
      expect(payment.commissionMinor).toBe(
        payment.allocations.reduce((sum, a) => sum + a.commissionMinor, 0),
      );
    },
    TIMEOUT,
  );

  it(
    'applies provider override, then provider rule, then type rule, then the default',
    async () => {
      const accounting = app.get(PaymentAccountingService);
      const rate = () =>
        prisma.$transaction((tx) => accounting.resolveRateBps(tx, PROVIDERS.kolatoli, 'SUNBED'));

      expect(await rate()).toBe(1000);
      await prisma.commissionRule.create({ data: { listingType: 'SUNBED', rateBps: 1200 } });
      expect(await rate()).toBe(1200);
      await prisma.commissionRule.create({
        data: { listingType: 'SUNBED', providerId: PROVIDERS.kolatoli, rateBps: 800 },
      });
      expect(await rate()).toBe(800);
      await prisma.provider.update({
        where: { id: PROVIDERS.kolatoli },
        data: { commissionOverrideBps: 500 },
      });
      expect(await rate()).toBe(500);

      // Another service type and a rule not yet in force are ignored.
      await prisma.commissionRule.create({ data: { listingType: 'DINING', rateBps: 3000 } });
      await prisma.commissionRule.create({
        data: {
          listingType: 'STAY',
          rateBps: 4000,
          effectiveFrom: new Date(Date.now() + 86_400_000),
        },
      });
      expect(await prisma.$transaction((tx) => accounting.resolveRateBps(tx, null, 'STAY'))).toBe(
        1000,
      );
    },
    TIMEOUT,
  );

  it(
    'reverses commission exactly on cancellation, leaving every account at zero',
    async () => {
      const order = (await book([TEST_BEDS.kol001, TEST_BEDS.sug002]).expect(201)).body
        .data as OrderDto;
      await request(app.getHttpServer())
        .post(`${API}/orders/${order.publicRef}/cancel`)
        .set(auth(TEST_USERS.tourist))
        .send({ reason: 'Plans changed' })
        .expect(201);

      const refund = await prisma.payment.findFirstOrThrow({
        where: { orderId: await orderId(order.publicRef), type: 'REFUND' },
        include: { allocations: true },
      });
      const charge = await prisma.payment.findFirstOrThrow({
        where: { orderId: refund.orderId, type: 'CHARGE' },
      });
      expect(refund.commissionMinor).toBe(charge.commissionMinor);
      expect(refund.allocations).toHaveLength(2);

      const entries = await prisma.ledgerEntry.findMany();
      expect(entries.map((entry) => entry.sourceType).sort()).toEqual([
        'PAYMENT_CHARGE',
        'PAYMENT_REFUND',
      ]);
      expect(Object.values(await balances()).every((value) => value === 0)).toBe(true);
    },
    TIMEOUT,
  );

  it(
    'splits partial refunds without drift and refuses refunding more than was charged',
    async () => {
      const order = (await book([TEST_BEDS.kol001]).expect(201)).body.data as OrderDto;
      const id = await orderId(order.publicRef);
      const payments = app.get(PaymentsService);
      const charge = await prisma.payment.findFirstOrThrow({ where: { orderId: id } });
      const third = Math.floor(charge.amountMinor / 3);
      const parts = [third, third, charge.amountMinor - 2 * third];

      for (const [index, amountMinor] of parts.entries()) {
        await prisma.$transaction((tx) =>
          payments.refund(tx, {
            target: { orderId: id },
            amountMinor,
            currency: 'BDT',
            reference: `${order.publicRef}-part-${index}`,
          }),
        );
      }
      const refunds = await prisma.payment.findMany({ where: { orderId: id, type: 'REFUND' } });
      expect(refunds.reduce((sum, r) => sum + r.commissionMinor!, 0)).toBe(charge.commissionMinor);
      expect(Object.values(await balances()).every((value) => value === 0)).toBe(true);

      const error = await prisma
        .$transaction((tx) =>
          payments.refund(tx, {
            target: { orderId: id },
            amountMinor: 1,
            currency: 'BDT',
            reference: `${order.publicRef}-extra`,
          }),
        )
        .catch((e: unknown) => e);
      expect((error as { getStatus?: () => number }).getStatus?.()).toBe(409);
      expect(await prisma.payment.count({ where: { orderId: id, type: 'REFUND' } })).toBe(3);
    },
    TIMEOUT,
  );

  it(
    'posts once for an idempotent retry',
    async () => {
      const first = (await book([TEST_BEDS.kol002], 'ledger-retry-1').expect(201)).body.data;
      const again = (await book([TEST_BEDS.kol002], 'ledger-retry-1').expect(201)).body.data;
      expect(again.publicRef).toBe(first.publicRef);
      expect(await prisma.payment.count()).toBe(1);
      expect(await prisma.ledgerEntry.count()).toBe(1);
      expect(await prisma.paymentAllocation.count()).toBe(1);
    },
    TIMEOUT,
  );

  it(
    'keeps the ledger append-only and balanced in the database',
    async () => {
      await book([TEST_BEDS.kol003]).expect(201);
      const line = await prisma.ledgerLine.findFirstOrThrow();
      await expect(
        prisma.ledgerLine.update({ where: { id: line.id }, data: { debitMinor: 1 } }),
      ).rejects.toThrow(/append-only/);
      await expect(prisma.ledgerEntry.deleteMany()).rejects.toThrow(/append-only/);
      await expect(prisma.paymentAllocation.deleteMany()).rejects.toThrow(/append-only/);

      await expect(
        prisma.ledgerEntry.create({
          data: {
            sourceType: 'TEST',
            sourceId: line.entryId,
            memo: 'unbalanced',
            lines: {
              create: [{ account: 'GATEWAY_CLEARING', debitMinor: 100, currency: 'BDT' }],
            },
          },
        }),
      ).rejects.toThrow(/does not balance/);
      expect(await prisma.ledgerEntry.count()).toBe(1);
    },
    TIMEOUT,
  );
});
