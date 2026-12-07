import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type { CommissionRuleDto, LedgerBalanceDto, LedgerPageDto } from '@coastline/api-contracts';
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
import { bookThroughCheckout } from '../../common/testing/checkout-booking';
import { dhakaDateKey, dhakaHourToUtc } from '../../common/time/dhaka';
import { reseedTestDatabase } from '../catalogue/testing/test-database';

const describeDb = testDbReady() ? describe : describe.skip;
const API = '/api/v1';
const TIMEOUT = 30_000;
const PROVIDER = '73000000-0000-4000-8000-000000000001';

describeDb('admin finance: commission rules and ledger (WP-10)', () => {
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
    await prisma.provider.create({
      data: {
        id: PROVIDER,
        publicId: 'PRV-FIN',
        name: 'Finance Beds',
        destinationId: TEST_DESTINATION,
      },
    });
    await prisma.beachPoint.update({
      where: { id: TEST_POINTS.kolatoli },
      data: { providerId: PROVIDER },
    });
  }, TIMEOUT);

  afterAll(async () => {
    await app?.close();
  }, TIMEOUT);

  const http = () => request(app.getHttpServer());
  const asAdmin = (method: 'get' | 'post', path: string) =>
    http()[method](`${API}${path}`).set(auth(TEST_USERS.admin));

  it(
    'keeps finance routes to admins',
    async () => {
      for (const path of ['/admin/commission-rules', '/admin/ledger', '/admin/ledger/balances']) {
        await http().get(`${API}${path}`).set(auth(TEST_USERS.tourist)).expect(403);
      }
      await http()
        .post(`${API}/admin/commission-rules`)
        .set(auth(TEST_USERS.tourist))
        .send({ listingType: 'SUNBED', rateBps: 0 })
        .expect(403);
    },
    TIMEOUT,
  );

  it(
    'adds a rule, closes the one it replaces and audits the change',
    async () => {
      const first = (
        await asAdmin('post', '/admin/commission-rules')
          .send({ listingType: 'SUNBED', providerId: PROVIDER, rateBps: 1200 })
          .expect(201)
      ).body.data as CommissionRuleDto;
      expect(first).toMatchObject({
        listingType: 'SUNBED',
        rateBps: 1200,
        effectiveTo: null,
        provider: { id: PROVIDER, publicId: 'PRV-FIN' },
        createdByName: 'Test Admin',
      });

      await new Promise((resolve) => setTimeout(resolve, 5));
      const second = (
        await asAdmin('post', '/admin/commission-rules')
          .send({ listingType: 'SUNBED', providerId: PROVIDER, rateBps: 900 })
          .expect(201)
      ).body.data as CommissionRuleDto;

      const open = (await asAdmin('get', '/admin/commission-rules').expect(200)).body
        .data as CommissionRuleDto[];
      expect(open.map((rule) => rule.id)).toEqual([second.id]);
      const all = (await asAdmin('get', '/admin/commission-rules?includeClosed=true').expect(200))
        .body.data as CommissionRuleDto[];
      expect(all.find((rule) => rule.id === first.id)?.effectiveTo).toBe(second.effectiveFrom);

      const audits = await prisma.auditEvent.findMany({
        where: { action: 'finance.commission_rule.created' },
        orderBy: { createdAt: 'asc' },
      });
      expect(audits).toHaveLength(2);
      expect(audits[1]!.details).toMatchObject({ closedRuleId: first.id, previousRateBps: 1200 });

      // The new rule prices the next booking.
      const startsAt = dhakaHourToUtc(dhakaDateKey(new Date(Date.now() + 86_400_000)), 10);
      await bookThroughCheckout(
        app,
        TEST_USERS.tourist,
        'sunbed',
        {
          items: [{ sunbedId: TEST_BEDS.kol001, startsAt: startsAt.toISOString(), hours: 1 }],
        },
        { method: 'NAGAD' },
      ).expect(201);
      const allocation = await prisma.paymentAllocation.findFirstOrThrow();
      expect(allocation.rateBps).toBe(900);
    },
    TIMEOUT,
  );

  it(
    'validates rules at the boundary',
    async () => {
      const bad = [
        { listingType: 'SUNBED', rateBps: 10_001 },
        { listingType: 'SUNBED', rateBps: -1 },
        { listingType: 'SUNBED', rateBps: 12.5 },
        { listingType: 'SPACESHIP', rateBps: 100 },
        { listingType: 'SUNBED', rateBps: 100, providerId: 'not-a-uuid' },
        { listingType: 'SUNBED', rateBps: 100, extra: true },
      ];
      for (const body of bad) {
        const res = await asAdmin('post', '/admin/commission-rules').send(body);
        expect(res.status, JSON.stringify(body)).toBe(400);
      }
      await asAdmin('post', '/admin/commission-rules')
        .send({ listingType: 'SUNBED', rateBps: 100, effectiveFrom: '2020-01-01T00:00:00.000Z' })
        .expect(422);
      await asAdmin('post', '/admin/commission-rules')
        .send({
          listingType: 'SUNBED',
          rateBps: 100,
          providerId: '73000000-0000-4000-8000-00000000ffff',
        })
        .expect(404);
      expect(await prisma.commissionRule.count()).toBe(0);
    },
    TIMEOUT,
  );

  it(
    'lists ledger entries newest first with balances per account',
    async () => {
      const startsAt = dhakaHourToUtc(dhakaDateKey(new Date(Date.now() + 86_400_000)), 11);
      for (const bed of [TEST_BEDS.kol001, TEST_BEDS.kol002]) {
        await bookThroughCheckout(
          app,
          TEST_USERS.tourist,
          'sunbed',
          {
            items: [{ sunbedId: bed, startsAt: startsAt.toISOString(), hours: 1 }],
          },
          { method: 'CARD' },
        ).expect(201);
      }

      const page1 = (await asAdmin('get', '/admin/ledger?limit=1').expect(200)).body
        .data as LedgerPageDto;
      expect(page1.items).toHaveLength(1);
      expect(page1.nextCursor).toBe(page1.items[0]!.id);
      const page2 = (
        await asAdmin('get', `/admin/ledger?limit=1&cursor=${page1.nextCursor}`).expect(200)
      ).body.data as LedgerPageDto;
      expect(page2.items).toHaveLength(1);
      expect(page2.items[0]!.id).not.toBe(page1.items[0]!.id);
      expect(page2.nextCursor).toBeNull();

      const entry = page1.items[0]!;
      expect(entry.sourceType).toBe('PAYMENT_CHARGE');
      // Finance views show the gateway that recorded each payment.
      expect(entry.payment).toMatchObject({
        id: entry.sourceId,
        type: 'CHARGE',
        provider: 'SANDBOX',
        method: 'CARD',
      });
      expect(entry.payment!.externalRef).toMatch(/^SBX-BK-/);
      const debit = entry.lines.reduce((sum, line) => sum + line.debitMinor, 0);
      const credit = entry.lines.reduce((sum, line) => sum + line.creditMinor, 0);
      expect(debit).toBe(credit);
      expect(entry.lines.find((line) => line.account === 'PROVIDER_PAYABLE')?.provider?.id).toBe(
        PROVIDER,
      );

      const balances = (await asAdmin('get', '/admin/ledger/balances').expect(200)).body
        .data as LedgerBalanceDto[];
      const charged = await prisma.payment.aggregate({ _sum: { amountMinor: true } });
      expect(balances.find((b) => b.account === 'GATEWAY_CLEARING')?.balanceMinor).toBe(
        charged._sum.amountMinor,
      );
      expect(balances.reduce((sum, b) => sum + b.balanceMinor, 0)).toBe(0);
    },
    TIMEOUT,
  );
});
