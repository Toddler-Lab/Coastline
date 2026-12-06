import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type { CheckoutDto, OfferingBookingDto } from '@coastline/api-contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TEST_USERS,
  auth,
  createTestApp,
  testDbReady,
} from '../../common/testing/integration-fixture';
import { reseedTestDatabase } from '../catalogue/testing/test-database';
import { CheckoutSessionService } from '../checkout/checkout-session.service';
import { OfferingSlotGeneratorService } from './offering-slot-generator.service';

const describeDb = testDbReady() ? describe : describe.skip;
const API = '/api/v1';
const TIMEOUT = 30_000;

describeDb('offerings engine: checkout, race, expiry, cancel policy, slot job (WP-14)', () => {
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

  async function seedListingWithSlot(opts?: {
    capacity?: number;
    booked?: number;
    startsAt?: Date;
    freeUntilHours?: number;
    lateRefundPercent?: number;
    priceMinor?: number;
  }) {
    const dest = await prisma.destination.findFirstOrThrow({ where: { isActive: true } });
    const provider = await prisma.provider.create({
      data: {
        publicId: `PRV-TST-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        name: 'Test Boat Operator',
        destinationId: dest.id,
        status: 'APPROVED',
      },
    });
    await prisma.providerServiceType.create({
      data: { providerId: provider.id, listingType: 'BOAT', status: 'APPROVED' },
    });
    const slug = `test-boat-${Math.random().toString(36).slice(2, 8)}`;
    const listing = await prisma.listing.create({
      data: {
        publicId: `LST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        slug,
        providerId: provider.id,
        destinationId: dest.id,
        type: 'BOAT',
        bookingMode: 'DEPARTURE',
        status: 'ACTIVE',
        title: 'Kaptai Test Boat',
        summary: 'Test boat departure',
        description: 'Test boat departure description',
        fromPriceMinor: opts?.priceMinor ?? 100000,
        currency: 'BDT',
        cancellationPolicy: {
          freeUntilHours: opts?.freeUntilHours ?? 6,
          lateRefundPercent: opts?.lateRefundPercent ?? 50,
          noShowRefundPercent: 0,
        },
        publishedAt: new Date(),
      },
    });
    const offering = await prisma.offering.create({
      data: {
        listingId: listing.id,
        name: 'Standard Seat',
        priceMinor: opts?.priceMinor ?? 100000,
        currency: 'BDT',
        priceUnit: 'PER_SEAT',
        durationMinutes: 90,
        capacity: opts?.capacity ?? 10,
        minQty: 1,
        maxQty: 8,
        isActive: true,
      },
    });
    const startsAt = opts?.startsAt ?? new Date(Date.now() + 24 * 3_600_000);
    const slot = await prisma.offeringSlot.create({
      data: {
        offeringId: offering.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 90 * 60_000),
        capacity: opts?.capacity ?? 10,
        booked: opts?.booked ?? 0,
        isBlocked: false,
      },
    });
    return { dest, provider, listing, offering, slot };
  }

  it(
    'enforces last-seat race atomically with FOR UPDATE',
    async () => {
      const { listing, offering, slot } = await seedListingWithSlot({ capacity: 2, booked: 1 });

      const [r1, r2] = await Promise.all([
        http()
          .post(`${API}/checkout`)
          .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'race-key-0001' })
          .send({
            kind: 'activity',
            request: {
              listingId: listing.id,
              offeringId: offering.id,
              slotId: slot.id,
              quantity: 1,
            },
          }),
        http()
          .post(`${API}/checkout`)
          .set({ ...auth(TEST_USERS.otherTourist), 'Idempotency-Key': 'race-key-0002' })
          .send({
            kind: 'activity',
            request: {
              listingId: listing.id,
              offeringId: offering.id,
              slotId: slot.id,
              quantity: 1,
            },
          }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const refreshed = await prisma.offeringSlot.findUniqueOrThrow({ where: { id: slot.id } });
      expect(refreshed.booked).toBe(2);
    },
    TIMEOUT,
  );

  it(
    'holds, declines, approves on shared checkout, posts balanced ledger, and keeps unpaid holds out of /bookings/me',
    async () => {
      const { listing, offering, slot } = await seedListingWithSlot({
        capacity: 5,
        booked: 0,
        priceMinor: 120000,
      });

      const quoteRes = await http()
        .post(`${API}/checkout/quote`)
        .set(auth(TEST_USERS.tourist))
        .send({
          kind: 'activity',
          request: { listingId: listing.id, offeringId: offering.id, slotId: slot.id, quantity: 2 },
        })
        .expect(200);
      expect(quoteRes.body.data.totalMinor).toBe(240000);

      const holdRes = await http()
        .post(`${API}/checkout`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'hold-act-1' })
        .send({
          kind: 'activity',
          request: { listingId: listing.id, offeringId: offering.id, slotId: slot.id, quantity: 2 },
        })
        .expect(201);
      const held = holdRes.body.data as CheckoutDto;
      expect(held.kind).toBe('activity');
      expect(held.ref).toMatch(/^ACT-/);
      expect(held.status).toBe('PENDING_PAYMENT');
      expect(held.totalMinor).toBe(240000);

      // Unpaid hold does not appear in /bookings/me yet
      const myBefore = await http()
        .get(`${API}/bookings/me`)
        .set(auth(TEST_USERS.tourist))
        .expect(200);
      expect(myBefore.body.data).toEqual([]);

      // Pay and decline: hold stays, slot stays reserved
      const pay1 = await http()
        .post(`${API}/checkout/${held.ref}/pay`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'pay-act-1' })
        .send({ method: 'NAGAD' })
        .expect(200);
      const ext1 = pay1.body.data.gateway.externalRef as string;
      expect(ext1).toMatch(/^SBX-ACT-/);

      const decl = await http()
        .post(`${API}/payments/sandbox/${ext1}/decline`)
        .set(auth(TEST_USERS.tourist))
        .expect(200);
      expect(decl.body.data.status).toBe('PENDING_PAYMENT');

      // Pay again and approve
      const pay2 = await http()
        .post(`${API}/checkout/${held.ref}/pay`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'pay-act-2' })
        .send({ method: 'BKASH' })
        .expect(200);
      const ext2 = pay2.body.data.gateway.externalRef as string;

      const appr = await http()
        .post(`${API}/payments/sandbox/${ext2}/approve`)
        .set(auth(TEST_USERS.tourist))
        .expect(200);
      expect(appr.body.data.status).toBe('CONFIRMED');

      // Appears in /bookings/me with ticket & SANDBOX payment
      const myAfter = await http()
        .get(`${API}/bookings/me`)
        .set(auth(TEST_USERS.tourist))
        .expect(200);
      const bookings = myAfter.body.data as OfferingBookingDto[];
      expect(bookings).toHaveLength(1);
      expect(bookings[0].publicRef).toBe(held.ref);
      expect(bookings[0].ticket?.code).toBe(held.ref);
      expect(
        bookings[0].payments.some((p) => p.status === 'SUCCEEDED' && p.provider === 'SANDBOX'),
      ).toBe(true);

      // Ledger lines balance per currency
      const ledgerLines = await prisma.ledgerLine.findMany();
      const debit = ledgerLines.reduce((s, l) => s + l.debitMinor, 0);
      const credit = ledgerLines.reduce((s, l) => s + l.creditMinor, 0);
      expect(debit).toBeGreaterThan(0);
      expect(debit).toBe(credit);
    },
    TIMEOUT,
  );

  it(
    'expires due holds once and releases slot inventory and pending charges',
    async () => {
      const { listing, offering, slot } = await seedListingWithSlot({ capacity: 5, booked: 0 });

      const holdRes = await http()
        .post(`${API}/checkout`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'exp-act-1' })
        .send({
          kind: 'activity',
          request: { listingId: listing.id, offeringId: offering.id, slotId: slot.id, quantity: 3 },
        })
        .expect(201);
      const held = holdRes.body.data as CheckoutDto;

      await http()
        .post(`${API}/checkout/${held.ref}/pay`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'exp-pay-1' })
        .send({ method: 'BKASH' })
        .expect(200);

      // Backdate holdExpiresAt into the past
      await prisma.offeringBooking.update({
        where: { publicRef: held.ref },
        data: { holdExpiresAt: new Date(Date.now() - 60_000) },
      });

      const sessions = app.get(CheckoutSessionService);
      const [c1, c2] = await Promise.all([sessions.expireHolds(), sessions.expireHolds()]);
      expect(c1 + c2).toBe(1);

      const expiredBooking = await prisma.offeringBooking.findUniqueOrThrow({
        where: { publicRef: held.ref },
        include: { payments: true },
      });
      expect(expiredBooking.status).toBe('EXPIRED');
      expect(expiredBooking.payments.every((p) => p.status === 'FAILED')).toBe(true);

      const refreshedSlot = await prisma.offeringSlot.findUniqueOrThrow({ where: { id: slot.id } });
      expect(refreshedSlot.booked).toBe(0);

      const auditCount = await prisma.auditEvent.count({
        where: { entityId: expiredBooking.id, action: 'offering_booking.expired' },
      });
      expect(auditCount).toBe(1);
    },
    TIMEOUT,
  );

  it(
    'applies snapshotted cancellation policy (full before freeUntilHours, partial inside window, zero after start) and prevents double cancel',
    async () => {
      // 1. Full refund (>= 6h before start)
      const s1 = await seedListingWithSlot({
        startsAt: new Date(Date.now() + 24 * 3_600_000),
        freeUntilHours: 6,
        lateRefundPercent: 40,
        priceMinor: 100000,
      });
      const h1 = await http()
        .post(`${API}/checkout`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'cancel-hold-0001' })
        .send({
          kind: 'activity',
          request: {
            listingId: s1.listing.id,
            offeringId: s1.offering.id,
            slotId: s1.slot.id,
            quantity: 1,
          },
        })
        .expect(201);
      const p1 = await http()
        .post(`${API}/checkout/${h1.body.data.ref}/pay`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'cancel-pay-0001' })
        .send({ method: 'CARD' })
        .expect(200);
      await http()
        .post(`${API}/payments/sandbox/${p1.body.data.gateway.externalRef}/approve`)
        .set(auth(TEST_USERS.tourist))
        .expect(200);

      const c1 = await http()
        .post(`${API}/bookings/${h1.body.data.ref}/cancel`)
        .set(auth(TEST_USERS.tourist))
        .send({ reason: 'Plans changed' })
        .expect(201);
      expect(c1.body.data.status).toBe('CANCELLED');
      const refund1 = (c1.body.data as OfferingBookingDto).payments.find(
        (p) => p.type === 'REFUND',
      );
      expect(refund1?.amountMinor).toBe(100000);

      // Double cancel fails and does not decrement again
      await http()
        .post(`${API}/bookings/${h1.body.data.ref}/cancel`)
        .set(auth(TEST_USERS.tourist))
        .send({})
        .expect(422);
      expect(
        (await prisma.offeringSlot.findUniqueOrThrow({ where: { id: s1.slot.id } })).booked,
      ).toBe(0);

      // 2. Late partial refund (< 6h before start)
      const s2 = await seedListingWithSlot({
        startsAt: new Date(Date.now() + 2 * 3_600_000),
        freeUntilHours: 6,
        lateRefundPercent: 40,
        priceMinor: 100000,
      });
      const h2 = await http()
        .post(`${API}/checkout`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'cancel-hold-0002' })
        .send({
          kind: 'activity',
          request: {
            listingId: s2.listing.id,
            offeringId: s2.offering.id,
            slotId: s2.slot.id,
            quantity: 1,
          },
        })
        .expect(201);
      const p2 = await http()
        .post(`${API}/checkout/${h2.body.data.ref}/pay`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'cancel-pay-0002' })
        .send({ method: 'CARD' })
        .expect(200);
      await http()
        .post(`${API}/payments/sandbox/${p2.body.data.gateway.externalRef}/approve`)
        .set(auth(TEST_USERS.tourist))
        .expect(200);

      const c2 = await http()
        .post(`${API}/bookings/${h2.body.data.ref}/cancel`)
        .set(auth(TEST_USERS.tourist))
        .send({})
        .expect(201);
      const refund2 = (c2.body.data as OfferingBookingDto).payments.find(
        (p) => p.type === 'REFUND',
      );
      expect(refund2?.amountMinor).toBe(40000);

      // 3. Past start -> 0 refund
      const s3 = await seedListingWithSlot({
        startsAt: new Date(Date.now() + 3_600_000),
        freeUntilHours: 6,
        lateRefundPercent: 40,
        priceMinor: 100000,
      });
      const h3 = await http()
        .post(`${API}/checkout`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'cancel-hold-0003' })
        .send({
          kind: 'activity',
          request: {
            listingId: s3.listing.id,
            offeringId: s3.offering.id,
            slotId: s3.slot.id,
            quantity: 1,
          },
        })
        .expect(201);
      const p3 = await http()
        .post(`${API}/checkout/${h3.body.data.ref}/pay`)
        .set({ ...auth(TEST_USERS.tourist), 'Idempotency-Key': 'cancel-pay-0003' })
        .send({ method: 'CARD' })
        .expect(200);
      await http()
        .post(`${API}/payments/sandbox/${p3.body.data.gateway.externalRef}/approve`)
        .set(auth(TEST_USERS.tourist))
        .expect(200);
      // Move slot start into the past
      await prisma.offeringSlot.update({
        where: { id: s3.slot.id },
        data: { startsAt: new Date(Date.now() - 60_000) },
      });

      const c3 = await http()
        .post(`${API}/bookings/${h3.body.data.ref}/cancel`)
        .set(auth(TEST_USERS.tourist))
        .send({})
        .expect(201);
      expect((c3.body.data as OfferingBookingDto).payments.some((p) => p.type === 'REFUND')).toBe(
        false,
      );

      // Ledger remains balanced across charges and refunds
      const ledgerLines = await prisma.ledgerLine.findMany();
      expect(ledgerLines.reduce((s, l) => s + l.debitMinor, 0)).toBe(
        ledgerLines.reduce((s, l) => s + l.creditMinor, 0),
      );
    },
    TIMEOUT,
  );

  it(
    'generates forward slots from active schedules idempotently without overwriting booked or blocked flags',
    async () => {
      const { offering, slot } = await seedListingWithSlot({
        capacity: 12,
        booked: 3,
        startsAt: new Date('2027-01-10T03:00:00Z'), // 09:00+06:00
      });
      await prisma.offeringSlot.update({ where: { id: slot.id }, data: { isBlocked: true } });

      await prisma.offeringSchedule.create({
        data: {
          offeringId: offering.id,
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          startTimes: ['09:00', '14:30'],
          validFrom: new Date('2027-01-10T00:00:00Z'),
          validTo: new Date('2027-01-12T00:00:00Z'),
          isActive: true,
        },
      });

      const generator = app.get(OfferingSlotGeneratorService);
      const refNow = new Date('2027-01-10T01:00:00Z'); // 07:00+06:00 on 2027-01-10

      // 3 valid days (Jan 10, 11, 12) * 2 times = 6 slots, minus 1 pre-existing = 5 created
      const createdFirst = await generator.generateSlots(refNow, 7);
      expect(createdFirst).toBe(5);

      // Second run is a no-op
      const createdSecond = await generator.generateSlots(refNow, 7);
      expect(createdSecond).toBe(0);

      // Pre-existing slot kept its booked=3 and isBlocked=true
      const existing = await prisma.offeringSlot.findUniqueOrThrow({ where: { id: slot.id } });
      expect(existing.booked).toBe(3);
      expect(existing.isBlocked).toBe(true);
    },
    TIMEOUT,
  );
});
