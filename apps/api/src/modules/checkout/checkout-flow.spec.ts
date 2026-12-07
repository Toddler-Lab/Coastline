import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type { CheckoutDto, OrderDto } from '@coastline/api-contracts';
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
import { DecliningPaymentProvider } from '../payments/testing/declining-payment.provider';
import { CheckoutSessionService } from './checkout-session.service';

const describeDb = testDbReady() ? describe : describe.skip;
const API = '/api/v1';
const TIMEOUT = 30_000;

function dayKey(offset: number): string {
  return new Date(Date.parse(`${dhakaDateKey()}T00:00:00.000Z`) + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

describeDb('checkout: hold, gateway, confirm, expire (WP-10)', () => {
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
  const sunbedRequest = (bed: string = TEST_BEDS.kol001) => ({
    items: [{ sunbedId: bed, startsAt: startsAt(), hours: 2 }],
  });
  const hold = (user: string = TEST_USERS.tourist, bed?: string) =>
    http()
      .post(`${API}/checkout`)
      .set(auth(user))
      .send({ kind: 'sunbed', request: sunbedRequest(bed) });
  const pay = (ref: string, method: string, user: string = TEST_USERS.tourist) =>
    http().post(`${API}/checkout/${ref}/pay`).set(auth(user)).send({ method });
  const gateway = (
    externalRef: string,
    outcome: 'approve' | 'decline',
    user: string = TEST_USERS.tourist,
  ) => http().post(`${API}/payments/sandbox/${externalRef}/${outcome}`).set(auth(user));
  const bookDirect = (user: string) =>
    bookThroughCheckout(app, user, 'sunbed', { ...sunbedRequest() }, { method: 'CARD' });

  it(
    'holds the bed without charging, and keeps the hold out of every list',
    async () => {
      const res = await hold().expect(201);
      const checkout = res.body.data as CheckoutDto;
      expect(checkout).toMatchObject({
        kind: 'sunbed',
        status: 'PENDING_PAYMENT',
        payments: [],
        gateway: null,
      });
      const holdMs = Date.parse(checkout.holdExpiresAt!) - Date.now();
      expect(holdMs).toBeGreaterThan(9 * 60_000);
      expect(holdMs).toBeLessThanOrEqual(10 * 60_000);
      expect(checkout.totalMinor).toBe(checkout.lines.reduce((sum, l) => sum + l.amountMinor, 0));
      expect(checkout.methods.map((m) => m.code)).toEqual(['BKASH', 'NAGAD', 'CARD']);

      // The bed is taken for everyone else while held.
      await bookDirect(TEST_USERS.otherTourist).expect(409);

      expect(
        (await http().get(`${API}/orders/me`).set(auth(TEST_USERS.tourist))).body.data,
      ).toEqual([]);
      expect(
        (
          await http()
            .get(`${API}/admin/orders?date=${dayKey(1)}`)
            .set(auth(TEST_USERS.admin))
            .expect(200)
        ).body.data.orders,
      ).toEqual([]);
      expect(await prisma.payment.count()).toBe(0);
      expect(await prisma.ledgerEntry.count()).toBe(0);
    },
    TIMEOUT,
  );

  it(
    'confirms exactly once on approval and posts commission',
    async () => {
      const { ref } = (await hold().expect(201)).body.data as CheckoutDto;
      const started = (await pay(ref, 'BKASH').expect(200)).body.data as CheckoutDto;
      expect(started.gateway).toMatchObject({
        provider: 'SANDBOX',
        method: 'BKASH',
        amountMinor: started.totalMinor,
      });
      const externalRef = started.gateway!.externalRef;
      expect(await prisma.payment.findFirst({ where: { externalRef } })).toMatchObject({
        status: 'PENDING',
        commissionMinor: null,
      });
      expect(await prisma.ledgerEntry.count()).toBe(0);

      // Paying again with the same method resumes the same gateway step.
      const resumed = (await pay(ref, 'BKASH').expect(200)).body.data as CheckoutDto;
      expect(resumed.gateway!.externalRef).toBe(externalRef);

      const [first, second] = await Promise.all([
        gateway(externalRef, 'approve'),
        gateway(externalRef, 'approve'),
      ]);
      expect([first.status, second.status]).toEqual([200, 200]);
      const done = first.body.data as CheckoutDto;
      expect(done).toMatchObject({ status: 'CONFIRMED', holdExpiresAt: null, gateway: null });

      const payments = await prisma.payment.findMany({ where: { externalRef } });
      expect(payments).toHaveLength(1);
      expect(payments[0]).toMatchObject({ status: 'SUCCEEDED' });
      expect(payments[0]!.commissionMinor).not.toBeNull();
      expect(await prisma.ledgerEntry.count()).toBe(1);
      expect(
        await prisma.auditEvent.count({ where: { action: 'order.paid', entityType: 'order' } }),
      ).toBe(1);

      const mine = (await http().get(`${API}/orders/me`).set(auth(TEST_USERS.tourist))).body
        .data as OrderDto[];
      expect(mine.map((order) => order.publicRef)).toEqual([ref]);
      expect(mine[0]!.ticket).not.toBeNull();

      // Paying a confirmed checkout changes nothing.
      await pay(ref, 'CARD').expect(200);
      expect(await prisma.payment.count()).toBe(1);
    },
    TIMEOUT,
  );

  it(
    'keeps the hold after a decline and lets the tourist pay again',
    async () => {
      const { ref } = (await hold().expect(201)).body.data as CheckoutDto;
      const first = ((await pay(ref, 'NAGAD').expect(200)).body.data as CheckoutDto).gateway!;
      const declined = (await gateway(first.externalRef, 'decline').expect(200)).body
        .data as CheckoutDto;
      expect(declined).toMatchObject({ status: 'PENDING_PAYMENT', gateway: null });
      expect(declined.payments.map((p) => p.status)).toEqual(['FAILED']);

      // Switching method replaces an open charge rather than opening a second.
      const second = ((await pay(ref, 'BKASH').expect(200)).body.data as CheckoutDto).gateway!;
      const third = ((await pay(ref, 'CARD').expect(200)).body.data as CheckoutDto).gateway!;
      expect(new Set([first.externalRef, second.externalRef, third.externalRef]).size).toBe(3);
      expect(await prisma.payment.count({ where: { status: 'PENDING' } })).toBe(1);

      // A replaced charge can no longer be approved.
      await gateway(second.externalRef, 'approve').expect(200);
      expect((await prisma.order.findFirstOrThrow({ where: { publicRef: ref } })).status).toBe(
        'PENDING_PAYMENT',
      );
      const done = (await gateway(third.externalRef, 'approve').expect(200)).body
        .data as CheckoutDto;
      expect(done.status).toBe('CONFIRMED');
      expect(done.payments.map((p) => p.status)).toEqual(['FAILED', 'FAILED', 'SUCCEEDED']);
      expect(await prisma.ledgerEntry.count()).toBe(1);

      // The order receipt lists the same payments in the order they happened.
      const receipt = (
        await http().get(`${API}/orders/${ref}`).set(auth(TEST_USERS.tourist)).expect(200)
      ).body.data as OrderDto;
      expect(receipt.payments.map((p) => p.status)).toEqual(['FAILED', 'FAILED', 'SUCCEEDED']);
    },
    TIMEOUT,
  );

  it(
    'expires an unpaid hold once, releases the bed and takes no late payment',
    async () => {
      const { ref } = (await hold().expect(201)).body.data as CheckoutDto;
      const open = ((await pay(ref, 'CARD').expect(200)).body.data as CheckoutDto).gateway!;
      await prisma.order.update({
        where: { publicRef: ref },
        data: { holdExpiresAt: new Date(Date.now() - 1000) },
      });

      // Before the sweep: the hold has ended, so neither pay nor approve takes money.
      await pay(ref, 'BKASH').expect(409);
      await gateway(open.externalRef, 'approve').expect(409);
      expect(await prisma.payment.count({ where: { status: 'SUCCEEDED' } })).toBe(0);

      const sessions = app.get(CheckoutSessionService);
      expect(await sessions.expireHolds()).toBe(1);
      expect(await sessions.expireHolds()).toBe(0);

      const order = await prisma.order.findFirstOrThrow({
        where: { publicRef: ref },
        include: { items: true },
      });
      expect(order.status).toBe('EXPIRED');
      expect(order.items.map((item) => item.status)).toEqual(['CANCELLED']);
      expect(await prisma.bookingSlot.count({ where: { isActive: true } })).toBe(0);
      expect(await prisma.payment.count({ where: { status: 'PENDING' } })).toBe(0);
      expect(await prisma.ledgerEntry.count()).toBe(0);
      expect(await prisma.auditEvent.count({ where: { action: 'order.expired' } })).toBe(1);

      // The bed is free again.
      await bookDirect(TEST_USERS.otherTourist).expect(201);
    },
    TIMEOUT,
  );

  it(
    'holds and confirms a stay',
    async () => {
      const hotel = await prisma.hotel.findUniqueOrThrow({
        where: { slug: 'sayeman-beach-resort' },
        include: { roomTypes: true },
      });
      const created = (
        await http()
          .post(`${API}/checkout`)
          .set(auth(TEST_USERS.tourist))
          .send({
            kind: 'stay',
            request: {
              hotelId: hotel.id,
              roomTypeId: hotel.roomTypes[0]!.id,
              checkInDate: dayKey(2),
              checkOutDate: dayKey(4),
              guestsCount: 2,
            },
          })
          .expect(201)
      ).body.data as CheckoutDto;
      expect(created).toMatchObject({ kind: 'stay', status: 'PENDING_PAYMENT' });
      expect(created.totalMinor).toBe(2 * 1250000);
      expect(await prisma.hotelRoomNight.count({ where: { isActive: true } })).toBe(2);

      const step = ((await pay(created.ref, 'CARD').expect(200)).body.data as CheckoutDto).gateway!;
      const done = (await gateway(step.externalRef, 'approve').expect(200)).body
        .data as CheckoutDto;
      expect(done.status).toBe('CONFIRMED');
      const allocation = await prisma.paymentAllocation.findFirstOrThrow();
      expect(allocation.listingType).toBe('STAY');
    },
    TIMEOUT,
  );

  it(
    'keeps checkouts to their owner and refuses bad input',
    async () => {
      const { ref } = (await hold().expect(201)).body.data as CheckoutDto;
      const step = ((await pay(ref, 'BKASH').expect(200)).body.data as CheckoutDto).gateway!;

      await http().get(`${API}/checkout/${ref}`).set(auth(TEST_USERS.otherTourist)).expect(404);
      await pay(ref, 'BKASH', TEST_USERS.otherTourist).expect(404);
      await gateway(step.externalRef, 'approve', TEST_USERS.otherTourist).expect(404);
      await http().get(`${API}/checkout/${ref}`).set(auth(TEST_USERS.admin)).expect(403);

      await pay(ref, 'MOCK').expect(400);
      await pay(ref, 'BKASH').send({ method: 'BKASH', amountMinor: 1 }).expect(400);
      await http()
        .post(`${API}/checkout`)
        .set(auth(TEST_USERS.tourist))
        .send({
          kind: 'sunbed',
          request: { ...sunbedRequest(TEST_BEDS.kol002), paymentMethod: 'CARD' },
        })
        .expect(400);
      await http()
        .post(`${API}/checkout`)
        .set(auth(TEST_USERS.tourist))
        .send({ kind: 'table', request: {} })
        .expect(400);
      await http()
        .post(`${API}/checkout`)
        .set(auth(TEST_USERS.tourist))
        .send({ kind: 'sunbed', request: { items: [] } })
        .expect(400);
      expect((await prisma.order.findFirstOrThrow({ where: { publicRef: ref } })).status).toBe(
        'PENDING_PAYMENT',
      );
    },
    TIMEOUT,
  );

  it(
    'replays a retried hold instead of holding twice',
    async () => {
      const key = 'checkout-hold-retry-1';
      const first = await hold().set('Idempotency-Key', key).expect(201);
      const again = await hold().set('Idempotency-Key', key).expect(201);
      expect(again.body.data.ref).toBe(first.body.data.ref);
      expect(await prisma.order.count()).toBe(1);
    },
    TIMEOUT,
  );
});

describeDb('checkout with a gateway that refuses to start', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp({ paymentProvider: new DecliningPaymentProvider() });
    prisma = app.get(PrismaService);
  }, TIMEOUT);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);
  }, TIMEOUT);

  afterAll(async () => {
    await app?.close();
  }, TIMEOUT);

  it(
    'answers PAYMENT_FAILED, records nothing and keeps the hold',
    async () => {
      const server = app.getHttpServer();
      const startsAt = dhakaHourToUtc(dayKey(1), 12).toISOString();
      const { ref } = (
        await request(server)
          .post(`${API}/checkout`)
          .set(auth(TEST_USERS.tourist))
          .send({
            kind: 'sunbed',
            request: { items: [{ sunbedId: TEST_BEDS.kol003, startsAt, hours: 1 }] },
          })
          .expect(201)
      ).body.data as CheckoutDto;
      const res = await request(server)
        .post(`${API}/checkout/${ref}/pay`)
        .set(auth(TEST_USERS.tourist))
        .send({ method: 'BKASH' })
        .expect(422);
      expect(res.body.error.code).toBe('PAYMENT_FAILED');
      expect(await prisma.payment.count()).toBe(0);
      expect((await prisma.order.findFirstOrThrow({ where: { publicRef: ref } })).status).toBe(
        'PENDING_PAYMENT',
      );
    },
    TIMEOUT,
  );
});
