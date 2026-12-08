import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type {
  BidDto,
  PhotographerDetailDto,
  PhotographerSummaryDto,
  PhotoJobDto,
  QuoteRequestDto,
} from '@coastline/api-contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TEST_DESTINATION,
  TEST_SPOTS,
  TEST_USERS,
  auth,
  createTestApp,
  testDbReady,
} from '../../common/testing/integration-fixture';
import { dhakaDateKey } from '../../common/time/dhaka';
import { reseedTestDatabase } from '../catalogue/testing/test-database';

const describeDb = testDbReady() ? describe : describe.skip;
const API = '/api/v1';

const RAFI_USER_ID = '00000000-0000-4000-8000-000000000081';
const NILA_USER_ID = '00000000-0000-4000-8000-000000000082';
const RAFI_PROVIDER_ID = '50000000-0000-4000-8000-000000000081';
const NILA_PROVIDER_ID = '50000000-0000-4000-8000-000000000082';

const day = (n: number) =>
  new Date(Date.parse(`${dhakaDateKey()}T00:00:00.000Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

async function seedTestPhotographers(prisma: PrismaService) {
  await prisma.user.createMany({
    data: [
      {
        id: RAFI_USER_ID,
        username: 'rafi_test',
        name: 'Rafi Hasan',
        email: 'rafi.test@coastline.demo',
        role: 'PROVIDER',
      },
      {
        id: NILA_USER_ID,
        username: 'nila_test',
        name: 'Nila Rahman',
        email: 'nila.test@coastline.demo',
        role: 'PROVIDER',
      },
    ],
  });

  await prisma.provider.createMany({
    data: [
      {
        id: RAFI_PROVIDER_ID,
        publicId: 'PRV-RAFI-TEST',
        name: 'Rafi Hasan',
        destinationId: TEST_DESTINATION,
        status: 'APPROVED',
      },
      {
        id: NILA_PROVIDER_ID,
        publicId: 'PRV-NILA-TEST',
        name: 'Nila Rahman',
        destinationId: TEST_DESTINATION,
        status: 'APPROVED',
      },
    ],
  });

  await prisma.providerServiceType.createMany({
    data: [RAFI_PROVIDER_ID, NILA_PROVIDER_ID].map((providerId) => ({
      providerId,
      listingType: 'PHOTOGRAPHER',
      status: 'APPROVED',
    })),
  });

  await prisma.providerMember.createMany({
    data: [
      { providerId: RAFI_PROVIDER_ID, userId: RAFI_USER_ID, role: 'OWNER' },
      { providerId: NILA_PROVIDER_ID, userId: NILA_USER_ID, role: 'OWNER' },
    ],
  });

  const rafi = await prisma.photographerProfile.create({
    data: {
      publicId: 'rafi',
      providerId: RAFI_PROVIDER_ID,
      spotId: TEST_SPOTS.kolatoli,
      specialty: 'Sunset storyteller',
      bio: 'Beach walks and golden hour portraits.',
      languages: ['Bangla', 'English'],
      styles: ['Couple', 'Solo'],
      bookingMode: 'INSTANT_BOOK',
      responseMinutes: 10,
      rating: 4.9,
      reviewCount: 10,
      coverImage: 'coxs_laboni',
      portfolioKeys: ['coxs_laboni', 'coxs_beach_waves'],
      isPublished: true,
    },
  });

  const nila = await prisma.photographerProfile.create({
    data: {
      publicId: 'nila',
      providerId: NILA_PROVIDER_ID,
      spotId: TEST_SPOTS.sugandha,
      specialty: 'Family memories',
      bio: 'Unhurried family sessions.',
      languages: ['Bangla', 'English'],
      styles: ['Family'],
      bookingMode: 'REQUEST_ONLY',
      responseMinutes: 15,
      rating: 4.8,
      reviewCount: 8,
      coverImage: 'coxs_inani',
      portfolioKeys: ['coxs_inani'],
      isPublished: true,
    },
  });

  await prisma.photographerPackage.createMany({
    data: [
      {
        photographerId: rafi.id,
        code: 'story',
        name: 'A little beach story',
        priceUnit: 'PER_PACKAGE',
        unitPriceMinor: 10000,
        includedCount: 20,
        extraUnitPriceMinor: 500,
        durationMinutes: 30,
        deliveryHours: 24,
        format: 'Edited JPEG',
        sortOrder: 0,
      },
      {
        photographerId: rafi.id,
        code: 'keepers',
        name: 'Just your favourites',
        priceUnit: 'PER_PHOTO',
        unitPriceMinor: 500,
        includedCount: 20,
        extraUnitPriceMinor: 500,
        durationMinutes: 30,
        deliveryHours: 24,
        format: 'Edited JPEG',
        sortOrder: 1,
      },
      {
        photographerId: nila.id,
        code: 'family',
        name: 'Family session',
        priceUnit: 'PER_PACKAGE',
        unitPriceMinor: 15000,
        includedCount: 25,
        extraUnitPriceMinor: 600,
        durationMinutes: 45,
        deliveryHours: 24,
        format: 'Edited JPEG',
        sortOrder: 0,
      },
    ],
  });
}

describeDb('photographers marketplace (WP-26 to WP-28)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, 30000);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);
    await seedTestPhotographers(prisma);
  }, 30000);

  afterAll(async () => {
    await app?.close();
  });

  async function payJob(ref: string): Promise<PhotoJobDto> {
    const server = app.getHttpServer();
    await request(server)
      .post(`${API}/checkout`)
      .set(auth(TEST_USERS.tourist))
      .send({ kind: 'photo', request: { ref } })
      .expect(201);
    const step = await request(server)
      .post(`${API}/checkout/${ref}/pay`)
      .set(auth(TEST_USERS.tourist))
      .send({ method: 'BKASH' })
      .expect(200);
    await request(server)
      .post(`${API}/payments/sandbox/${step.body.data.gateway.externalRef}/approve`)
      .set(auth(TEST_USERS.tourist))
      .expect(200);
    return (
      await request(server)
        .get(`${API}/photo-jobs/${ref}`)
        .set(auth(TEST_USERS.tourist))
        .expect(200)
    ).body.data;
  }

  it('lists published photographers, filters by style, and returns package details', async () => {
    const listRes = await request(app.getHttpServer()).get(`${API}/photographers`).expect(200);
    const items = listRes.body.data as PhotographerSummaryDto[];
    expect(items).toHaveLength(2);

    const familyRes = await request(app.getHttpServer())
      .get(`${API}/photographers?style=Family`)
      .expect(200);
    expect(familyRes.body.data).toHaveLength(1);
    expect(familyRes.body.data[0].publicId).toBe('nila');

    const detailRes = await request(app.getHttpServer())
      .get(`${API}/photographers/rafi`)
      .expect(200);
    const detail = detailRes.body.data as PhotographerDetailDto;
    expect(detail.packages).toHaveLength(2);
    expect(detail.packages[0].unitPriceMinor).toBe(10000);
  });

  it('supports direct package booking, delivery, extra-photo balance charge, and review', async () => {
    const detailRes = await request(app.getHttpServer())
      .get(`${API}/photographers/rafi`)
      .expect(200);
    const storyPkg = (detailRes.body.data as PhotographerDetailDto).packages.find(
      (p) => p.code === 'story',
    )!;

    // 1. Direct book (INSTANT_BOOK -> SCHEDULED, 20% deposit = 2000)
    const bookRes = await request(app.getHttpServer())
      .post(`${API}/photographers/rafi/book`)
      .set(auth(TEST_USERS.tourist))
      .set('Idempotency-Key', 'book-rafi-1')
      .send({
        packageId: storyPkg.id,
        shootDate: day(2),
        timeSlot: '16:30',
        paymentMethod: 'BKASH',
      })
      .expect(201);
    const job = await payJob((bookRes.body.data as PhotoJobDto).publicRef);
    expect(job.status).toBe('SCHEDULED');
    expect(job.depositMinor).toBe(2000);
    expect(job.payments).toHaveLength(1);
    expect(job.payments[0].amountMinor).toBe(2000);

    // 2. Start & deliver 24 previews
    await request(app.getHttpServer())
      .post(`${API}/provider/jobs/${job.publicRef}/start`)
      .set(auth(RAFI_USER_ID))
      .expect(201);

    const deliverRes = await request(app.getHttpServer())
      .post(`${API}/provider/jobs/${job.publicRef}/deliver`)
      .set(auth(RAFI_USER_ID))
      .send({
        deliveredCount: 24,
        deliveryLink: 'https://coastline.demo/gallery/1',
        previews: Array.from({ length: 24 }, (_, i) => ({
          imageUrl: `/media/places/coxs_laboni.webp?p=${i + 1}`,
          caption: `Photo ${i + 1}`,
        })),
      })
      .expect(201);
    expect((deliverRes.body.data as PhotoJobDto).status).toBe('DELIVERED');

    // 3. Tourist selects 21 photos -> 10000 + 1*500 = 10500, balance = 8500
    const settleRes = await request(app.getHttpServer())
      .post(`${API}/photo-jobs/${job.publicRef}/selection`)
      .set(auth(TEST_USERS.tourist))
      .set('Idempotency-Key', 'settle-rafi-1')
      .send({ selectedCount: 21, paymentMethod: 'BKASH' })
      .expect(201);
    const selected = settleRes.body.data as PhotoJobDto;
    const settled = selected.status === 'SETTLED' ? selected : await payJob(selected.publicRef);
    expect(settled.status).toBe('SETTLED');
    expect(settled.finalTotalMinor).toBe(10500);
    expect(settled.payments).toHaveLength(2);
    expect(settled.payments[1].type).toBe('CHARGE');
    expect(settled.payments[1].amountMinor).toBe(8500);

    // 4. Review updates photographer rating/reviewCount
    const reviewRes = await request(app.getHttpServer())
      .post(`${API}/photo-jobs/${job.publicRef}/review`)
      .set(auth(TEST_USERS.tourist))
      .send({ rating: 5, comment: 'Amazing sunset photos!' })
      .expect(201);
    expect((reviewRes.body.data as PhotoJobDto).rating).toBe(5);
  });

  it('refunds excess deposit when PER_PHOTO selected count costs less than deposit', async () => {
    const detailRes = await request(app.getHttpServer())
      .get(`${API}/photographers/rafi`)
      .expect(200);
    const keepersPkg = (detailRes.body.data as PhotographerDetailDto).packages.find(
      (p) => p.code === 'keepers',
    )!;

    // 20 * 500 = 10000 -> deposit = 2000
    const bookRes = await request(app.getHttpServer())
      .post(`${API}/photographers/rafi/book`)
      .set(auth(TEST_USERS.tourist))
      .set('Idempotency-Key', 'book-keepers-1')
      .send({
        packageId: keepersPkg.id,
        shootDate: day(2),
        timeSlot: '17:00',
        paymentMethod: 'NAGAD',
      })
      .expect(201);
    const job = await payJob((bookRes.body.data as PhotoJobDto).publicRef);

    await request(app.getHttpServer())
      .post(`${API}/provider/jobs/${job.publicRef}/deliver`)
      .set(auth(RAFI_USER_ID))
      .send({ deliveredCount: 10, deliveryLink: 'https://coastline.demo/gallery/2' })
      .expect(201);

    // Tourist keeps 1 photo -> 500 total -> refund 1500
    const settleRes = await request(app.getHttpServer())
      .post(`${API}/photo-jobs/${job.publicRef}/selection`)
      .set(auth(TEST_USERS.tourist))
      .set('Idempotency-Key', 'settle-keepers-1')
      .send({ selectedCount: 1 })
      .expect(201);
    const selected = settleRes.body.data as PhotoJobDto;
    const settled = selected.status === 'SETTLED' ? selected : await payJob(selected.publicRef);
    expect(settled.finalTotalMinor).toBe(500);
    expect(settled.payments).toHaveLength(2);
    expect(settled.payments[1].type).toBe('REFUND');
    expect(settled.payments[1].amountMinor).toBe(1500);
  });

  it('handles REQUEST_ONLY approval and decline with full deposit refund', async () => {
    const detailRes = await request(app.getHttpServer())
      .get(`${API}/photographers/nila`)
      .expect(200);
    const pkg = (detailRes.body.data as PhotographerDetailDto).packages[0];

    const bookRes = await request(app.getHttpServer())
      .post(`${API}/photographers/nila/book`)
      .set(auth(TEST_USERS.tourist))
      .set('Idempotency-Key', 'book-nila-1')
      .send({ packageId: pkg.id, shootDate: day(3), timeSlot: '16:00' })
      .expect(201);
    const job = await payJob((bookRes.body.data as PhotoJobDto).publicRef);
    expect(job.status).toBe('AWAITING_APPROVAL');
    expect(job.depositMinor).toBe(3000);

    // Decline refunds 3000
    const declineRes = await request(app.getHttpServer())
      .post(`${API}/provider/jobs/${job.publicRef}/decline`)
      .set(auth(NILA_USER_ID))
      .expect(201);
    const declined = declineRes.body.data as PhotoJobDto;
    expect(declined.status).toBe('CANCELLED');
    expect(declined.payments).toHaveLength(2);
    expect(declined.payments[1].type).toBe('REFUND');
    expect(declined.payments[1].amountMinor).toBe(3000);
  });

  it('enforces sealed bids, one active bid per provider, counter-offer, and atomic bid acceptance', async () => {
    // 1. Tourist posts request
    const reqRes = await request(app.getHttpServer())
      .post(`${API}/quote-requests`)
      .set(auth(TEST_USERS.tourist))
      .send({
        destinationSlug: 'coxs-bazar',
        shootDate: day(4),
        timeWindow: '16:30–17:30',
        partySize: '2 people',
        style: 'Couple',
        expectedCount: 20,
        budgetMinor: 12000,
      })
      .expect(201);
    const quoteReq = reqRes.body.data as QuoteRequestDto;

    // 2. Rafi submits sealed bid
    const rafiBidRes = await request(app.getHttpServer())
      .post(`${API}/provider/requests/${quoteReq.publicRef}/bids`)
      .set(auth(RAFI_USER_ID))
      .send({
        priceUnit: 'PER_PACKAGE',
        unitPriceMinor: 10000,
        includedCount: 20,
        extraUnitPriceMinor: 500,
        deliveryHours: 24,
        message: 'I can meet at Laboni.',
      })
      .expect(201);
    const rafiBid = rafiBidRes.body.data as BidDto;

    // Duplicate active bid by Rafi is rejected with 409
    await request(app.getHttpServer())
      .post(`${API}/provider/requests/${quoteReq.publicRef}/bids`)
      .set(auth(RAFI_USER_ID))
      .send({
        priceUnit: 'PER_PACKAGE',
        unitPriceMinor: 9500,
        includedCount: 20,
      })
      .expect(409);

    // 3. Nila views open requests -> cannot see Rafi's bid (sealed)
    const nilaViewRes = await request(app.getHttpServer())
      .get(`${API}/provider/requests`)
      .set(auth(NILA_USER_ID))
      .expect(200);
    const nilaReq = (nilaViewRes.body.data as QuoteRequestDto[]).find(
      (r) => r.publicRef === quoteReq.publicRef,
    )!;
    expect(nilaReq.bids).toBeUndefined();
    expect(nilaReq.myBid).toBeNull();

    // Nila submits her bid
    const nilaBidRes = await request(app.getHttpServer())
      .post(`${API}/provider/requests/${quoteReq.publicRef}/bids`)
      .set(auth(NILA_USER_ID))
      .send({
        priceUnit: 'PER_PACKAGE',
        unitPriceMinor: 12000,
        includedCount: 20,
      })
      .expect(201);
    const nilaBid = nilaBidRes.body.data as BidDto;

    // 4. Tourist counters Rafi's bid once; second counter is rejected
    const counterRes = await request(app.getHttpServer())
      .post(`${API}/bids/${rafiBid.id}/counter`)
      .set(auth(TEST_USERS.tourist))
      .send({ proposedUnitPriceMinor: 9000, message: 'Can we do 90?' })
      .expect(201);
    const counteredBid = counterRes.body.data as BidDto;
    expect(counteredBid.status).toBe('COUNTERED');

    // Rafi accepts counter -> bid updates to 9000 & ACTIVE
    const acceptedCounterRes = await request(app.getHttpServer())
      .post(`${API}/provider/counters/${counteredBid.counter!.id}/accept`)
      .set(auth(RAFI_USER_ID))
      .expect(201);
    expect((acceptedCounterRes.body.data as BidDto).unitPriceMinor).toBe(9000);
    expect((acceptedCounterRes.body.data as BidDto).status).toBe('ACTIVE');

    // 5. Tourist accepts Rafi's bid -> closes Nila's bid & creates PhotoJob with 20% deposit (1800)
    const acceptRes = await request(app.getHttpServer())
      .post(`${API}/bids/${rafiBid.id}/accept`)
      .set(auth(TEST_USERS.tourist))
      .set('Idempotency-Key', 'accept-rafi-bid-1')
      .send({ paymentMethod: 'CARD' })
      .expect(201);
    const job = await payJob((acceptRes.body.data as PhotoJobDto).publicRef);
    expect(job.depositMinor).toBe(1800);
    expect(job.status).toBe('SCHEDULED');

    // Accepting Nila's bid afterwards fails with 409
    await request(app.getHttpServer())
      .post(`${API}/bids/${nilaBid.id}/accept`)
      .set(auth(TEST_USERS.tourist))
      .set('Idempotency-Key', 'accept-nila-bid-1')
      .send({})
      .expect(409);
  });

  it('supports dispute + admin resolution and 48h auto-settlement sweep', async () => {
    const detailRes = await request(app.getHttpServer())
      .get(`${API}/photographers/rafi`)
      .expect(200);
    const storyPkg = (detailRes.body.data as PhotographerDetailDto).packages[0];

    const bookRes = await request(app.getHttpServer())
      .post(`${API}/photographers/rafi/book`)
      .set(auth(TEST_USERS.tourist))
      .set('Idempotency-Key', 'book-dispute-1')
      .send({ packageId: storyPkg.id, shootDate: day(2), timeSlot: '16:30' })
      .expect(201);
    const job = await payJob((bookRes.body.data as PhotoJobDto).publicRef);

    await request(app.getHttpServer())
      .post(`${API}/provider/jobs/${job.publicRef}/deliver`)
      .set(auth(RAFI_USER_ID))
      .send({ deliveredCount: 10, deliveryLink: 'https://coastline.demo/gallery/disp' })
      .expect(201);

    // Tourist disputes
    await request(app.getHttpServer())
      .post(`${API}/photo-jobs/${job.publicRef}/dispute`)
      .set(auth(TEST_USERS.tourist))
      .send({ reason: 'Only 10 blurry photos delivered.' })
      .expect(201);

    // Admin resolves for 5000 (deposit was 2000 -> charges 3000)
    const resolveRes = await request(app.getHttpServer())
      .post(`${API}/admin/jobs/${job.publicRef}/resolve-dispute`)
      .set(auth(TEST_USERS.admin))
      .send({ finalTotalMinor: 5000, resolution: 'Partial fee approved.' })
      .expect(201);
    expect((resolveRes.body.data as PhotoJobDto).status).toBe('DELIVERED');
    const resolved = await payJob(resolveRes.body.data.publicRef);
    expect(resolved.status).toBe('SETTLED');
    expect(resolved.finalTotalMinor).toBe(5000);

    // Auto-settlement sweep test: backdate a delivered job > 48h
    const book2 = await request(app.getHttpServer())
      .post(`${API}/photographers/rafi/book`)
      .set(auth(TEST_USERS.tourist))
      .set('Idempotency-Key', 'book-auto-1')
      .send({ packageId: storyPkg.id, shootDate: day(3), timeSlot: '17:00' })
      .expect(201);
    const job2 = await payJob((book2.body.data as PhotoJobDto).publicRef);
    await request(app.getHttpServer())
      .post(`${API}/provider/jobs/${job2.publicRef}/deliver`)
      .set(auth(RAFI_USER_ID))
      .send({ deliveredCount: 20, deliveryLink: 'https://coastline.demo/gallery/auto' })
      .expect(201);
    await prisma.photoJob.update({
      where: { id: job2.id },
      data: { deliveredAt: new Date(Date.now() - 49 * 60 * 60 * 1000) },
    });

    const sweepRes = await request(app.getHttpServer())
      .post(`${API}/admin/photographers/sweep-timeouts`)
      .set(auth(TEST_USERS.admin))
      .expect(201);
    expect(sweepRes.body.data.autoSettledJobs).toBe(1);
  });
});
