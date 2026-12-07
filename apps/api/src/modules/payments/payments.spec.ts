import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type {
  CheckoutDto,
  OrderDto,
  PaymentDto,
  PaymentMethod,
  PaymentMethodDto,
} from '@coastline/api-contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TEST_BEDS,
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

function dayKey(offset: number): string {
  return new Date(Date.parse(`${dhakaDateKey()}T00:00:00.000Z`) + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/** Every field a payment may expose; anything else (a credential above all) is a leak. */
const PAYMENT_FIELDS = [
  'amountMinor',
  'createdAt',
  'currency',
  'externalRef',
  'id',
  'method',
  'provider',
  'purpose',
  'status',
  'type',
].sort();

describeDb('payments (sandbox adapter)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, TIMEOUT);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);
  }, TIMEOUT);

  afterAll(async () => {
    await app?.close();
  }, TIMEOUT);

  const http = () => request(app.getHttpServer());
  const startsAt = () => dhakaHourToUtc(dayKey(1), 10).toISOString();
  const sunbedRequest = () => ({
    items: [{ sunbedId: TEST_BEDS.kol001, startsAt: startsAt(), hours: 2 }],
  });
  const book = (method: PaymentMethod) =>
    bookThroughCheckout(app, TEST_USERS.tourist, 'sunbed', sunbedRequest(), { method });
  const hold = (request: object) =>
    http().post(`${API}/checkout`).set(auth(TEST_USERS.tourist)).send({ kind: 'sunbed', request });

  it('GET /payments/methods lists the checkout methods without signing in', async () => {
    const res = await http().get(`${API}/payments/methods`).expect(200);
    expect(res.body).toEqual({
      data: [
        { code: 'BKASH', label: 'bKash' },
        { code: 'NAGAD', label: 'Nagad' },
        { code: 'CARD', label: 'Card' },
      ] satisfies PaymentMethodDto[],
    });
  });

  it.each(['BKASH', 'NAGAD', 'CARD'] as const)(
    'records a %s charge with the server-chosen provider',
    async (method) => {
      const order = (await book(method).expect(201)).body.data as OrderDto;
      expect(order.payments).toHaveLength(1);
      const payment = order.payments[0];
      expect(payment).toMatchObject({
        type: 'CHARGE',
        provider: 'SANDBOX',
        method,
        status: 'SUCCEEDED',
        amountMinor: order.totalMinor,
        externalRef: `SBX-${order.publicRef}-P1`,
      });
      expect(Object.keys(payment).sort()).toEqual(PAYMENT_FIELDS);

      const row = await prisma.payment.findFirstOrThrow({ where: { orderId: order.id } });
      expect(row).toMatchObject({
        provider: 'SANDBOX',
        method,
        status: 'SUCCEEDED',
        purpose: 'FULL',
      });
      expect(payment.purpose).toBe('FULL');
    },
  );

  it('takes no method, provider or credential with the booking, only a real method at pay', async () => {
    // The hold never carries payment details: the method is chosen when paying.
    await hold({ ...sunbedRequest(), paymentMethod: 'BKASH' }).expect(400);
    await hold({ ...sunbedRequest(), provider: 'SANDBOX' }).expect(400);
    for (const field of ['cardNumber', 'cvv', 'pin', 'otp']) {
      await hold({ ...sunbedRequest(), [field]: '4111111111111111' }).expect(400);
    }
    expect(await prisma.order.count()).toBe(0);

    const { ref } = (await hold(sunbedRequest()).expect(201)).body.data as CheckoutDto;
    const pay = (body: object) =>
      http().post(`${API}/checkout/${ref}/pay`).set(auth(TEST_USERS.tourist)).send(body);
    await pay({ method: 'MOCK' }).expect(400);
    await pay({ method: 'PAYPAL' }).expect(400);
    await pay({ method: 'BKASH', provider: 'SANDBOX' }).expect(400);
    for (const field of ['cardNumber', 'cvv', 'pin', 'otp']) {
      await pay({ method: 'CARD', [field]: '4111111111111111' }).expect(400);
    }
    expect(await prisma.payment.count()).toBe(0);
  });

  it('refunds by reversal to the charged method on cancellation', async () => {
    const order = (await book('NAGAD').expect(201)).body.data as OrderDto;
    const cancelled = (
      await http()
        .post(`${API}/orders/${order.publicRef}/cancel`)
        .set(auth(TEST_USERS.tourist))
        .send({})
        .expect(201)
    ).body.data as OrderDto;

    const refund = cancelled.payments.find((p: PaymentDto) => p.type === 'REFUND');
    expect(refund).toMatchObject({
      provider: 'SANDBOX',
      method: 'NAGAD',
      status: 'SUCCEEDED',
      amountMinor: order.totalMinor,
    });
    expect(refund?.externalRef).toMatch(new RegExp(`^SBX-REFUND-${order.publicRef}-\\d+$`));
    // The original charge is never edited.
    expect(cancelled.payments.find((p) => p.type === 'CHARGE')).toEqual(order.payments[0]);
  });
});
