import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type {
  AdminReviewDto,
  ListingReviewsPageDto,
  OwnReviewDto,
  ProviderReviewDto,
  ProviderReviewsDto,
  ProviderReviewsPageDto,
  ReviewEligibilityDto,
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
import { reseedTestDatabase } from '../catalogue/testing/test-database';

const describeDb = testDbReady() ? describe : describe.skip;
const TIMEOUT = 30_000;
const API = '/api/v1';
const DAY = 86_400_000;

const USERS = {
  ownerA: '00000000-0000-4000-8000-0000000000f1',
  ownerB: '00000000-0000-4000-8000-0000000000f2',
};
const PROVIDER_A = '50000000-0000-4000-8000-0000000000f1';
const PROVIDER_B = '50000000-0000-4000-8000-0000000000f2';
const LISTING_A = '60000000-0000-4000-8000-0000000000f1';
const LISTING_B = '60000000-0000-4000-8000-0000000000f2';
const PHOTOGRAPHER_B = '70000000-0000-4000-8000-0000000000f2';

describeDb('reviews (WP-25)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const server = () => app.getHttpServer();
  const post = (path: string, user: string, body: object = {}) =>
    request(server()).post(`${API}${path}`).set(auth(user)).send(body);
  const get = (path: string, user?: string) => {
    const req = request(server()).get(`${API}${path}`);
    return user ? req.set(auth(user)) : req;
  };
  const review = (bookingRef: string, rating = 4, user: string = TEST_USERS.tourist) =>
    post('/reviews', user, {
      bookingRef,
      rating,
      body: 'Friendly crew, safe boat and a lovely sunset ride.',
    });
  const listingRating = async (id: string) =>
    prisma.listing.findUniqueOrThrow({
      where: { id },
      select: { ratingAvg: true, ratingCount: true },
    });

  const booking = (
    publicRef: string,
    status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED',
    options: { checkedInDaysAgo?: number; touristId?: string; listingId?: string } = {},
  ) => {
    const listingId = options.listingId ?? LISTING_A;
    return {
      publicRef,
      touristId: options.touristId ?? TEST_USERS.tourist,
      listingId,
      providerId: listingId === LISTING_A ? PROVIDER_A : PROVIDER_B,
      destinationId: TEST_DESTINATION,
      status,
      totalMinor: 50000,
      checkedInAt:
        options.checkedInDaysAgo !== undefined
          ? new Date(Date.now() - options.checkedInDaysAgo * DAY)
          : null,
    };
  };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, TIMEOUT);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);
    await prisma.user.createMany({
      data: [
        { id: USERS.ownerA, username: 'rev_owner_a', name: 'Owner A', role: 'PROVIDER' },
        { id: USERS.ownerB, username: 'rev_owner_b', name: 'Owner B', role: 'PROVIDER' },
      ],
    });
    await prisma.provider.createMany({
      data: [
        {
          id: PROVIDER_A,
          publicId: 'PRV-REV-A',
          name: 'Bay Boats',
          destinationId: TEST_DESTINATION,
          status: 'APPROVED',
        },
        {
          id: PROVIDER_B,
          publicId: 'PRV-REV-B',
          name: 'Reef Rides',
          destinationId: TEST_DESTINATION,
          status: 'APPROVED',
        },
      ],
    });
    await prisma.providerMember.createMany({
      data: [
        { providerId: PROVIDER_A, userId: USERS.ownerA, role: 'OWNER' },
        { providerId: PROVIDER_B, userId: USERS.ownerB, role: 'OWNER' },
      ],
    });
    const listing = (id: string, providerId: string, slug: string) => ({
      id,
      publicId: `LST-${slug.toUpperCase()}`,
      slug,
      providerId,
      destinationId: TEST_DESTINATION,
      type: 'BOAT' as const,
      bookingMode: 'DEPARTURE' as const,
      status: 'ACTIVE' as const,
      title: `Listing ${slug}`,
      summary: 'Summary',
      description: 'Description',
      fromPriceMinor: 50000,
      // Seeded placeholder ratings: the first real review replaces them.
      ratingAvg: 4.8,
      ratingCount: 142,
    });
    await prisma.listing.createMany({
      data: [
        listing(LISTING_A, PROVIDER_A, 'rev-boat-a'),
        listing(LISTING_B, PROVIDER_B, 'rev-boat-b'),
      ],
    });
    await prisma.offeringBooking.createMany({
      data: [
        booking('ACT-DONE01', 'CHECKED_IN', { checkedInDaysAgo: 1 }),
        booking('ACT-DONE02', 'COMPLETED', { checkedInDaysAgo: 2 }),
        booking('ACT-DONE03', 'CHECKED_IN', { checkedInDaysAgo: 3 }),
        booking('ACT-PEND01', 'CONFIRMED'),
        booking('ACT-NOSHOW1', 'NO_SHOW'),
        booking('ACT-CANC01', 'CANCELLED'),
        booking('ACT-OLD001', 'CHECKED_IN', { checkedInDaysAgo: 20 }),
        booking('ACT-OTHER01', 'CHECKED_IN', {
          checkedInDaysAgo: 1,
          touristId: TEST_USERS.otherTourist,
        }),
        booking('ACT-BBB001', 'CHECKED_IN', { checkedInDaysAgo: 1, listingId: LISTING_B }),
      ],
    });

    // A sunbed order at a beach point linked to listing A: reviews work across engines.
    await prisma.beachPoint.update({
      where: { id: TEST_POINTS.kolatoli },
      data: { listingId: LISTING_A },
    });
    const start = new Date(Math.floor((Date.now() - DAY) / 3_600_000) * 3_600_000);
    const sunbedOrder = (publicRef: string, checkedIn: boolean) => ({
      publicRef,
      touristId: TEST_USERS.tourist,
      status: 'CONFIRMED' as const,
      subtotalMinor: 20000,
      totalMinor: 20000,
      items: {
        create: {
          sunbedId: checkedIn ? TEST_BEDS.kol001 : TEST_BEDS.kol002,
          beachPointCode: 'KOL',
          beachPointName: 'Kolatoli',
          sunbedCode: checkedIn ? 'KOL-001' : 'KOL-002',
          startAt: start,
          endAt: new Date(start.getTime() + 2 * 3_600_000),
          unitPriceMinor: 10000,
          totalMinor: 20000,
          status: checkedIn ? ('CHECKED_IN' as const) : ('RESERVED' as const),
          checkedInAt: checkedIn ? start : null,
        },
      },
    });
    await prisma.order.create({ data: sunbedOrder('BK-REVDONE1', true) });
    await prisma.order.create({ data: sunbedOrder('BK-REVPEND1', false) });

    // Provider B also photographs and drives: bookings without a listing rate the provider.
    await prisma.photographerProfile.create({
      data: {
        id: PHOTOGRAPHER_B,
        publicId: 'rev-photo-b',
        providerId: PROVIDER_B,
        specialty: 'Sunsets',
        bio: 'Bio',
        coverImage: 'coxs_laboni',
        rating: 4.9,
        reviewCount: 10,
      },
    });
    const photoJob = (publicRef: string, status: 'SETTLED' | 'DELIVERED') => ({
      publicRef,
      touristId: TEST_USERS.tourist,
      providerId: PROVIDER_B,
      photographerId: PHOTOGRAPHER_B,
      shootDate: '2026-12-01',
      timeSlot: '17:00',
      priceUnit: 'PER_PACKAGE' as const,
      unitPriceMinor: 10000,
      includedCount: 20,
      depositMinor: 2000,
      estimatedTotalMinor: 10000,
      status,
      settledAt: status === 'SETTLED' ? new Date(Date.now() - DAY) : null,
    });
    await prisma.photoJob.createMany({
      data: [
        photoJob('PJOB-REV0001', 'SETTLED'),
        photoJob('PJOB-REV0002', 'SETTLED'),
        photoJob('PJOB-REV0003', 'DELIVERED'),
      ],
    });
    const rideJob = (publicRef: string, status: 'COMPLETED' | 'IN_PROGRESS') => ({
      publicRef,
      touristId: TEST_USERS.tourist,
      providerId: PROVIDER_B,
      vehicleType: 'CAR' as const,
      vehicleLabel: 'Sedan',
      destinationName: "Cox's Bazar",
      pickupPoint: 'Kolatoli',
      dropoffPoint: 'Inani',
      rideDate: '2026-12-05',
      timeWindow: '09:00-10:00',
      priceUnit: 'PER_TRIP' as const,
      unitPriceMinor: 150000,
      estimatedTotalMinor: 150000,
      depositMinor: 30000,
      status,
      completedAt: status === 'COMPLETED' ? new Date(Date.now() - DAY) : null,
    });
    await prisma.rideJob.createMany({
      data: [rideJob('RIDE-REV0001', 'COMPLETED'), rideJob('RIDE-REV0002', 'IN_PROGRESS')],
    });
  }, TIMEOUT);

  afterAll(async () => {
    await app?.close();
  });

  it(
    'accepts reviews only for the caller’s own completed bookings inside the window',
    async () => {
      for (const ref of ['ACT-PEND01', 'ACT-NOSHOW1', 'ACT-CANC01', 'ACT-OLD001', 'BK-REVPEND1']) {
        const res = await review(ref);
        expect(res.status, ref).toBe(422);
      }
      expect((await review('ACT-OLD001')).body.error.details.reason).toBe('WINDOW_CLOSED');
      expect((await review('ACT-PEND01')).body.error.details.reason).toBe('NOT_COMPLETED');

      // Another tourist's booking answers like a missing one.
      expect((await review('ACT-OTHER01')).status).toBe(400);
      expect((await review('ACT-NOPE001')).status).toBe(400);

      // Only tourists review; the client cannot choose listing or provider.
      expect((await review('ACT-DONE01', 4, USERS.ownerA)).status).toBe(403);
      expect((await review('ACT-DONE01', 4, TEST_USERS.admin)).status).toBe(403);
      const forged = await post('/reviews', TEST_USERS.tourist, {
        bookingRef: 'ACT-DONE01',
        rating: 5,
        body: 'Trying to point this at another listing.',
        listingId: LISTING_B,
        providerId: PROVIDER_B,
      });
      expect(forged.status).toBe(400);
      for (const rating of [0, 6, 4.5]) {
        expect((await review('ACT-DONE01', rating)).status).toBe(400);
      }
      expect(
        (
          await post('/reviews', TEST_USERS.tourist, {
            bookingRef: 'ACT-DONE01',
            rating: 4,
            body: 'x'.repeat(2001),
          })
        ).status,
      ).toBe(400);
      expect(await prisma.review.count()).toBe(0);

      const eligible = await get('/reviews/bookings/act-done01', TEST_USERS.tourist);
      expect(eligible.status).toBe(200);
      const dto = eligible.body.data as ReviewEligibilityDto;
      expect(dto).toMatchObject({ bookingRef: 'ACT-DONE01', eligible: true, reason: null });
      expect(dto.listing?.publicId).toBe('LST-REV-BOAT-A');
      const pending = (await get('/reviews/bookings/ACT-PEND01', TEST_USERS.tourist)).body
        .data as ReviewEligibilityDto;
      expect(pending).toMatchObject({ eligible: false, reason: 'NOT_COMPLETED' });
      expect((await get('/reviews/bookings/ACT-OTHER01', TEST_USERS.tourist)).status).toBe(404);
    },
    TIMEOUT,
  );

  it(
    'derives listing and provider from the booking and recalculates the rating on create',
    async () => {
      const first = await review('act-done01', 4);
      expect(first.status).toBe(201);
      const own = first.body.data as OwnReviewDto;
      expect(own).toMatchObject({ bookingRef: 'ACT-DONE01', rating: 4, status: 'PUBLISHED' });
      expect(own.authorName).toBe('Test');
      const row = await prisma.review.findUniqueOrThrow({ where: { id: own.id } });
      expect(row).toMatchObject({ listingId: LISTING_A, providerId: PROVIDER_A });
      expect(await listingRating(LISTING_A)).toEqual({ ratingAvg: 4, ratingCount: 1 });

      // Sunbed order at a beach point linked to the same listing.
      expect((await review('BK-REVDONE1', 5)).status).toBe(201);
      expect(await listingRating(LISTING_A)).toEqual({ ratingAvg: 4.5, ratingCount: 2 });
      expect(await listingRating(LISTING_B)).toEqual({ ratingAvg: 4.8, ratingCount: 142 });

      const audit = await prisma.auditEvent.findMany({
        where: { entityType: 'review', action: 'review.created' },
      });
      expect(audit).toHaveLength(2);
      expect(JSON.stringify(audit)).not.toContain('Friendly crew');
      expect(
        await prisma.notification.count({ where: { userId: USERS.ownerA, kind: 'SYSTEM' } }),
      ).toBe(2);
    },
    TIMEOUT,
  );

  it(
    'rejects a second review of the same booking, including a concurrent one',
    async () => {
      expect((await review('ACT-DONE01', 5)).status).toBe(201);
      const again = await review('act-done01', 1);
      expect(again.status).toBe(409);

      const racing = await Promise.all([review('ACT-DONE02', 2), review('ACT-DONE02', 3)]);
      expect(racing.map((res) => res.status).sort()).toEqual([201, 409]);

      expect(await prisma.review.count()).toBe(2);
      const rating = await listingRating(LISTING_A);
      expect(rating.ratingCount).toBe(2);
      const stored = await prisma.review.findMany({ select: { rating: true } });
      const sum = stored.reduce((total, item) => total + item.rating, 0);
      expect(rating.ratingAvg).toBeCloseTo(sum / 2, 2);

      const eligibility = (await get('/reviews/bookings/ACT-DONE01', TEST_USERS.tourist)).body
        .data as ReviewEligibilityDto;
      expect(eligibility).toMatchObject({ eligible: false, reason: 'ALREADY_REVIEWED' });
      expect(eligibility.review?.rating).toBe(5);
    },
    TIMEOUT,
  );

  it(
    'lists published reviews publicly with cursor pagination and no private fields',
    async () => {
      for (const ref of ['ACT-DONE01', 'ACT-DONE02', 'ACT-DONE03']) {
        expect((await review(ref, 5)).status).toBe(201);
      }
      const page1 = await get('/listings/LST-REV-BOAT-A/reviews?limit=2');
      expect(page1.status).toBe(200);
      const first = page1.body.data as ListingReviewsPageDto;
      expect(first.reviews).toHaveLength(2);
      expect(first.ratingCount).toBe(3);
      expect(first.nextCursor).not.toBeNull();
      const body = JSON.stringify(first);
      expect(body).not.toContain('ACT-DONE');
      expect(body).not.toContain(TEST_USERS.tourist);

      const page2 = (await get(`/listings/rev-boat-a/reviews?limit=2&cursor=${first.nextCursor}`))
        .body.data as ListingReviewsPageDto;
      expect(page2.reviews).toHaveLength(1);
      expect(page2.nextCursor).toBeNull();
      const ids = new Set([...first.reviews, ...page2.reviews].map((item) => item.id));
      expect(ids.size).toBe(3);

      expect((await get('/listings/LST-REV-BOAT-A/reviews?cursor=nope')).status).toBe(400);
      expect((await get('/listings/missing-listing/reviews')).status).toBe(404);
    },
    TIMEOUT,
  );

  it(
    'scopes provider reviews by membership and allows one reply per review',
    async () => {
      const created = (await review('ACT-DONE01', 3)).body.data as OwnReviewDto;
      expect((await review('ACT-BBB001', 5)).status).toBe(201);

      const listA = ((await get('/provider/reviews', USERS.ownerA)).body.data as ProviderReviewsDto)
        .reviews;
      expect(listA.map((item) => item.bookingRef)).toEqual(['ACT-DONE01']);
      expect(listA[0]!.canReply).toBe(true);
      const listB = ((await get('/provider/reviews', USERS.ownerB)).body.data as ProviderReviewsDto)
        .reviews;
      expect(listB.map((item) => item.bookingRef)).toEqual(['ACT-BBB001']);

      // Another provider's review answers 404; tourists cannot use the provider route.
      const path = `/provider/reviews/${created.id}/reply`;
      expect((await post(path, USERS.ownerB, { reply: 'Not ours to answer.' })).status).toBe(404);
      expect((await post(path, TEST_USERS.tourist, { reply: 'Hello there.' })).status).toBe(403);
      expect((await get('/provider/reviews', TEST_USERS.tourist)).status).toBe(403);

      const replied = await post(path, USERS.ownerA, { reply: 'Thank you for riding with us!' });
      expect(replied.status).toBe(201);
      expect(replied.body.data as ProviderReviewDto).toMatchObject({
        reply: 'Thank you for riding with us!',
        canReply: false,
      });
      const second = await post(path, USERS.ownerA, { reply: 'Editing my reply.' });
      expect(second.status).toBe(409);
      const stored = await prisma.review.findUniqueOrThrow({ where: { id: created.id } });
      expect(stored.reply).toBe('Thank you for riding with us!');

      expect(
        await prisma.auditEvent.count({
          where: { entityId: created.id, action: 'review.replied', actorUserId: USERS.ownerA },
        }),
      ).toBe(1);
      expect(
        await prisma.notification.count({
          where: { userId: TEST_USERS.tourist, title: 'Your review has a reply' },
        }),
      ).toBe(1);
      const publicPage = (await get('/listings/LST-REV-BOAT-A/reviews')).body
        .data as ListingReviewsPageDto;
      expect(publicPage.reviews[0]!.reply).toBe('Thank you for riding with us!');
    },
    TIMEOUT,
  );

  it(
    'lets only admin hide a review, recalculating the rating and recording an audit event',
    async () => {
      const low = (await review('ACT-DONE01', 1)).body.data as OwnReviewDto;
      expect((await review('ACT-DONE02', 5)).status).toBe(201);
      expect(await listingRating(LISTING_A)).toEqual({ ratingAvg: 3, ratingCount: 2 });

      const path = `/admin/reviews/${low.id}/hide`;
      const reason = { reason: 'Contains personal contact details.' };
      expect((await post(path, USERS.ownerA, reason)).status).toBe(403);
      expect((await post(path, TEST_USERS.tourist, reason)).status).toBe(403);
      expect((await post(path, TEST_USERS.admin, {})).status).toBe(400);

      const hidden = await post(path, TEST_USERS.admin, reason);
      expect(hidden.status).toBe(201);
      expect(hidden.body.data as AdminReviewDto).toMatchObject({
        status: 'HIDDEN',
        hiddenReason: reason.reason,
      });
      expect(await listingRating(LISTING_A)).toEqual({ ratingAvg: 5, ratingCount: 1 });
      expect((await post(path, TEST_USERS.admin, reason)).status).toBe(409);

      const publicPage = (await get('/listings/LST-REV-BOAT-A/reviews')).body
        .data as ListingReviewsPageDto;
      expect(publicPage.reviews.map((item) => item.id)).not.toContain(low.id);
      expect(publicPage.ratingCount).toBe(1);

      const audit = await prisma.auditEvent.findMany({
        where: { entityId: low.id, action: 'review.hidden' },
      });
      expect(audit).toHaveLength(1);
      expect(audit[0]!.actorUserId).toBe(TEST_USERS.admin);

      // Hidden is not deleted; a hidden review cannot be replied to.
      expect(await prisma.review.count()).toBe(2);
      const reply = await post(`/provider/reviews/${low.id}/reply`, USERS.ownerA, {
        reply: 'Sorry to hear that.',
      });
      expect(reply.status).toBe(409);

      const adminHidden = (await get('/admin/reviews?status=HIDDEN', TEST_USERS.admin)).body
        .data as AdminReviewDto[];
      expect(adminHidden.map((item) => item.id)).toEqual([low.id]);
      expect((await get('/admin/reviews', USERS.ownerA)).status).toBe(403);

      // Hiding the last published review leaves a zero rating, not the seeded placeholder.
      const other = await prisma.review.findFirstOrThrow({ where: { status: 'PUBLISHED' } });
      expect((await post(`/admin/reviews/${other.id}/hide`, TEST_USERS.admin, reason)).status).toBe(
        201,
      );
      expect(await listingRating(LISTING_A)).toEqual({ ratingAvg: 0, ratingCount: 0 });
    },
    TIMEOUT,
  );

  const providerRating = async (id: string) =>
    prisma.provider.findUniqueOrThrow({
      where: { id },
      select: { ratingAvg: true, ratingCount: true },
    });

  it(
    'keeps provider ratings in step with listing reviews, hides and restores',
    async () => {
      const first = (await review('ACT-DONE01', 2)).body.data as OwnReviewDto;
      expect((await review('ACT-DONE02', 4)).status).toBe(201);
      expect(await providerRating(PROVIDER_A)).toEqual({ ratingAvg: 3, ratingCount: 2 });
      expect(await providerRating(PROVIDER_B)).toEqual({ ratingAvg: 0, ratingCount: 0 });

      const reason = { reason: 'Personal phone number in the text.' };
      expect((await post(`/admin/reviews/${first.id}/hide`, TEST_USERS.admin, reason)).status).toBe(
        201,
      );
      expect(await providerRating(PROVIDER_A)).toEqual({ ratingAvg: 4, ratingCount: 1 });

      // Restore after an appeal: only admin, only hidden reviews, audited, ratings recalculated.
      const restorePath = `/admin/reviews/${first.id}/restore`;
      const appeal = { reason: 'Tourist removed the number on appeal.' };
      expect((await post(restorePath, USERS.ownerA, appeal)).status).toBe(403);
      const restored = await post(restorePath, TEST_USERS.admin, appeal);
      expect(restored.status).toBe(201);
      expect(restored.body.data as AdminReviewDto).toMatchObject({
        status: 'PUBLISHED',
        hiddenReason: null,
        hiddenAt: null,
      });
      expect((await post(restorePath, TEST_USERS.admin, appeal)).status).toBe(409);
      expect(await providerRating(PROVIDER_A)).toEqual({ ratingAvg: 3, ratingCount: 2 });
      expect(await listingRating(LISTING_A)).toEqual({ ratingAvg: 3, ratingCount: 2 });
      const actions = (
        await prisma.auditEvent.findMany({
          where: { entityId: first.id },
          orderBy: { createdAt: 'asc' },
        })
      ).map((row) => row.action);
      expect(actions).toEqual(['review.created', 'review.hidden', 'review.restored']);
    },
    TIMEOUT,
  );

  it(
    'accepts a rating without text but rejects blank or too-short text',
    async () => {
      expect(
        (
          await post('/reviews', TEST_USERS.tourist, {
            bookingRef: 'ACT-DONE01',
            body: '   ',
            rating: 5,
          })
        ).status,
      ).toBe(400);
      expect(
        (
          await post('/reviews', TEST_USERS.tourist, {
            bookingRef: 'ACT-DONE01',
            body: 'Nice',
            rating: 5,
          })
        ).status,
      ).toBe(400);
      const res = await post('/reviews', TEST_USERS.tourist, {
        bookingRef: 'ACT-DONE01',
        rating: 5,
      });
      expect(res.status).toBe(201);
      expect((res.body.data as OwnReviewDto).body).toBeNull();
      expect(await listingRating(LISTING_A)).toEqual({ ratingAvg: 5, ratingCount: 1 });
      const page = (await get('/listings/LST-REV-BOAT-A/reviews')).body
        .data as ListingReviewsPageDto;
      expect(page.reviews[0]!.body).toBeNull();
    },
    TIMEOUT,
  );

  it(
    'reviews photo jobs and rides against the provider, including the photo-job endpoint',
    async () => {
      // Not settled or still running: not reviewable yet.
      expect((await review('PJOB-REV0003')).status).toBe(422);
      expect((await review('RIDE-REV0002')).status).toBe(422);

      const photo = await review('pjob-rev0001', 4);
      expect(photo.status).toBe(201);
      const own = photo.body.data as OwnReviewDto;
      expect(own.listing).toBeNull();
      expect(own.provider).toEqual({ publicId: 'PRV-REV-B', name: 'Reef Rides' });
      // The job mirrors the review, so the legacy endpoint refuses a second one.
      const job = await prisma.photoJob.findUniqueOrThrow({ where: { publicRef: 'PJOB-REV0001' } });
      expect(job).toMatchObject({ rating: 4 });
      expect(job.reviewedAt).not.toBeNull();
      expect(
        (await post('/photo-jobs/PJOB-REV0001/review', TEST_USERS.tourist, { rating: 1 })).status,
      ).toBe(409);

      // The legacy photo-job endpoint writes through the shared review system.
      const legacy = await post('/photo-jobs/PJOB-REV0002/review', TEST_USERS.tourist, {
        rating: 5,
      });
      expect(legacy.status).toBe(201);
      expect(await prisma.review.count({ where: { bookingRef: 'PJOB-REV0002' } })).toBe(1);
      expect((await review('PJOB-REV0002')).status).toBe(409);

      expect((await review('RIDE-REV0001', 3)).status).toBe(201);
      expect(await providerRating(PROVIDER_B)).toEqual({ ratingAvg: 4, ratingCount: 3 });
      // Seeded placeholder (4.9 from 10) is replaced by the provider's real rating.
      const profile = await prisma.photographerProfile.findUniqueOrThrow({
        where: { id: PHOTOGRAPHER_B },
      });
      expect(profile).toMatchObject({ rating: 4, reviewCount: 3 });
      expect(await listingRating(LISTING_B)).toEqual({ ratingAvg: 4.8, ratingCount: 142 });

      // Provider B sees and answers them like any other review.
      const mine = (await get('/provider/reviews', USERS.ownerB)).body.data as ProviderReviewsDto;
      expect(mine.providers).toEqual([
        { publicId: 'PRV-REV-B', name: 'Reef Rides', ratingAvg: 4, ratingCount: 3 },
      ]);
      expect(mine.reviews).toHaveLength(3);
      const rideReview = mine.reviews.find((item) => item.bookingRef === 'RIDE-REV0001')!;
      expect(rideReview.listing).toBeNull();
      expect(
        (
          await post(`/provider/reviews/${rideReview.id}/reply`, USERS.ownerB, {
            reply: 'Safe travels!',
          })
        ).status,
      ).toBe(201);

      // Public provider page lists every published review and the rating.
      const pub = await get('/providers/PRV-REV-B/reviews?limit=2');
      expect(pub.status).toBe(200);
      const page = pub.body.data as ProviderReviewsPageDto;
      expect(page).toMatchObject({ ratingAvg: 4, ratingCount: 3 });
      expect(page.reviews).toHaveLength(2);
      expect(page.nextCursor).not.toBeNull();
      expect(JSON.stringify(page)).not.toContain('RIDE-REV');
      const profileDto = (await get('/providers/PRV-REV-B')).body.data;
      expect(profileDto).toMatchObject({ ratingAvg: 4, ratingCount: 3 });
    },
    TIMEOUT,
  );
});
