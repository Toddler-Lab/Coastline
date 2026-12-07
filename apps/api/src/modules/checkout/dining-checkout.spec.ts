import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type { AdminFoodOrderDto, CheckoutDto } from '@coastline/api-contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TEST_USERS,
  auth,
  createTestApp,
  testDbReady,
} from '../../common/testing/integration-fixture';
import { bookThroughCheckout } from '../../common/testing/checkout-booking';
import { dhakaDateKey, dhakaHourToUtc } from '../../common/time/dhaka';
import { reseedTestDatabase } from '../catalogue/testing/test-database';
import {
  FOOD_IDS,
  createSunbedBooking,
  seedDeliveryVenues,
} from '../dining/delivery/testing/delivery-fixture';
import {
  MAIN_DEPOSIT_MINOR,
  RES_TABLES,
  seedReservationVenues,
} from '../dining/reservations/testing/reservation-fixtures';
import { CheckoutSessionService } from './checkout-session.service';

const describeDb = testDbReady() ? describe : describe.skip;
const API = '/api/v1';
const TIMEOUT = 30_000;

function dayKey(offset: number): string {
  return new Date(Date.parse(`${dhakaDateKey()}T00:00:00.000Z`) + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

describeDb('checkout for tables (deposit) and food orders (WP-10)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let bedId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, TIMEOUT);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);
    await seedReservationVenues(prisma);
    await seedDeliveryVenues(prisma);
    bedId = (await createSunbedBooking(prisma, { touristId: TEST_USERS.tourist })).orderItemId;
  }, TIMEOUT);

  afterAll(async () => {
    await app?.close();
  }, TIMEOUT);

  const http = () => request(app.getHttpServer());
  const tableRequest = (tableId: string = RES_TABLES.mainT1.id) => ({
    tableId,
    startsAt: dhakaHourToUtc(dayKey(2), 12).toISOString(),
    hours: 2,
    partySize: 3,
  });
  const hold = (kind: 'table' | 'food', body: object, user: string = TEST_USERS.tourist) =>
    http().post(`${API}/checkout`).set(auth(user)).send({ kind, request: body });
  const foodRequest = () => ({
    orderItemId: bedId,
    venueId: FOOD_IDS.kolVenue,
    lines: [{ menuItemId: FOOD_IDS.kolTea, quantity: 2 }],
  });
  const payAndApprove = async (ref: string) => {
    const step = (
      (
        await http()
          .post(`${API}/checkout/${ref}/pay`)
          .set(auth(TEST_USERS.tourist))
          .send({ method: 'NAGAD' })
          .expect(200)
      ).body.data as CheckoutDto
    ).gateway!;
    return (
      await http()
        .post(`${API}/payments/sandbox/${step.externalRef}/approve`)
        .set(auth(TEST_USERS.tourist))
        .expect(200)
    ).body.data as CheckoutDto;
  };
  const directReserve = (user: string) =>
    bookThroughCheckout(app, user, 'table', { ...tableRequest() }, { method: 'CARD' });

  it(
    'holds a table while its deposit is paid, then confirms it',
    async () => {
      const held = (await hold('table', tableRequest()).expect(201)).body.data as CheckoutDto;
      expect(held).toMatchObject({
        kind: 'table',
        status: 'PENDING_PAYMENT',
        totalMinor: MAIN_DEPOSIT_MINOR,
        payments: [],
      });
      expect(held.ref).toMatch(/^RS-/);

      // The table is taken while held, and the hold is in no list.
      await directReserve(TEST_USERS.otherTourist).expect(409);
      const mine = await http()
        .get(`${API}/dining/reservations/me`)
        .set(auth(TEST_USERS.tourist))
        .expect(200);
      expect(mine.body.data.reservations).toEqual([]);

      const done = await payAndApprove(held.ref);
      expect(done.status).toBe('CONFIRMED');
      const payment = await prisma.payment.findFirstOrThrow({
        where: { reservation: { publicRef: held.ref } },
        include: { allocations: true },
      });
      expect(payment).toMatchObject({ status: 'SUCCEEDED', amountMinor: MAIN_DEPOSIT_MINOR });
      expect(payment.allocations.map((a) => a.listingType)).toEqual(['DINING']);
      expect(await prisma.auditEvent.count({ where: { action: 'reservation.paid' } })).toBe(1);

      const after = await http()
        .get(`${API}/dining/reservations/me`)
        .set(auth(TEST_USERS.tourist))
        .expect(200);
      expect(after.body.data.reservations.map((r: { publicRef: string }) => r.publicRef)).toEqual([
        held.ref,
      ]);
    },
    TIMEOUT,
  );

  it(
    'confirms a table without a deposit at once, with nothing to pay',
    async () => {
      const done = (await hold('table', tableRequest(RES_TABLES.freeT1.id)).expect(201)).body
        .data as CheckoutDto;
      expect(done).toMatchObject({ status: 'CONFIRMED', totalMinor: 0, holdExpiresAt: null });
      await http()
        .post(`${API}/checkout/${done.ref}/pay`)
        .set(auth(TEST_USERS.tourist))
        .send({ method: 'BKASH' })
        .expect(200);
      expect(await prisma.payment.count()).toBe(0);
    },
    TIMEOUT,
  );

  it(
    'releases an unpaid table hold once',
    async () => {
      const held = (await hold('table', tableRequest()).expect(201)).body.data as CheckoutDto;
      await prisma.tableReservation.update({
        where: { publicRef: held.ref },
        data: { holdExpiresAt: new Date(Date.now() - 1000) },
      });
      const sessions = app.get(CheckoutSessionService);
      expect(await sessions.expireHolds()).toBe(1);
      expect(await sessions.expireHolds()).toBe(0);
      expect(
        (await prisma.tableReservation.findUniqueOrThrow({ where: { publicRef: held.ref } }))
          .status,
      ).toBe('EXPIRED');
      expect(
        await prisma.auditEvent.count({
          where: { action: 'reservation.expired', entityType: 'table_reservation' },
        }),
      ).toBe(1);
      await directReserve(TEST_USERS.otherTourist).expect(201);
    },
    TIMEOUT,
  );

  it(
    'keeps a held food order from the kitchen until it is paid',
    async () => {
      const held = (await hold('food', foodRequest()).expect(201)).body.data as CheckoutDto;
      expect(held).toMatchObject({ kind: 'food', status: 'PENDING_PAYMENT' });
      expect(held.ref).toMatch(/^FO-/);
      expect(held.totalMinor).toBe(held.lines.reduce((sum, line) => sum + line.amountMinor, 0));

      const kitchen = () =>
        http()
          .get(`${API}/admin/dining/food-orders`)
          .set(auth(TEST_USERS.admin))
          .expect(200)
          .then((res) => res.body.data as AdminFoodOrderDto[]);
      expect(await kitchen()).toEqual([]);
      const mine = await http()
        .get(`${API}/dining/food-orders/me`)
        .set(auth(TEST_USERS.tourist))
        .expect(200);
      expect(mine.body.data.orders).toEqual([]);

      // The kitchen cannot move a hold, or set a checkout state itself.
      await http()
        .post(`${API}/admin/dining/food-orders/${held.ref}/status`)
        .set(auth(TEST_USERS.admin))
        .send({ status: 'PREPARING' })
        .expect((res) => expect([404, 409]).toContain(res.status));
      await http()
        .post(`${API}/admin/dining/food-orders/${held.ref}/status`)
        .set(auth(TEST_USERS.admin))
        .send({ status: 'EXPIRED' })
        .expect(400);

      const heldAt = (await prisma.foodOrder.findUniqueOrThrow({ where: { publicRef: held.ref } }))
        .placedAt;
      await new Promise((resolve) => setTimeout(resolve, 20));
      const done = await payAndApprove(held.ref);
      expect(done.status).toBe('CONFIRMED');

      const row = await prisma.foodOrder.findUniqueOrThrow({ where: { publicRef: held.ref } });
      expect(row.status).toBe('PLACED');
      expect(row.placedAt.getTime()).toBeGreaterThan(heldAt.getTime());
      expect((await kitchen()).map((order) => order.publicRef)).toEqual([held.ref]);
      expect(await prisma.auditEvent.count({ where: { action: 'food_order.paid' } })).toBe(1);
    },
    TIMEOUT,
  );

  it(
    'expires an unpaid food order without it ever reaching the kitchen',
    async () => {
      const held = (await hold('food', foodRequest()).expect(201)).body.data as CheckoutDto;
      const step = (
        (
          await http()
            .post(`${API}/checkout/${held.ref}/pay`)
            .set(auth(TEST_USERS.tourist))
            .send({ method: 'BKASH' })
            .expect(200)
        ).body.data as CheckoutDto
      ).gateway!;
      await prisma.foodOrder.update({
        where: { publicRef: held.ref },
        data: { holdExpiresAt: new Date(Date.now() - 1000) },
      });
      expect(await app.get(CheckoutSessionService).expireHolds()).toBe(1);

      await http()
        .post(`${API}/payments/sandbox/${step.externalRef}/approve`)
        .set(auth(TEST_USERS.tourist))
        .expect(409);
      const row = await prisma.foodOrder.findUniqueOrThrow({
        where: { publicRef: held.ref },
        include: { payments: true },
      });
      expect(row.status).toBe('EXPIRED');
      expect(row.payments.map((p) => p.status)).toEqual(['FAILED']);
      expect(await prisma.ledgerEntry.count()).toBe(0);
    },
    TIMEOUT,
  );

  it(
    'refuses a food order for someone else’s sunbed',
    async () => {
      await hold('food', foodRequest(), TEST_USERS.otherTourist).expect((res) =>
        expect([404, 422]).toContain(res.status),
      );
      expect(await prisma.foodOrder.count()).toBe(0);
    },
    TIMEOUT,
  );
});
