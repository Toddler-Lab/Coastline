import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import {
  ErrorCode,
  PAYMENT_FAILED_MESSAGE,
  type BeachPointDetail,
  type HotelDetailDto,
  type TableAvailabilityDto,
} from '@coastline/api-contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TEST_BEDS,
  TEST_USERS,
  auth,
  createTestApp,
  testDbReady,
} from '../../common/testing/integration-fixture';
import { type BookingResponse, bookThroughCheckout } from '../../common/testing/checkout-booking';
import { dhakaDateKey, dhakaHourToUtc } from '../../common/time/dhaka';
import { reseedTestDatabase } from '../catalogue/testing/test-database';
import { CheckoutSessionService } from '../checkout/checkout-session.service';
import {
  FOOD_IDS,
  createSunbedBooking,
  seedDeliveryVenues,
} from '../dining/delivery/testing/delivery-fixture';
import {
  RES_TABLES,
  RES_VENUES,
  dayKey as resDayKey,
  dhakaAt,
  seedReservationVenues,
} from '../dining/reservations/testing/reservation-fixtures';
import { DecliningPaymentProvider } from './testing/declining-payment.provider';

const describeDb = testDbReady() ? describe : describe.skip;
const API = '/api/v1';
const TIMEOUT = 30_000;

function day(offset: number): string {
  return new Date(Date.parse(`${dhakaDateKey()}T00:00:00.000Z`) + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/**
 * A declined checkout payment takes nothing: 422 PAYMENT_FAILED with the "not
 * charged" message, no payment row, no ledger entry and no paid audit event.
 * The booking stays held, as checkout promises, and the hold releases its
 * inventory when it expires.
 */
describeDb('declined payments', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const provider = new DecliningPaymentProvider();

  beforeAll(async () => {
    app = await createTestApp({ paymentProvider: provider });
    prisma = app.get(PrismaService);
  }, TIMEOUT);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);
    provider.charges.length = 0;
  }, TIMEOUT);

  afterAll(async () => {
    await app?.close();
  }, TIMEOUT);

  const http = () => request(app.getHttpServer());

  function expectPaymentFailed(res: BookingResponse): void {
    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({
      code: ErrorCode.PAYMENT_FAILED,
      message: PAYMENT_FAILED_MESSAGE,
      details: null,
    });
    expect(provider.charges).toHaveLength(1);
    expect(res.checkout?.status).toBe('PENDING_PAYMENT');
  }

  async function expectNothingCharged(heldAction: string): Promise<void> {
    expect(await prisma.payment.count()).toBe(0);
    expect(await prisma.paymentAllocation.count()).toBe(0);
    expect(await prisma.ledgerEntry.count()).toBe(0);
    const actions = (await prisma.auditEvent.findMany()).map((event) => event.action);
    expect(actions).toEqual([heldAction]);
  }

  /** Runs the expiry sweep as if the 10-minute hold had passed. */
  const expireHeld = () =>
    app.get(CheckoutSessionService).expireHolds(new Date(Date.now() + 11 * 60_000));

  it('sunbed order: held, not charged, beds free again when the hold expires', async () => {
    const date = day(1);
    const startsAt = dhakaHourToUtc(date, 10).toISOString();
    const res = await bookThroughCheckout(
      app,
      TEST_USERS.tourist,
      'sunbed',
      {
        items: [
          { sunbedId: TEST_BEDS.kol001, startsAt, hours: 2 },
          { sunbedId: TEST_BEDS.kol002, startsAt, hours: 2 },
        ],
      },
      { method: 'BKASH' },
    );
    expectPaymentFailed(res);
    expect(provider.charges[0]).toMatchObject({ amountMinor: 40000, method: 'BKASH' });
    await expectNothingCharged('order.held');

    expect(await expireHeld()).toBe(1);
    expect((await prisma.order.findFirstOrThrow()).status).toBe('EXPIRED');
    const detail = (await http().get(`${API}/beach-points/KOL?date=${date}`).expect(200)).body
      .data as BeachPointDetail;
    for (const id of [TEST_BEDS.kol001, TEST_BEDS.kol002]) {
      expect(detail.sunbeds.find((bed) => bed.id === id)?.bookedSlots).toEqual([]);
    }
  });

  it('hotel booking: held, not charged, rooms available again when the hold expires', async () => {
    const hotel = (await http().get(`${API}/hotels/sayeman-beach-resort`).expect(200)).body
      .data as HotelDetailDto;
    const res = await bookThroughCheckout(
      app,
      TEST_USERS.tourist,
      'stay',
      {
        hotelId: hotel.id,
        roomTypeId: hotel.roomTypes[0].id,
        checkInDate: day(3),
        checkOutDate: day(5),
        guestsCount: 2,
      },
      { method: 'CARD' },
    );
    expectPaymentFailed(res);
    await expectNothingCharged('order.held');

    expect(await expireHeld()).toBe(1);
    expect(await prisma.hotelRoomNight.count({ where: { isActive: true } })).toBe(0);
    const after = (
      await http()
        .get(`${API}/hotels/sayeman-beach-resort?checkInDate=${day(3)}&checkOutDate=${day(5)}`)
        .expect(200)
    ).body.data as HotelDetailDto;
    expect(after.roomTypes[0].availableRooms).toBe(hotel.roomTypes[0].availableRooms);
  });

  it('table reservation with a deposit: held, not charged, table-hours free after expiry', async () => {
    await seedReservationVenues(prisma);
    const res = await bookThroughCheckout(
      app,
      TEST_USERS.tourist,
      'table',
      {
        tableId: RES_TABLES.mainT1.id,
        startsAt: dhakaAt(2, 12),
        hours: 2,
        partySize: 3,
      },
      { method: 'NAGAD' },
    );
    expectPaymentFailed(res);
    await expectNothingCharged('reservation.held');

    expect(await expireHeld()).toBe(1);
    const availability = (
      await http()
        .get(`${API}/dining/venues/${RES_VENUES.main.code}/availability?date=${resDayKey(2)}`)
        .expect(200)
    ).body.data as TableAvailabilityDto;
    const table = availability.tables.find((t) => t.id === RES_TABLES.mainT1.id)!;
    expect(table.slots.every((slot) => slot.available)).toBe(true);
  });

  it('food order: held away from the kitchen, not charged, the sunbed booking untouched', async () => {
    await seedDeliveryVenues(prisma);
    const bed = await createSunbedBooking(prisma, { touristId: TEST_USERS.tourist });
    const res = await bookThroughCheckout(
      app,
      TEST_USERS.tourist,
      'food',
      {
        orderItemId: bed.orderItemId,
        venueId: FOOD_IDS.kolVenue,
        lines: [{ menuItemId: FOOD_IDS.kolTea, quantity: 2 }],
      },
      { method: 'BKASH' },
    );
    expectPaymentFailed(res);
    await expectNothingCharged('food_order.held');
    expect((await prisma.foodOrder.findFirstOrThrow()).status).toBe('PENDING_PAYMENT');

    expect(await expireHeld()).toBe(1);
    expect((await prisma.foodOrder.findFirstOrThrow()).status).toBe('EXPIRED');
    const item = await prisma.orderItem.findUniqueOrThrow({ where: { id: bed.orderItemId } });
    expect(item.status).toBe('RESERVED');
  });
});
