import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type {
  AdminDestinationDto,
  AdminProviderDetailDto,
  AuditEventPageDto,
  DeskLookupDto,
  ListingRevisionDto,
  PortalAlertDto,
  PortalListingDetailDto,
} from '@coastline/api-contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TEST_DESTINATION,
  TEST_USERS,
  auth,
  createTestApp,
  testDbReady,
} from '../../common/testing/integration-fixture';
import { reseedTestDatabase } from '../catalogue/testing/test-database';
import { buildRevisionDiff } from './portal-listings.service';

const describeDb = testDbReady() ? describe : describe.skip;
const TIMEOUT = 30_000;
const API = '/api/v1';

const OTHER_DEST = '40000000-0000-4000-8000-000000000099';
const USERS = {
  applicant: '00000000-0000-4000-8000-0000000000b1',
  owner: '00000000-0000-4000-8000-0000000000b2',
  staff: '00000000-0000-4000-8000-0000000000b3',
  otherOwner: '00000000-0000-4000-8000-0000000000b4',
  desk: '00000000-0000-4000-8000-0000000000b5',
  otherDesk: '00000000-0000-4000-8000-0000000000b6',
};
const PROVIDER_A = '50000000-0000-4000-8000-0000000000b1';
const PROVIDER_B = '50000000-0000-4000-8000-0000000000b2';

describe('buildRevisionDiff (unit)', () => {
  it('computes before/after diffs and marks only modified fields as changed', () => {
    const diff = buildRevisionDiff(
      {
        title: 'Old Kayak Tour',
        titleBn: null,
        summary: 'Short summary',
        description: 'Original description',
        fromPriceMinor: 100000,
        cancellationPolicy: { freeUntilHours: 6 },
      },
      {
        title: 'Sunset Kayak Tour',
        summary: 'Short summary',
        fromPriceMinor: 120000,
      },
    );

    expect(diff).toHaveLength(3);
    expect(diff.find((d) => d.field === 'title')).toMatchObject({
      before: 'Old Kayak Tour',
      after: 'Sunset Kayak Tour',
      changed: true,
    });
    expect(diff.find((d) => d.field === 'summary')?.changed).toBe(false);
    expect(diff.find((d) => d.field === 'fromPriceMinor')).toMatchObject({
      before: '100000',
      after: '120000',
      changed: true,
    });
  });
});

describeDb('Role-scoped operational portals (Admin, Provider, Desk)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, TIMEOUT);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);
    await prisma.destination.create({
      data: {
        id: OTHER_DEST,
        slug: 'sylhet-test',
        name: 'Sylhet Test',
        tagline: 'Tea gardens',
        latitude: 24.89,
        longitude: 91.87,
      },
    });
    await prisma.user.createMany({
      data: [
        {
          id: USERS.applicant,
          username: 'rp_applicant',
          name: 'Applicant Tourist',
          role: 'TOURIST',
        },
        { id: USERS.owner, username: 'rp_owner', name: 'Owner A', role: 'PROVIDER' },
        { id: USERS.staff, username: 'rp_staff', name: 'Staff A', role: 'PROVIDER' },
        { id: USERS.otherOwner, username: 'rp_other_owner', name: 'Owner B', role: 'PROVIDER' },
        { id: USERS.desk, username: 'rp_desk_cox', name: 'Desk Cox', role: 'DESK' },
        { id: USERS.otherDesk, username: 'rp_desk_sylhet', name: 'Desk Sylhet', role: 'DESK' },
      ],
    });
    await prisma.provider.createMany({
      data: [
        {
          id: PROVIDER_A,
          publicId: 'PRV-RP-A',
          name: 'Coastal Boats A',
          destinationId: TEST_DESTINATION,
          status: 'APPROVED',
        },
        {
          id: PROVIDER_B,
          publicId: 'PRV-RP-B',
          name: 'Coastal Boats B',
          destinationId: TEST_DESTINATION,
          status: 'APPROVED',
        },
      ],
    });
    await prisma.providerServiceType.createMany({
      data: [
        { providerId: PROVIDER_A, listingType: 'BOAT', status: 'APPROVED' },
        { providerId: PROVIDER_B, listingType: 'BOAT', status: 'APPROVED' },
      ],
    });
    await prisma.providerMember.createMany({
      data: [
        { providerId: PROVIDER_A, userId: USERS.owner, role: 'OWNER' },
        { providerId: PROVIDER_A, userId: USERS.staff, role: 'STAFF' },
        { providerId: PROVIDER_B, userId: USERS.otherOwner, role: 'OWNER' },
      ],
    });
    await prisma.deskAssignment.createMany({
      data: [
        { userId: USERS.desk, destinationId: TEST_DESTINATION },
        { userId: USERS.otherDesk, destinationId: OTHER_DEST },
      ],
    });
  }, TIMEOUT);

  afterAll(async () => {
    await app?.close();
  });

  it(
    'enforces RBAC: tourist gets 403 on admin/desk/provider operational routes but can apply as provider',
    async () => {
      await request(app.getHttpServer())
        .get(`${API}/admin/providers`)
        .set(auth(TEST_USERS.tourist))
        .expect(403);
      await request(app.getHttpServer())
        .get(`${API}/desk/alerts`)
        .set(auth(TEST_USERS.tourist))
        .expect(403);
      await request(app.getHttpServer())
        .get(`${API}/provider/listings`)
        .set(auth(TEST_USERS.tourist))
        .expect(403);

      const applied = await request(app.getHttpServer())
        .post(`${API}/provider/applications`)
        .set(auth(USERS.applicant))
        .send({
          name: 'Island Kayak Co',
          destinationId: TEST_DESTINATION,
          phone: '+8801700000111',
          serviceTypes: ['BOAT'],
        })
        .expect(201);

      const provider = applied.body.data as AdminProviderDetailDto;
      expect(provider.status).toBe('APPLIED');
      expect(provider.members[0]?.role).toBe('OWNER');

      // Admin approves application
      const approved = await request(app.getHttpServer())
        .post(`${API}/admin/providers/${provider.id}/decision`)
        .set(auth(TEST_USERS.admin))
        .send({ action: 'approve' })
        .expect(201);
      expect((approved.body.data as AdminProviderDetailDto).status).toBe('APPROVED');
    },
    TIMEOUT,
  );

  it(
    'enforces OWNER vs STAFF permissions, provider 404 isolation, and ListingRevision live preservation',
    async () => {
      // STAFF cannot create listings
      await request(app.getHttpServer())
        .post(`${API}/provider/listings`)
        .set(auth(USERS.staff))
        .send({
          providerId: PROVIDER_A,
          destinationId: TEST_DESTINATION,
          type: 'BOAT',
          bookingMode: 'DEPARTURE',
          title: 'Blocked by staff',
          summary: 'Summary',
          description: 'Desc',
          fromPriceMinor: 50000,
        })
        .expect(403);

      // OWNER creates & submits listing
      const createdRes = await request(app.getHttpServer())
        .post(`${API}/provider/listings`)
        .set(auth(USERS.owner))
        .send({
          providerId: PROVIDER_A,
          destinationId: TEST_DESTINATION,
          type: 'BOAT',
          bookingMode: 'DEPARTURE',
          title: 'Lagoon Boat Ride',
          summary: 'Calm lagoon cruise',
          description: 'A 1-hour wooden boat cruise.',
          fromPriceMinor: 80000,
          submitForReview: true,
        })
        .expect(201);
      const listing = createdRes.body.data as PortalListingDetailDto;
      expect(listing.status).toBe('PENDING_REVIEW');

      // Other provider receives 404 (no ID enumeration)
      await request(app.getHttpServer())
        .get(`${API}/provider/listings/${listing.id}`)
        .set(auth(USERS.otherOwner))
        .expect(404);

      // Admin approves listing
      await request(app.getHttpServer())
        .post(`${API}/admin/listings/${listing.id}/decision`)
        .set(auth(TEST_USERS.admin))
        .send({ action: 'approve' })
        .expect(201);

      // OWNER adds offering with slots
      const withOffering = await request(app.getHttpServer())
        .post(`${API}/provider/listings/${listing.id}/offerings`)
        .set(auth(USERS.owner))
        .send({
          name: 'Morning Boat',
          priceMinor: 80000,
          priceUnit: 'PER_SEAT',
          capacity: 8,
          startTimes: ['09:00'],
        })
        .expect(201);
      const offeringId = (withOffering.body.data as PortalListingDetailDto).offerings[0].id;
      const slot = await prisma.offeringSlot.findFirstOrThrow({ where: { offeringId } });

      // STAFF CAN block a slot, but CANNOT change offering price
      await request(app.getHttpServer())
        .post(`${API}/provider/slots/${slot.id}/block`)
        .set(auth(USERS.staff))
        .send({ isBlocked: true })
        .expect(201);
      await request(app.getHttpServer())
        .patch(`${API}/provider/offerings/${offeringId}`)
        .set(auth(USERS.staff))
        .send({ priceMinor: 99999 })
        .expect(403);

      // Editing ACTIVE listing creates a PENDING ListingRevision while live title stays unchanged
      const editRes = await request(app.getHttpServer())
        .patch(`${API}/provider/listings/${listing.id}`)
        .set(auth(USERS.owner))
        .send({ title: 'Sunset Lagoon Cruise', fromPriceMinor: 95000 })
        .expect(200);
      const afterEdit = editRes.body.data as PortalListingDetailDto;
      expect(afterEdit.title).toBe('Lagoon Boat Ride');
      expect(afterEdit.pendingRevision?.status).toBe('PENDING');

      const revId = afterEdit.pendingRevision!.id;
      const approvedRev = await request(app.getHttpServer())
        .post(`${API}/admin/revisions/${revId}/decision`)
        .set(auth(TEST_USERS.admin))
        .send({ action: 'approve' })
        .expect(201);
      expect((approvedRev.body.data as ListingRevisionDto).status).toBe('APPROVED');

      // Now live listing reflects approved revision
      const live = await prisma.listing.findUniqueOrThrow({ where: { id: listing.id } });
      expect(live.title).toBe('Sunset Lagoon Cruise');
      expect(live.fromPriceMinor).toBe(95000);
    },
    TIMEOUT,
  );

  it(
    'enforces DESK destination scope on alerts and ACT-* offering ticket lookup/check-in',
    async () => {
      // Desk Cox can create an alert in Cox's Bazar, but gets 404 for Sylhet
      const alertRes = await request(app.getHttpServer())
        .post(`${API}/desk/alerts`)
        .set(auth(USERS.desk))
        .send({
          destinationId: TEST_DESTINATION,
          kind: 'SEA',
          severity: 'CAUTION',
          title: 'Strong afternoon surf',
        })
        .expect(201);
      const alert = alertRes.body.data as PortalAlertDto;
      expect(alert.isActiveNow).toBe(true);

      await request(app.getHttpServer())
        .post(`${API}/desk/alerts`)
        .set(auth(USERS.desk))
        .send({
          destinationId: OTHER_DEST,
          kind: 'NOTICE',
          severity: 'INFO',
          title: 'Out of scope alert',
        })
        .expect(404);

      // Other desk cannot end Cox's Bazar alert
      await request(app.getHttpServer())
        .post(`${API}/desk/alerts/${alert.id}/end`)
        .set(auth(USERS.otherDesk))
        .expect(404);

      // Desk Cox can look up and check in an ACT-* booking in Cox's Bazar; Other desk gets 404
      const listing = await prisma.listing.create({
        data: {
          publicId: 'LST-DESK-ACT',
          slug: 'desk-boat-act',
          providerId: PROVIDER_A,
          destinationId: TEST_DESTINATION,
          type: 'BOAT',
          bookingMode: 'DEPARTURE',
          status: 'ACTIVE',
          title: 'Desk Boat',
          summary: 'Summary',
          description: 'Desc',
          fromPriceMinor: 50000,
        },
      });
      await prisma.offeringBooking.create({
        data: {
          publicRef: 'ACT-DESK01',
          touristId: TEST_USERS.tourist,
          listingId: listing.id,
          providerId: PROVIDER_A,
          destinationId: TEST_DESTINATION,
          status: 'CONFIRMED',
          totalMinor: 50000,
        },
      });

      await request(app.getHttpServer())
        .post(`${API}/desk/lookup`)
        .set(auth(USERS.otherDesk))
        .send({ query: 'ACT-DESK01' })
        .expect(404);

      const lookupRes = await request(app.getHttpServer())
        .post(`${API}/desk/lookup`)
        .set(auth(USERS.desk))
        .send({ query: 'ACT-DESK01' })
        .expect(201);
      expect((lookupRes.body.data as DeskLookupDto).kind).toBe('offering');

      const checkInRes = await request(app.getHttpServer())
        .post(`${API}/desk/bookings/ACT-DESK01/check-in`)
        .set(auth(USERS.desk))
        .expect(201);
      const checked = checkInRes.body.data as DeskLookupDto;
      expect(checked.kind === 'offering' && checked.booking.status).toBe('CHECKED_IN');
    },
    TIMEOUT,
  );

  it(
    'allows Admin destination CRUD, visibility hiding, settings updates, and audit log search',
    async () => {
      const createDest = await request(app.getHttpServer())
        .post(`${API}/admin/destinations`)
        .set(auth(TEST_USERS.admin))
        .send({
          slug: 'kuakata',
          name: 'Kuakata',
          tagline: 'Sunrise and sunset over the sea',
          accent: 'SEA',
          latitude: 21.8167,
          longitude: 90.1167,
        })
        .expect(201);
      const dest = createDest.body.data as AdminDestinationDto;

      // Appears publicly on Explore API
      const pub1 = await request(app.getHttpServer()).get(`${API}/destinations`).expect(200);
      expect((pub1.body.data as Array<{ slug: string }>).some((d) => d.slug === 'kuakata')).toBe(
        true,
      );

      // Hide destination -> disappears from public list
      await request(app.getHttpServer())
        .patch(`${API}/admin/destinations/${dest.id}`)
        .set(auth(TEST_USERS.admin))
        .send({ isActive: false })
        .expect(200);
      const pub2 = await request(app.getHttpServer()).get(`${API}/destinations`).expect(200);
      expect((pub2.body.data as Array<{ slug: string }>).some((d) => d.slug === 'kuakata')).toBe(
        false,
      );

      // Settings validation & update
      await request(app.getHttpServer())
        .patch(`${API}/admin/settings`)
        .set(auth(TEST_USERS.admin))
        .send({ settings: [{ key: 'default_commission_bps', value: 99999 }] })
        .expect(422);

      await request(app.getHttpServer())
        .patch(`${API}/admin/settings`)
        .set(auth(TEST_USERS.admin))
        .send({ settings: [{ key: 'default_commission_bps', value: 1200 }] })
        .expect(200);

      await request(app.getHttpServer())
        .patch(`${API}/admin/settings`)
        .set(auth(TEST_USERS.admin))
        .send({
          settings: [
            { key: 'desk_open_hour', value: 9 },
            { key: 'desk_close_hour', value: 9 },
          ],
        })
        .expect(422);
      await request(app.getHttpServer())
        .patch(`${API}/admin/settings`)
        .set(auth(TEST_USERS.admin))
        .send({ settings: [{ key: 'desk_open_hour', value: 9.5 }] })
        .expect(422);
      await request(app.getHttpServer())
        .patch(`${API}/admin/settings`)
        .set(auth(TEST_USERS.admin))
        .send({
          settings: [
            { key: 'desk_open_hour', value: 22 },
            { key: 'desk_close_hour', value: 6 },
          ],
        })
        .expect(200);
      // Audit log contains our destination and setting transitions
      const auditRes = await request(app.getHttpServer())
        .get(`${API}/admin/audit-events?limit=20`)
        .set(auth(TEST_USERS.admin))
        .expect(200);
      const page = auditRes.body.data as AuditEventPageDto;
      const actions = page.items.map((e) => e.action);
      expect(actions).toContain('place.destination.created');
      expect(actions).toContain('platform.settings.updated');
    },
    TIMEOUT,
  );

  it(
    'enforces strict per-vertical ProviderServiceType isolation across Dining, Ride, and Photographer APIs',
    async () => {
      const diningUserId = '00000000-0000-4000-8000-000000000077';
      const rideUserId = '00000000-0000-4000-8000-000000000078';
      const diningProviderId = '50000000-0000-4000-8000-000000000077';
      const rideProviderId = '50000000-0000-4000-8000-000000000078';

      await prisma.user.createMany({
        data: [
          {
            id: diningUserId,
            username: 'rp_pure_dining',
            name: 'Pure Dining Owner',
            email: 'pure.dining@test.demo',
            role: 'PROVIDER',
          },
          {
            id: rideUserId,
            username: 'rp_pure_ride',
            name: 'Pure Ride Owner',
            email: 'pure.ride@test.demo',
            role: 'PROVIDER',
          },
        ],
      });
      await prisma.provider.createMany({
        data: [
          {
            id: diningProviderId,
            publicId: 'PRV-PURE-DIN',
            name: 'Pure Dining Co',
            destinationId: TEST_DESTINATION,
            status: 'APPROVED',
          },
          {
            id: rideProviderId,
            publicId: 'PRV-PURE-RID',
            name: 'Pure Ride Co',
            destinationId: TEST_DESTINATION,
            status: 'APPROVED',
          },
        ],
      });
      await prisma.providerMember.createMany({
        data: [
          { providerId: diningProviderId, userId: diningUserId, role: 'OWNER' },
          { providerId: rideProviderId, userId: rideUserId, role: 'OWNER' },
        ],
      });
      await prisma.providerServiceType.createMany({
        data: [
          { providerId: diningProviderId, listingType: 'DINING', status: 'APPROVED' },
          { providerId: rideProviderId, listingType: 'RIDE', status: 'APPROVED' },
        ],
      });

      // Dining-only provider is blocked from Ride & Photographer APIs and RIDE_JOB bookings
      await request(app.getHttpServer())
        .get(`${API}/provider/rides/requests`)
        .set(auth(diningUserId))
        .expect(403);
      await request(app.getHttpServer())
        .get(`${API}/provider/requests`)
        .set(auth(diningUserId))
        .expect(403);
      await request(app.getHttpServer())
        .get(`${API}/provider/bookings?engine=RIDE_JOB`)
        .set(auth(diningUserId))
        .expect(403);
      await request(app.getHttpServer())
        .get(`${API}/provider/venues`)
        .set(auth(diningUserId))
        .expect(200);

      // Ride-only provider is blocked from Dining & Photographer APIs, allowed on Ride APIs
      await request(app.getHttpServer())
        .get(`${API}/provider/venues`)
        .set(auth(rideUserId))
        .expect(403);
      await request(app.getHttpServer())
        .get(`${API}/provider/food-orders`)
        .set(auth(rideUserId))
        .expect(403);
      await request(app.getHttpServer())
        .get(`${API}/provider/bookings?engine=FOOD`)
        .set(auth(rideUserId))
        .expect(403);
      await request(app.getHttpServer())
        .get(`${API}/provider/rides/requests`)
        .set(auth(rideUserId))
        .expect(200);

      // GET /demo/users returns serviceTypes for provider accounts
      const demoRes = await request(app.getHttpServer()).get(`${API}/demo/users`).expect(200);
      const rideDemo = (
        demoRes.body.data as Array<{ id: string; providers?: Array<{ serviceTypes?: string[] }> }>
      ).find((u) => u.id === rideUserId);
      expect(rideDemo?.providers?.[0]?.serviceTypes).toContain('RIDE');
    },
    TIMEOUT,
  );
});
