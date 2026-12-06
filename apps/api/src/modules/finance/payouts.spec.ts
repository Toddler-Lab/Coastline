import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type {
  AdminPaymentDto,
  AdminPaymentsPageDto,
  FinanceSummaryDto,
} from '@coastline/api-contracts';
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
const PROVIDER = '74000000-0000-4000-8000-000000000001';

describeDb('admin finance: payments, refunds, summary, csv (WP-19)', () => {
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
        publicId: 'PRV-PAY19',
        name: '=EvilProvider',
        destinationId: TEST_DESTINATION,
        payoutMethodLabel: 'bKash 01700000000',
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
    'lists payments, refunds idempotently with ledger reversal, summarizes, and exports safe CSV',
    async () => {
      // Non-admin rejected
      await http().get(`${API}/admin/payments`).set(auth(TEST_USERS.tourist)).expect(403);
      await http().get(`${API}/admin/finance/summary`).set(auth(TEST_USERS.tourist)).expect(403);
      await http().get(`${API}/admin/reports/export.csv`).set(auth(TEST_USERS.tourist)).expect(403);

      // Book sunbed through checkout
      const startsAt = dhakaHourToUtc(dhakaDateKey(new Date(Date.now() + 86_400_000)), 10);
      await bookThroughCheckout(
        app,
        TEST_USERS.tourist,
        'sunbed',
        {
          items: [{ sunbedId: TEST_BEDS.kol001, startsAt: startsAt.toISOString(), hours: 1 }],
        },
        { method: 'BKASH' },
      ).expect(201);

      const page = (await asAdmin('get', '/admin/payments').expect(200)).body
        .data as AdminPaymentsPageDto;
      expect(page.items).toHaveLength(1);
      const charge = page.items[0]!;
      expect(charge).toMatchObject({
        type: 'CHARGE',
        provider: 'SANDBOX',
        method: 'BKASH',
        status: 'SUCCEEDED',
        refundableMinor: charge.amountMinor,
      });
      expect(charge.allocations).toHaveLength(1);

      // Partial refund with Idempotency-Key
      const partial = Math.floor(charge.amountMinor / 2);
      const idem = 'refund-key-1';
      const refund1 = (
        await asAdmin('post', `/admin/payments/${charge.id}/refund`)
          .set('Idempotency-Key', idem)
          .send({ amountMinor: partial, reason: 'Partial goodwill refund' })
          .expect(201)
      ).body.data as AdminPaymentDto;
      expect(refund1).toMatchObject({
        type: 'REFUND',
        provider: 'SANDBOX',
        amountMinor: partial,
        refundableMinor: 0,
      });

      // Idempotent replay returns same result without second refund
      const refundReplay = (
        await asAdmin('post', `/admin/payments/${charge.id}/refund`)
          .set('Idempotency-Key', idem)
          .send({ amountMinor: partial, reason: 'Partial goodwill refund' })
          .expect(201)
      ).body.data as AdminPaymentDto;
      expect(refundReplay.id).toBe(refund1.id);

      // Over-refund rejected with 409
      await asAdmin('post', `/admin/payments/${charge.id}/refund`)
        .set('Idempotency-Key', 'refund-key-over')
        .send({ amountMinor: charge.amountMinor, reason: 'Too much' })
        .expect(409);

      // Audit recorded once
      const audits = await prisma.auditEvent.findMany({
        where: { action: 'finance.payment.refunded' },
      });
      expect(audits).toHaveLength(1);

      // Finance summary
      const summary = (await asAdmin('get', '/admin/finance/summary').expect(200)).body
        .data as FinanceSummaryDto[];
      expect(summary).toHaveLength(1);
      expect(summary[0]!).toMatchObject({
        currency: 'BDT',
        grossChargedMinor: charge.amountMinor,
        refundedMinor: partial,
        netCollectedMinor: charge.amountMinor - partial,
      });

      // CSV export has payment_provider and neutralizes =EvilProvider
      const csvRes = await asAdmin('get', '/admin/reports/export.csv').expect(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      const lines = csvRes.text.trim().split(/\r?\n/);
      expect(lines[0]).toContain('payment_provider');
      expect(csvRes.text).toContain('SANDBOX');
      expect(csvRes.text).toContain("'=EvilProvider");
    },
    TIMEOUT,
  );
});
