import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TEST_DESTINATION,
  TEST_USERS,
  auth,
  createTestApp,
  testDbReady,
} from '../../common/testing/integration-fixture';
import { reseedTestDatabase } from '../catalogue/testing/test-database';
import { CheckoutSessionService } from './checkout-session.service';

const describeDb = testDbReady() ? describe : describe.skip;
const API = '/api/v1';
describeDb('job checkout and payment purpose', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let providerId: string;
  let profileId: string;
  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, 60_000);
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    await reseedTestDatabase(prisma);
    const provider = await prisma.provider.create({
      data: {
        publicId: 'PRV-JOB-CHECKOUT',
        name: 'Job checkout provider',
        destinationId: TEST_DESTINATION,
        status: 'APPROVED',
      },
    });
    providerId = provider.id;
    const profile = await prisma.photographerProfile.create({
      data: {
        publicId: 'checkout-photo',
        providerId,
        specialty: 'Beach',
        bio: 'Synthetic test profile',
        coverImage: 'coxs_laboni',
        isPublished: true,
        bookingMode: 'INSTANT_BOOK',
      },
    });
    profileId = profile.id;
  }, 60_000);
  const http = () => request(app.getHttpServer());
  const user = () => auth(TEST_USERS.tourist);
  async function seedJob(kind: 'photo' | 'ride') {
    if (kind === 'photo') {
      const pkg = await prisma.photographerPackage.create({
        data: {
          photographerId: profileId,
          code: 'checkout',
          name: 'Checkout package',
          priceUnit: 'PER_PACKAGE',
          unitPriceMinor: 10000,
          includedCount: 20,
          durationMinutes: 30,
          deliveryHours: 24,
          format: 'JPEG',
        },
      });
      const result = await http()
        .post(`${API}/photographers/checkout-photo/book`)
        .set(user())
        .set('Idempotency-Key', randomUUID())
        .send({ packageId: pkg.id, shootDate: '2027-01-02', timeSlot: '10:00' })
        .expect(201);
      expect(result.body.data).toMatchObject({ status: 'PENDING_PAYMENT', payments: [] });
      return prisma.photoJob.findUniqueOrThrow({ where: { id: result.body.data.id } });
    }
    const req = await prisma.rideQuoteRequest.create({
      data: {
        publicRef: `RREQ-${randomUUID().slice(0, 8).toUpperCase()}`,
        touristId: TEST_USERS.tourist,
        destinationId: TEST_DESTINATION,
        vehicleType: 'CAR',
        rideDate: '2027-01-02',
        timeWindow: '10:00',
        pickupPoint: 'A',
        dropoffPoint: 'B',
        bidsCloseAt: new Date(Date.now() + 86_400_000),
      },
    });
    const bid = await prisma.rideBid.create({
      data: {
        requestId: req.id,
        providerId,
        vehicleType: 'CAR',
        vehicleLabel: 'Test car',
        priceUnit: 'PER_TRIP',
        unitPriceMinor: 10000,
        estimatedTotalMinor: 10000,
      },
    });
    const result = await http()
      .post(`${API}/rides/bids/${bid.id}/accept`)
      .set(user())
      .set('Idempotency-Key', randomUUID())
      .send({})
      .expect(201);
    expect(result.body.data).toMatchObject({
      status: 'PENDING_DEPOSIT',
      depositPaidMinor: 0,
      payments: [],
    });
    return prisma.rideJob.findUniqueOrThrow({ where: { id: result.body.data.id } });
  }
  async function hold(kind: string, ref: string, key = randomUUID()) {
    return http()
      .post(`${API}/checkout`)
      .set(user())
      .set('Idempotency-Key', key)
      .send({ kind, request: { ref } })
      .expect(201);
  }
  async function pay(ref: string) {
    return (
      await http()
        .post(`${API}/checkout/${ref}/pay`)
        .set(user())
        .send({ method: 'CARD' })
        .expect(200)
    ).body.data;
  }
  const answer = (externalRef: string, result: 'approve' | 'decline') =>
    http().post(`${API}/payments/sandbox/${externalRef}/${result}`).set(user());
  for (const kind of ['photo', 'ride'] as const) {
    it(`${kind}: holds, declines, resumes, approves deposit/balance once and balances the ledger`, async () => {
      const job = await seedJob(kind);
      const key = randomUUID();
      await hold(kind, job.publicRef, key);
      const replay = await hold(kind, job.publicRef, key);
      expect(replay.headers['idempotent-replayed']).toBe('true');
      await http()
        .get(`${API}/checkout/${job.publicRef}`)
        .set(auth(TEST_USERS.otherTourist))
        .expect(404);
      expect(await prisma.payment.count()).toBe(0);
      const first = await pay(job.publicRef);
      expect((await pay(job.publicRef)).gateway.externalRef).toBe(first.gateway.externalRef);
      await answer(first.gateway.externalRef, 'decline').expect(200);
      const second = await pay(job.publicRef);
      const approved = await answer(second.gateway.externalRef, 'approve').expect(200);
      expect(approved.body.data.payments.at(-1)).toMatchObject({
        purpose: 'DEPOSIT',
        status: 'SUCCEEDED',
        provider: 'SANDBOX',
        amountMinor: 2000,
      });
      await answer(second.gateway.externalRef, 'approve').expect(200);
      if (kind === 'photo')
        await prisma.photoJob.update({
          where: { id: job.id },
          data: { status: 'DELIVERED', finalTotalMinor: 10000, selectedCount: 20 },
        });
      else
        await prisma.rideJob.update({
          where: { id: job.id },
          data: { status: 'COMPLETED', finalTotalMinor: 10000, balanceMinor: 8000 },
        });
      await hold(kind, job.publicRef);
      // A replayed deposit callback cannot pay the new balance.
      await answer(second.gateway.externalRef, 'approve').expect(200);
      const expiring = await pay(job.publicRef);
      const expiredAt = new Date(Date.now() - 1000);
      if (kind === 'photo')
        await prisma.photoJob.update({ where: { id: job.id }, data: { holdExpiresAt: expiredAt } });
      else
        await prisma.rideJob.update({ where: { id: job.id }, data: { holdExpiresAt: expiredAt } });
      expect(await app.get(CheckoutSessionService).expireHolds()).toBe(1);
      expect(await app.get(CheckoutSessionService).expireHolds()).toBe(0);
      await answer(expiring.gateway.externalRef, 'approve').expect(409);
      await hold(kind, job.publicRef);
      const balance = await pay(job.publicRef);
      expect(balance.totalMinor).toBe(8000);
      const final = await answer(balance.gateway.externalRef, 'approve').expect(200);
      expect(final.body.data.payments.at(-1)).toMatchObject({
        purpose: 'BALANCE',
        status: 'SUCCEEDED',
        amountMinor: 8000,
      });
      await Promise.all([
        answer(balance.gateway.externalRef, 'approve').expect(200),
        answer(balance.gateway.externalRef, 'approve').expect(200),
      ]);
      expect(await prisma.payment.count({ where: { status: 'SUCCEEDED', type: 'CHARGE' } })).toBe(
        2,
      );
      const entries = await prisma.ledgerEntry.findMany({ include: { lines: true } });
      expect(entries).toHaveLength(2);
      for (const entry of entries)
        expect(entry.lines.reduce((n, line) => n + line.debitMinor - line.creditMinor, 0)).toBe(0);
      expect(await prisma.paymentAllocation.count()).toBe(2);
      expect(
        await prisma.auditEvent.count({
          where: {
            entityId: job.id,
            action: kind === 'photo' ? 'photo_job.paid' : 'ride.job.paid',
          },
        }),
      ).toBe(2);
    });
    it(`${kind}: expires the unpaid deposit once, fails pending charges and rejects late approval`, async () => {
      const job = await seedJob(kind);
      await hold(kind, job.publicRef);
      const step = await pay(job.publicRef);
      const time = new Date(Date.now() - 1000);
      if (kind === 'photo')
        await prisma.photoJob.update({ where: { id: job.id }, data: { holdExpiresAt: time } });
      else await prisma.rideJob.update({ where: { id: job.id }, data: { holdExpiresAt: time } });
      const sessions = app.get(CheckoutSessionService);
      expect(await sessions.expireHolds()).toBe(1);
      expect(await sessions.expireHolds()).toBe(0);
      expect(
        (
          await prisma.payment.findUniqueOrThrow({
            where: { externalRef: step.gateway.externalRef },
          })
        ).status,
      ).toBe('FAILED');
      await answer(step.gateway.externalRef, 'approve').expect(409);
      expect(await prisma.ledgerEntry.count()).toBe(0);
    });
  }
  it('fails an open photo balance when a dispute starts and rejects its late approval', async () => {
    const job = await seedJob('photo');
    await hold('photo', job.publicRef);
    const deposit = await pay(job.publicRef);
    await answer(deposit.gateway.externalRef, 'approve').expect(200);
    await prisma.photoJob.update({
      where: { id: job.id },
      data: { status: 'DELIVERED', selectedCount: 20, finalTotalMinor: 10000 },
    });
    await hold('photo', job.publicRef);
    const balance = await pay(job.publicRef);
    await http()
      .post(`${API}/photo-jobs/${job.publicRef}/dispute`)
      .set(user())
      .send({ reason: 'Please review these delivered photos.' })
      .expect(201);
    await answer(balance.gateway.externalRef, 'approve').expect(409);
    const payment = await prisma.payment.findUniqueOrThrow({
      where: { externalRef: balance.gateway.externalRef },
    });
    expect(payment.status).toBe('FAILED');
    expect(await prisma.ledgerEntry.count()).toBe(1);
    const detail = await http().get(`${API}/photo-jobs/${job.publicRef}`).set(user()).expect(200);
    expect(detail.body.data).toMatchObject({ status: 'DISPUTED', ticket: null });
  });
  it('backfills legacy full, table/job deposit and balance rows without rewriting ledger history', async () => {
    const sql = readFileSync(
      resolve(
        __dirname,
        '../../../../../packages/db/prisma/migrations/20261206170000_payment_purpose_job_checkout/migration.sql',
      ),
      'utf8',
    );
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('CREATE SCHEMA purpose_backfill_test');
      await tx.$executeRawUnsafe('SET LOCAL search_path TO purpose_backfill_test');
      await tx.$executeRawUnsafe(
        'CREATE TABLE payments (id text, external_ref text, reservation_id text, photo_job_id text, ride_job_id text, type text, status text)',
      );
      await tx.$executeRawUnsafe('CREATE TABLE photo_jobs (id text)');
      await tx.$executeRawUnsafe('CREATE TABLE ride_jobs (id text)');
      await tx.$executeRawUnsafe(
        "INSERT INTO payments(id, external_ref, reservation_id, photo_job_id, ride_job_id) VALUES ('full','SBX-BK-1',null,null,null), ('table','SBX-RS-1','r',null,null), ('photo','SBX-PJOB-1-DEP',null,'p',null), ('ride','SBX-RIDE-1-BAL',null,null,'r'), ('refund','SBX-REFUND-PJOB-1-DISP-BAL',null,'p',null)",
      );
      for (const statement of sql
        .replace(/--[^\n]*/g, '')
        .split(';')
        .filter((s) => s.trim()))
        await tx.$executeRawUnsafe(statement);
      const rows = await tx.$queryRawUnsafe<Array<{ id: string; purpose: string }>>(
        'SELECT id, purpose::text FROM payments ORDER BY id',
      );
      expect(Object.fromEntries(rows.map((r) => [r.id, r.purpose]))).toEqual({
        full: 'FULL',
        table: 'DEPOSIT',
        photo: 'DEPOSIT',
        ride: 'BALANCE',
        refund: 'BALANCE',
      });
      await tx.$executeRawUnsafe('DROP SCHEMA purpose_backfill_test CASCADE');
    });
  });
});
