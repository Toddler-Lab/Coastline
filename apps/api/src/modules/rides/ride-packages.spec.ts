import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, it, expect } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  createTestApp,
  testDbReady,
  TEST_USERS,
  TEST_DESTINATION,
  TEST_SPOTS,
  auth,
} from '../../common/testing/integration-fixture';
import { reseedTestDatabase } from '../catalogue/testing/test-database';
import { CheckoutSessionService } from '../checkout/checkout-session.service';
import { RidesService } from './rides.service';
const OWNER = '00000000-0000-4000-8000-000000009101',
  STAFF = '00000000-0000-4000-8000-000000009102';
const db = testDbReady() ? describe : describe.skip;
db('database ride packages, offers and timeout settlement', () => {
  let app: INestApplication, prisma: PrismaService, providerId: string, listingId: string;
  const http = () => request(app.getHttpServer());
  const post = (
    path: string,
    body: object = {},
    user: string = TEST_USERS.tourist,
    key = randomUUID(),
  ) =>
    http()
      .post('/api/v1' + path)
      .set(auth(user))
      .set('Idempotency-Key', key)
      .send(body);
  const input = () => ({
    rideDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    pickupTime: '10:00',
    pickupPoint: 'Fixture hotel gate',
    passengerCount: 2,
    estimatedHours: 2,
    withDriver: true,
  });
  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, 60000);
  afterAll(async () => {
    await app?.close();
  }, 30000);
  beforeEach(async () => {
    await reseedTestDatabase(prisma);
    await prisma.user.createMany({
      data: [
        { id: OWNER, username: 'fixture_ride_owner', name: 'Fixture ride owner', role: 'PROVIDER' },
        { id: STAFF, username: 'fixture_ride_staff', name: 'Fixture ride staff', role: 'PROVIDER' },
      ],
    });
    const provider = await prisma.provider.create({
      data: {
        publicId: 'PRV-RIDE-PACKAGE',
        name: 'Fixture fleet',
        destinationId: TEST_DESTINATION,
        status: 'APPROVED',
      },
    });
    providerId = provider.id;
    await prisma.providerServiceType.create({
      data: { providerId, listingType: 'RIDE', status: 'APPROVED' },
    });
    await prisma.providerMember.createMany({
      data: [
        { providerId, userId: OWNER, role: 'OWNER' },
        { providerId, userId: STAFF, role: 'STAFF' },
      ],
    });
    const listing = await prisma.listing.create({
      data: {
        publicId: 'RPKG-FIXTURE',
        slug: 'fixture-car',
        providerId,
        destinationId: TEST_DESTINATION,
        spotId: TEST_SPOTS.kolatoli,
        type: 'RIDE',
        bookingMode: 'TIME_SLOT',
        status: 'ACTIVE',
        title: 'Fixture car',
        titleBn: 'নমুনা গাড়ি',
        summary: 'Synthetic package',
        description: 'Synthetic test only',
        cancellationPolicy: { freeUntilHours: 24, lateRefundPercent: 50, noShowRefundPercent: 0 },
        fromPriceMinor: 100000,
        currency: 'BDT',
        attributes: {
          ridePackage: true,
          vehicleType: 'CAR',
          vehicleModel: 'Fixture vehicle',
          withDriver: true,
          driverAvailable: true,
          selfDriveAvailable: false,
          seats: 4,
          priceUnit: 'PER_HOUR',
          includedHours: 2,
          extraHourRateMinor: 50000,
          routeOrigin: 'Fixture gate',
          routeDestination: 'Fixture beach',
        },
      },
    });
    listingId = listing.id;
  }, 30000);
  async function holdAndPay(ref: string) {
    await post('/checkout', { kind: 'ride', request: { ref } }).expect(201);
    const res = await post(`/checkout/${ref}/pay`, { method: 'CARD' }).expect(200);
    return res.body.data.gateway.externalRef as string;
  }
  const answer = (external: string, result: 'approve' | 'decline') =>
    post(`/payments/sandbox/${external}/${result}`);
  async function offer(fare = 180000) {
    return (
      await post('/rides/offers', {
        ...input(),
        packageSlug: 'fixture-car',
        offeredFareMinor: fare,
      }).expect(201)
    ).body.data;
  }
  async function balanced() {
    const rows = await prisma.ledgerEntry.findMany({ include: { lines: true } });
    for (const row of rows)
      expect(row.lines.reduce((n, l) => n + l.debitMinor - l.creditMinor, 0)).toBe(0);
    return rows;
  }
  it('publishes only approved active database packages and rejects price/provider tampering', async () => {
    const res = await http().get('/api/v1/rides/packages').expect(200);
    expect(res.body.data).toEqual([
      expect.objectContaining({ slug: 'fixture-car', providerId, fareMinor: 100000, rating: 0 }),
    ]);
    await post('/rides/offers', {
      ...input(),
      packageSlug: 'fixture-car',
      offeredFareMinor: 180000,
      providerId: randomUUID(),
      listedFareMinor: 1,
    }).expect(400);
    await post('/rides/packages/fixture-car/book', { ...input(), passengerCount: 5 }).expect(400);
    await post('/rides/packages/fixture-car/book', { ...input(), withDriver: false }).expect(400);
    await post('/rides/packages/fixture-car/book', input(), STAFF).expect(403);
    await prisma.providerServiceType.updateMany({
      where: { providerId },
      data: { status: 'REJECTED' },
    });
    expect((await http().get('/api/v1/rides/packages').expect(200)).body.data).toEqual([]);
    await post('/rides/packages/fixture-car/book', input()).expect(404);
  });
  it('holds a fixed booking once, declines/retries and confirms only after sandbox approval', async () => {
    const key = randomUUID(),
      first = await post(
        '/rides/packages/fixture-car/book',
        input(),
        TEST_USERS.tourist,
        key,
      ).expect(201),
      again = await post(
        '/rides/packages/fixture-car/book',
        input(),
        TEST_USERS.tourist,
        key,
      ).expect(201);
    expect(first.body.data.id).toBe(again.body.data.id);
    expect(await prisma.rideJob.count()).toBe(1);
    expect(first.body.data).toMatchObject({
      status: 'PENDING_DEPOSIT',
      estimatedTotalMinor: 200000,
      depositMinor: 40000,
      depositPaidMinor: 0,
    });
    expect(
      (await prisma.rideJob.findUniqueOrThrow({ where: { id: first.body.data.id } }))
        .policySnapshot,
    ).toMatchObject({ freeUntilHours: 24, lateRefundPercent: 50 });
    expect(await prisma.payment.count()).toBe(0);
    const ref = first.body.data.publicRef,
      external = await holdAndPay(ref);
    await answer(external, 'decline').expect(200);
    const retry = await post(`/checkout/${ref}/pay`, { method: 'CARD' }).expect(200);
    await answer(retry.body.data.gateway.externalRef, 'approve').expect(200);
    await answer(retry.body.data.gateway.externalRef, 'approve').expect(200);
    expect(
      await prisma.payment.count({
        where: {
          rideJobId: first.body.data.id,
          type: 'CHARGE',
          status: 'SUCCEEDED',
          purpose: 'DEPOSIT',
        },
      }),
    ).toBe(1);
    expect(await balanced()).toHaveLength(1);
  });
  it('creates exactly one negotiated job under concurrent owner acceptance, then charges balance through checkout', async () => {
    const o = await offer();
    expect(o).toMatchObject({
      providerId,
      listedFareMinor: 200000,
      offeredFareMinor: 180000,
      jobRef: null,
    });
    await post(
      `/provider/rides/offers/${o.publicRef}/respond`,
      { decision: 'ACCEPTED' },
      STAFF,
    ).expect(403);
    const results = await Promise.all([
      post(`/provider/rides/offers/${o.publicRef}/respond`, { decision: 'ACCEPTED' }, OWNER),
      post(`/provider/rides/offers/${o.publicRef}/respond`, { decision: 'ACCEPTED' }, OWNER),
    ]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0].body.data.jobRef).toBe(results[1].body.data.jobRef);
    expect(await prisma.rideJob.count()).toBe(1);
    const ref = results[0].body.data.jobRef,
      external = await holdAndPay(ref);
    await answer(external, 'approve').expect(200);
    await post(`/provider/rides/jobs/${ref}/start`, {}, STAFF).expect(201);
    const completed = await post(
      `/provider/rides/jobs/${ref}/complete`,
      { actualHours: 3 },
      STAFF,
    ).expect(201);
    expect(completed.body.data).toMatchObject({
      finalTotalMinor: 230000,
      balanceMinor: 194000,
      status: 'COMPLETED',
    });
    await prisma.rideJob.updateMany({
      where: { publicRef: ref },
      data: { autoSettleAt: new Date(Date.now() - 1000) },
    });
    const service = app.get(RidesService);
    expect((await service.sweepTimeouts()).balanceDueJobs).toBe(1);
    expect((await service.sweepTimeouts()).balanceDueJobs).toBe(0);
    expect(await prisma.payment.count({ where: { status: 'SUCCEEDED', type: 'CHARGE' } })).toBe(1);
    expect(
      await prisma.notification.count({
        where: { userId: TEST_USERS.tourist, link: `/trips/${ref}` },
      }),
    ).toBeGreaterThan(0);
    const balance = await holdAndPay(ref);
    await answer(balance, 'approve').expect(200);
    await answer(balance, 'approve').expect(200);
    expect((await prisma.rideJob.findUniqueOrThrow({ where: { publicRef: ref } })).status).toBe(
      'SETTLED',
    );
    expect(await balanced()).toHaveLength(2);
    expect(await prisma.paymentAllocation.count({ where: { providerId } })).toBe(2);
  });
  it('requires the tourist to accept a provider counter and preserves the agreed fare after listing edits', async () => {
    const o = await offer();
    await post(
      `/provider/rides/offers/${o.publicRef}/respond`,
      { decision: 'COUNTERED', counterFareMinor: 170000 },
      OWNER,
    ).expect(201);
    await post(`/rides/offers/${o.publicRef}/accept-counter`, {}, TEST_USERS.otherTourist).expect(
      404,
    );
    await prisma.listing.update({ where: { id: listingId }, data: { fromPriceMinor: 999999 } });
    const key = randomUUID(),
      a = await post(
        `/rides/offers/${o.publicRef}/accept-counter`,
        {},
        TEST_USERS.tourist,
        key,
      ).expect(201),
      b = await post(
        `/rides/offers/${o.publicRef}/accept-counter`,
        {},
        TEST_USERS.tourist,
        key,
      ).expect(201);
    expect(a.body.data.id).toBe(b.body.data.id);
    expect(a.body.data).toMatchObject({
      estimatedTotalMinor: 170000,
      depositMinor: 34000,
      status: 'PENDING_DEPOSIT',
    });
    expect(await prisma.payment.count()).toBe(0);
  });
  it('expires unpaid holds and fails pending charges once without creating ledger entries', async () => {
    const job = (await post('/rides/packages/fixture-car/book', input()).expect(201)).body.data;
    await holdAndPay(job.publicRef);
    await prisma.rideJob.update({
      where: { id: job.id },
      data: { holdExpiresAt: new Date(Date.now() - 1000) },
    });
    const sessions = app.get(CheckoutSessionService);
    await sessions.expireHolds();
    await sessions.expireHolds();
    expect((await prisma.rideJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe(
      'CANCELLED',
    );
    expect(await prisma.payment.count({ where: { rideJobId: job.id, status: 'PENDING' } })).toBe(0);
    expect(await balanced()).toHaveLength(0);
  });
  it('closes timed-out requests/offers once and auto-settles covered fares without a new charge', async () => {
    const o = await offer(100);
    await post(
      `/provider/rides/offers/${o.publicRef}/respond`,
      { decision: 'ACCEPTED' },
      OWNER,
    ).expect(201);
    const job = await prisma.rideJob.findFirstOrThrow();
    await answer(await holdAndPay(job.publicRef), 'approve').expect(200);
    await post(`/provider/rides/jobs/${job.publicRef}/complete`, { actualHours: 2 }, STAFF).expect(
      201,
    );
    await prisma.rideJob.update({
      where: { id: job.id },
      data: { autoSettleAt: new Date(Date.now() - 1000) },
    });
    const expired = await offer();
    await prisma.rideVehicleOffer.update({
      where: { id: expired.id },
      data: { createdAt: new Date(Date.now() - 2 * 86400000) },
    });
    const req = await prisma.rideQuoteRequest.create({
      data: {
        publicRef: 'RREQ-EXPIRY',
        touristId: TEST_USERS.tourist,
        destinationId: TEST_DESTINATION,
        vehicleType: 'CAR',
        rideDate: input().rideDate,
        timeWindow: '10:00',
        pickupPoint: 'Gate',
        dropoffPoint: 'Beach',
        bidsCloseAt: new Date(Date.now() - 1000),
      },
    });
    const bid = await prisma.rideBid.create({
      data: {
        requestId: req.id,
        providerId,
        vehicleType: 'CAR',
        vehicleLabel: 'Fixture',
        priceUnit: 'FULL_DAY',
        unitPriceMinor: 1000,
        estimatedTotalMinor: 1000,
      },
    });
    const service = app.get(RidesService);
    expect(await service.sweepTimeouts()).toMatchObject({
      expiredRequests: 1,
      expiredOffers: 1,
      settledJobs: 1,
      balanceDueJobs: 0,
    });
    expect(await service.sweepTimeouts()).toEqual({
      expiredRequests: 0,
      expiredOffers: 0,
      settledJobs: 0,
      balanceDueJobs: 0,
    });
    expect((await prisma.rideBid.findUniqueOrThrow({ where: { id: bid.id } })).status).toBe(
      'CLOSED',
    );
    expect((await prisma.rideJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe(
      'SETTLED',
    );
    expect(await prisma.payment.count({ where: { type: 'CHARGE', status: 'SUCCEEDED' } })).toBe(1);
    expect(await balanced()).toHaveLength(1);
  });
  it('refunds an overpaid custom ride once through the port and posts a balanced reversal', async () => {
    const req = await post('/rides/requests', {
      destinationSlug: 'coxs-bazar',
      vehicleType: 'CAR',
      withDriver: true,
      rideDate: input().rideDate,
      timeWindow: '10:00 - 18:00',
      pickupPoint: 'Fixture gate',
      dropoffPoint: 'Fixture beach',
      passengerCount: 1,
      priceUnit: 'PER_HOUR',
      estimatedHours: 72,
    }).expect(201);
    const bid = await post(
      `/provider/rides/requests/${req.body.data.publicRef}/bids`,
      {
        vehicleLabel: 'Fixture vehicle',
        priceUnit: 'PER_HOUR',
        unitPriceMinor: 1000,
        includedHours: 2,
        extraHourPriceMinor: 100000,
      },
      OWNER,
    ).expect(201);
    const held = await post(`/rides/bids/${bid.body.data.id}/accept`).expect(201);
    const ref = held.body.data.publicRef;
    await answer(await holdAndPay(ref), 'approve').expect(200);
    await post(`/provider/rides/jobs/${ref}/complete`, { actualHours: 2 }, STAFF).expect(201);
    await prisma.rideJob.updateMany({
      where: { publicRef: ref },
      data: { autoSettleAt: new Date(Date.now() - 1000) },
    });
    const service = app.get(RidesService);
    expect((await service.sweepTimeouts()).settledJobs).toBe(1);
    expect((await service.sweepTimeouts()).settledJobs).toBe(0);
    const refunds = await prisma.payment.findMany({
      where: { type: 'REFUND', status: 'SUCCEEDED' },
    });
    expect(refunds).toHaveLength(1);
    expect(refunds[0]).toMatchObject({
      amountMinor: held.body.data.depositMinor - 2000,
      purpose: 'DEPOSIT',
      provider: 'SANDBOX',
    });
    expect(await balanced()).toHaveLength(2);
  });
});
