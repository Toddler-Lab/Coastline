import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type {
  AdminPaymentDto,
  AdminPaymentsPageDto,
  FinanceSummaryDto,
  LedgerBalanceDto,
  PayoutDto,
  ProviderEarningsDto,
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
const PROVIDER_B = '74000000-0000-4000-8000-000000000002';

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

  it(
    'drafts, approves, marks paid, posts balanced ledger, and blocks immutability violations',
    async () => {
      const startsAt = dhakaHourToUtc(dhakaDateKey(new Date(Date.now() + 86_400_000)), 10);
      await bookThroughCheckout(
        app,
        TEST_USERS.tourist,
        'sunbed',
        { items: [{ sunbedId: TEST_BEDS.kol001, startsAt: startsAt.toISOString(), hours: 2 }] },
        { method: 'BKASH' },
      ).expect(201);

      const periodStart = new Date(Date.now() - 3600_000).toISOString();
      const periodEnd = new Date(Date.now() + 3600_000).toISOString();

      const draft = (
        await asAdmin('post', '/admin/payouts')
          .set('Idempotency-Key', 'payout-draft-1')
          .send({ providerId: PROVIDER, periodStart, periodEnd })
          .expect(201)
      ).body.data as PayoutDto;
      expect(draft.status).toBe('DRAFT');
      expect(draft.itemCount).toBe(1);
      expect(draft.amountMinor).toBeGreaterThan(0);

      // Cannot mark paid before approval
      await asAdmin('post', `/admin/payouts/${draft.id}/mark-paid`)
        .send({ reference: 'TXN-EARLY' })
        .expect(409);

      const approved = (await asAdmin('post', `/admin/payouts/${draft.id}/approve`).expect(201))
        .body.data as PayoutDto;
      expect(approved.status).toBe('APPROVED');

      const paid = (
        await asAdmin('post', `/admin/payouts/${draft.id}/mark-paid`)
          .send({ reference: 'BKASH-PO-001' })
          .expect(201)
      ).body.data as PayoutDto;
      expect(paid.status).toBe('PAID');
      expect(paid.reference).toBe('BKASH-PO-001');
      expect(paid.paidAt).toBeTruthy();

      // Paid payout is immutable
      await asAdmin('post', `/admin/payouts/${draft.id}/approve`).expect(409);
      await asAdmin('post', `/admin/payouts/${draft.id}/mark-paid`)
        .send({ reference: 'BKASH-PO-002' })
        .expect(409);

      // Ledger: PROVIDER_PAYABLE for PROVIDER is 0, PAYOUTS_CLEARING equals -amountMinor
      const balances = (await asAdmin('get', '/admin/ledger/balances').expect(200)).body
        .data as LedgerBalanceDto[];
      const payable = balances.find(
        (b) => b.account === 'PROVIDER_PAYABLE' && b.provider?.id === PROVIDER,
      );
      expect(payable?.balanceMinor ?? 0).toBe(0);
      const clearing = balances.find((b) => b.account === 'PAYOUTS_CLEARING');
      expect(clearing?.balanceMinor).toBe(-paid.amountMinor);

      const list = (await asAdmin('get', '/admin/payouts').expect(200)).body.data as PayoutDto[];
      expect(list).toHaveLength(1);
    },
    TIMEOUT,
  );

  it(
    'nets pay-at-venue commissions, isolates multi-provider allocations, and guards concurrent drafts',
    async () => {
      await prisma.provider.create({
        data: {
          id: PROVIDER_B,
          publicId: 'PRV-PAY19B',
          name: 'Second Provider',
          destinationId: TEST_DESTINATION,
        },
      });
      await prisma.beachPoint.update({
        where: { id: TEST_POINTS.sugandha },
        data: { providerId: PROVIDER_B },
      });

      const startsAt = dhakaHourToUtc(dhakaDateKey(new Date(Date.now() + 86_400_000)), 11);
      // Multi-provider sunbed order (kol001 -> PROVIDER, sug001 -> PROVIDER_B)
      const orderRes = await bookThroughCheckout(
        app,
        TEST_USERS.tourist,
        'sunbed',
        {
          items: [
            { sunbedId: TEST_BEDS.kol001, startsAt: startsAt.toISOString(), hours: 1 },
            { sunbedId: TEST_BEDS.sug001, startsAt: startsAt.toISOString(), hours: 1 },
          ],
        },
        { method: 'CARD' },
      ).expect(201);

      const orderId = orderRes.body.data.id as string;
      // Add a PAY_AT_VENUE charge for PROVIDER with 5000 commission owed (50000 gross, 10% = 5000)
      const pavPayment = await prisma.payment.create({
        data: {
          orderId,
          type: 'CHARGE',
          provider: 'SANDBOX',
          method: 'PAY_AT_VENUE',
          status: 'SUCCEEDED',
          amountMinor: 50_000,
          commissionMinor: 5_000,
          providerNetMinor: 45_000,
          currency: 'BDT',
          externalRef: 'pav-test-1',
        },
      });
      const pavAlloc = await prisma.paymentAllocation.create({
        data: {
          paymentId: pavPayment.id,
          providerId: PROVIDER,
          listingType: 'SUNBED',
          rateBps: 1000,
          grossMinor: 50_000,
          commissionMinor: 5_000,
          providerNetMinor: 45_000,
          currency: 'BDT',
        },
      });
      expect(pavAlloc.id).toBeTruthy();

      const periodStart = new Date(Date.now() - 3600_000).toISOString();
      const periodEnd = new Date(Date.now() + 3600_000).toISOString();

      // Concurrent drafts for PROVIDER: exactly one 201 and one 409
      const [r1, r2] = await Promise.all([
        asAdmin('post', '/admin/payouts')
          .set('Idempotency-Key', 'concurrent-1')
          .send({ providerId: PROVIDER, periodStart, periodEnd }),
        asAdmin('post', '/admin/payouts')
          .set('Idempotency-Key', 'concurrent-2')
          .send({ providerId: PROVIDER, periodStart, periodEnd }),
      ]);
      const statuses = [r1.status, r2.status].sort();
      expect(statuses).toEqual([201, 409]);

      const payoutA = (r1.status === 201 ? r1.body.data : r2.body.data) as PayoutDto;
      const onlineAllocA = await prisma.paymentAllocation.findFirstOrThrow({
        where: { providerId: PROVIDER, payment: { method: 'CARD' } },
      });
      // Netted = online providerNetMinor - PAY_AT_VENUE commissionMinor (5000)
      expect(payoutA.amountMinor).toBe(onlineAllocA.providerNetMinor - 5_000);

      // PROVIDER_B can still draft its own share of the multi-provider CARD payment
      const payoutB = (
        await asAdmin('post', '/admin/payouts')
          .set('Idempotency-Key', 'prov-b-1')
          .send({ providerId: PROVIDER_B, periodStart, periodEnd })
          .expect(201)
      ).body.data as PayoutDto;
      expect(payoutB.itemCount).toBe(1);
    },
    TIMEOUT,
  );

  it(
    'scopes provider earnings and payouts by membership and blocks cross-provider access',
    async () => {
      const providerUser = '74000000-0000-4000-8000-000000000099';
      await prisma.user.create({
        data: {
          id: providerUser,
          username: 'fin_prov',
          name: 'Finance Provider User',
          email: 'fin.prov@test.example',
          role: 'PROVIDER',
        },
      });
      await prisma.providerMember.create({
        data: { providerId: PROVIDER, userId: providerUser, role: 'OWNER' },
      });
      await prisma.provider.create({
        data: {
          id: PROVIDER_B,
          publicId: 'PRV-PAY19B',
          name: 'Other Provider',
          destinationId: TEST_DESTINATION,
        },
      });

      const startsAt = dhakaHourToUtc(dhakaDateKey(new Date(Date.now() + 86_400_000)), 12);
      await bookThroughCheckout(
        app,
        TEST_USERS.tourist,
        'sunbed',
        { items: [{ sunbedId: TEST_BEDS.kol001, startsAt: startsAt.toISOString(), hours: 1 }] },
        { method: 'BKASH' },
      ).expect(201);

      // Tourist gets 403
      await http().get(`${API}/provider/earnings`).set(auth(TEST_USERS.tourist)).expect(403);
      await http().get(`${API}/provider/payouts`).set(auth(TEST_USERS.tourist)).expect(403);

      // Provider sees own earnings
      const earnings = (
        await http().get(`${API}/provider/earnings`).set(auth(providerUser)).expect(200)
      ).body.data as ProviderEarningsDto;
      expect(earnings.provider.id).toBe(PROVIDER);
      expect(earnings.items).toHaveLength(1);
      expect(earnings.items[0]!.paymentProvider).toBe('SANDBOX');
      expect(earnings.payableMinor).toBe(earnings.netEarnedMinor);

      // Provider requesting another providerId gets 404
      await http()
        .get(`${API}/provider/earnings?providerId=${PROVIDER_B}`)
        .set(auth(providerUser))
        .expect(404);
      await http()
        .get(`${API}/provider/payouts?providerId=${PROVIDER_B}`)
        .set(auth(providerUser))
        .expect(404);

      // Admin can inspect any providerId
      const adminEarnings = (
        await asAdmin('get', `/provider/earnings?providerId=${PROVIDER}`).expect(200)
      ).body.data as ProviderEarningsDto;
      expect(adminEarnings.provider.id).toBe(PROVIDER);

      const payouts = (
        await http().get(`${API}/provider/payouts`).set(auth(providerUser)).expect(200)
      ).body.data as PayoutDto[];
      expect(payouts).toEqual([]);
    },
    TIMEOUT,
  );
});
