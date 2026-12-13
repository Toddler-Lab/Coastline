import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  createTestApp,
  testDbReady,
  TEST_USERS,
  auth,
} from '../../common/testing/integration-fixture';
import { reseedTestDatabase } from '../catalogue/testing/test-database';
import { TOUR_PLANNER_PRESETS } from './fixtures/tour-planner.fixtures';
import { TourPlannerService } from './tour-planner.service';
import { PlannerRateLimitGuard } from './planner-rate-limit.guard';
import { OsrmRouteProvider } from './adapters/osrm-route.provider';
import { NominatimGeocodingProvider } from './adapters/nominatim-geocoding.provider';
const preset = TOUR_PLANNER_PRESETS[0];
const body = {
  origin: preset.origin,
  destination: preset.destination,
  checkpoints: [],
  geometry: {
    type: 'LineString',
    coordinates: [
      [0, 0],
      [1, 1],
    ],
  },
  geometrySource: 'Spoofed live route',
  isDemoGeometry: false,
  distanceMeters: 1,
  durationSeconds: 1,
};
const db = testDbReady() ? describe : describe.skip;
db('planner public sharing safeguards', () => {
  let app: INestApplication, prisma: PrismaService;
  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, 30000);
  beforeEach(async () => {
    await reseedTestDatabase(prisma);
  }, 30000);
  afterAll(async () => {
    await app?.close();
  }, 30000);
  const create = () =>
    request(app.getHttpServer())
      .post('/api/v1/tour-planner/routes')
      .set(auth(TEST_USERS.tourist))
      .send(body);
  it('requires a creator and recomputes every derived route value on the server', async () => {
    await request(app.getHttpServer()).post('/api/v1/tour-planner/routes').send(body).expect(401);
    const res = await create().expect(201),
      route = res.body.data;
    expect(route.geometry.coordinates[0]).toEqual([
      preset.origin.longitude,
      preset.origin.latitude,
    ]);
    expect(route.geometrySource).not.toBe(body.geometrySource);
    expect(route.isDemoGeometry).toBe(true);
    expect(route.durationSeconds).toBeNull();
    expect(route.distanceMeters).toBeNull();
    expect(route.canDelete).toBe(true);
    expect(route.isOwner).toBe(true);
    expect(route.canEdit).toBe(true);
    expect(route.expiresAt).toBeNull();
    const publicRead = await request(app.getHttpServer())
      .get(`/api/v1/tour-planner/routes/${route.shareCode}`)
      .expect(200);
    expect(publicRead.body.data.canDelete).toBe(false);
    expect(publicRead.body.data.isOwner).toBe(false);
    expect(publicRead.body.data.linkedRides).toBeUndefined();
  });
  it('allows creator/admin deletion, rejects foreign visitors and audits without keeping route labels', async () => {
    const res = await create().expect(201),
      code = res.body.data.shareCode;
    await request(app.getHttpServer())
      .delete(`/api/v1/tour-planner/routes/${code}`)
      .set(auth(TEST_USERS.otherTourist))
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/api/v1/tour-planner/routes/${code}`)
      .set(auth(TEST_USERS.tourist))
      .expect(200);
    await request(app.getHttpServer()).get(`/api/v1/tour-planner/routes/${code}`).expect(404);
    expect(
      await prisma.auditEvent.count({
        where: { entityId: res.body.data.id, action: 'tour_route.deleted' },
      }),
    ).toBe(1);
    const other = await create().expect(201);
    await request(app.getHttpServer())
      .delete(`/api/v1/tour-planner/routes/${other.body.data.shareCode}`)
      .set(auth(TEST_USERS.admin))
      .expect(200);
  });
  it('refuses expired public links immediately and purges private route content once', async () => {
    const res = await create().expect(201),
      route = res.body.data;
    await prisma.tourRoute.update({
      where: { id: route.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await request(app.getHttpServer())
      .get(`/api/v1/tour-planner/routes/${route.shareCode}`)
      .expect(404);
    const service = app.get(TourPlannerService);
    expect(await service.purgeExpiredRoutes()).toBe(1);
    expect(await service.purgeExpiredRoutes()).toBe(0);
    expect(await prisma.tourRoute.findUnique({ where: { id: route.id } })).toBeNull();
    expect(
      await prisma.auditEvent.count({
        where: { entityId: route.id, action: 'tour_route.expired' },
      }),
    ).toBe(1);
  });
  it('returns a real HTTP rate limit response with retry timing', async () => {
    let last;
    for (let i = 0; i < 61; i++)
      last = await request(app.getHttpServer()).get('/api/v1/tour-planner/presets');
    expect(last!.status).toBe(429);
    expect(last!.body.error.code).toBe('RATE_LIMITED');
    expect(Number(last!.headers['retry-after'])).toBeGreaterThan(0);
  });
  it('validates available time and interests at the API boundary', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/tour-planner/route')
      .send({ ...body, availableMinutes: 0 })
      .expect(400);
    const res = await request(app.getHttpServer())
      .post('/api/v1/tour-planner/route')
      .send({
        origin: preset.origin,
        destination: preset.destination,
        availableMinutes: 60,
        visitMinutes: 30,
        interests: ['NATURE'],
      })
      .expect(201);
    expect(res.body.data.schedule.availableMinutes).toBe(60);
    expect(res.body.data.schedule.stops.length).toBeLessThanOrEqual(2);
    expect(res.body.data.schedule.totalMinutes).toBeNull();
  });
});
describe('planner provider and abuse limits', () => {
  it('uses a bounded sliding window per IP and operation class', () => {
    const limiter = new PlannerRateLimitGuard({ get: () => 2 } as unknown as ConfigService);
    expect(limiter.check('a', 'write', 0).allowed).toBe(true);
    expect(limiter.check('a', 'write', 1).allowed).toBe(true);
    expect(limiter.check('a', 'write', 2)).toEqual({ allowed: false, retryAfterSeconds: 60 });
    expect(limiter.check('b', 'write', 2).allowed).toBe(true);
    expect(limiter.check('a', 'read', 2).allowed).toBe(true);
    expect(limiter.check('a', 'write', 60001).allowed).toBe(true);
  });
  it('does not contact external providers by default, in tests or during autocomplete', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('External network forbidden'));
    try {
      const config = { get: () => undefined } as unknown as ConfigService;
      expect(
        (await new OsrmRouteProvider(config).computeRoute([preset.origin, preset.destination]))
          .isDemoGeometry,
      ).toBe(true);
      await new NominatimGeocodingProvider(
        { destination: { findMany: async () => [] }, spot: { findMany: async () => [] } } as never,
        { get: () => 'hybrid' } as unknown as ConfigService,
      ).search('Unknown search');
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      fetchMock.mockRestore();
    }
  });
});
