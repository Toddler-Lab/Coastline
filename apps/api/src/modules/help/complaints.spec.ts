import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type {
  ComplaintOwnDto,
  ComplaintOwnSummaryDto,
  ComplaintStaffDto,
  ComplaintStaffRowDto,
} from '@coastline/api-contracts';
import { acknowledgeDue } from './complaints.rules';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TEST_DESTINATION,
  TEST_USERS,
  auth,
  createTestApp,
  testDbReady,
} from '../../common/testing/integration-fixture';
import { reseedTestDatabase } from '../catalogue/testing/test-database';
import { ComplaintsService } from './complaints.service';

const describeDb = testDbReady() ? describe : describe.skip;
const TIMEOUT = 30_000;
const API = '/api/v1';
const DAY = 86_400_000;

const OTHER_DESTINATION = '40000000-0000-4000-8000-0000000000e9';
const USERS = {
  desk: '00000000-0000-4000-8000-0000000000e1',
  otherDesk: '00000000-0000-4000-8000-0000000000e2',
  provider: '00000000-0000-4000-8000-0000000000e3',
  inactiveAdmin: '00000000-0000-4000-8000-0000000000e4',
};
const MEDIA = {
  complaint: '72000000-0000-4000-8000-0000000000e1',
  lostFound: '72000000-0000-4000-8000-0000000000e2',
};

const INTERNAL = 'Vendor has two earlier warnings; check CCTV before replying';
const ESCALATION = 'Possible repeat offender, needs operations review';
const PUBLIC_NOTE = 'We have spoken to the vendor and are checking the receipt.';

describeDb('complaints (WP-22) and desk queue (WP-23)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const post = (path: string, user: string, body: object = {}) =>
    request(app.getHttpServer()).post(`${API}${path}`).set(auth(user)).send(body);
  const get = (path: string, user: string) =>
    request(app.getHttpServer()).get(`${API}${path}`).set(auth(user));

  const file = (user: string = TEST_USERS.tourist, extra: object = {}) =>
    post('/complaints', user, {
      destination: 'coxs-bazar',
      spot: 'kolatoli',
      category: 'OVERCHARGING',
      description: 'Charged Tk 900 for a sunbed listed at Tk 300 per hour.',
      ...extra,
    });

  const fileRef = async (extra: object = {}): Promise<string> => {
    const res = await file(TEST_USERS.tourist, extra);
    expect(res.status).toBe(201);
    return (res.body.data as ComplaintOwnDto).ref;
  };

  const auditActions = async (ref: string) => {
    const complaint = await prisma.complaint.findUniqueOrThrow({ where: { publicRef: ref } });
    const rows = await prisma.auditEvent.findMany({
      where: { entityType: 'complaint', entityId: complaint.id },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => row.action);
  };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, TIMEOUT);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);
    await prisma.destination.create({
      data: {
        id: OTHER_DESTINATION,
        slug: 'elsewhere-cmp',
        name: 'Elsewhere',
        tagline: 't',
        latitude: 24,
        longitude: 91,
      },
    });
    await prisma.user.createMany({
      data: [
        { id: USERS.desk, username: 'comp_desk', name: 'Desk', role: 'DESK' },
        { id: USERS.otherDesk, username: 'comp_other_desk', name: 'Other Desk', role: 'DESK' },
        { id: USERS.provider, username: 'comp_provider', name: 'Provider', role: 'PROVIDER' },
        {
          id: USERS.inactiveAdmin,
          username: 'comp_inactive_admin',
          name: 'Former Admin',
          role: 'ADMIN',
          isActive: false,
        },
      ],
    });
    await prisma.deskAssignment.createMany({
      data: [
        { userId: USERS.desk, destinationId: TEST_DESTINATION },
        { userId: USERS.otherDesk, destinationId: OTHER_DESTINATION },
      ],
    });
    await prisma.order.createMany({
      data: [
        {
          publicRef: 'CL-OWN00001',
          touristId: TEST_USERS.tourist,
          subtotalMinor: 30000,
          totalMinor: 30000,
        },
        {
          publicRef: 'CL-OTHER0001',
          touristId: TEST_USERS.otherTourist,
          subtotalMinor: 30000,
          totalMinor: 30000,
        },
      ],
    });
    await prisma.media.createMany({
      data: [
        {
          id: MEDIA.complaint,
          ownerUserId: TEST_USERS.tourist,
          storageKey: 'test/complaint-photo',
          mime: 'image/webp',
          bytes: 100,
          width: 10,
          height: 10,
          purpose: 'COMPLAINT',
          visibility: 'PRIVATE',
        },
        {
          id: MEDIA.lostFound,
          ownerUserId: TEST_USERS.tourist,
          storageKey: 'test/lost-found-photo',
          mime: 'image/webp',
          bytes: 100,
          width: 10,
          height: 10,
          purpose: 'LOST_FOUND',
          visibility: 'PRIVATE',
        },
      ],
    });
  }, TIMEOUT);

  afterAll(async () => {
    await app?.close();
  });

  /* ---------------------------------------------------------------------- */
  /* Filing                                                                 */
  /* ---------------------------------------------------------------------- */

  it('snapshots configured operating-hour targets on filing and reopening', async () => {
    const localHour = (new Date().getUTCHours() + 6) % 24;
    const openHour = (localHour + 2) % 24,
      closeHour = (localHour + 3) % 24;
    for (const [key, value] of [
      ['desk_open_hour', openHour],
      ['desk_close_hour', closeHour],
      ['complaint_ack_hours', 3],
    ] as const)
      await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
    const res = await file();
    expect(res.status).toBe(201);
    const own = res.body.data as ComplaintOwnDto;
    const expected = acknowledgeDue(new Date(own.createdAt), 3, { openHour, closeHour });
    expect(Math.abs(new Date(own.acknowledgeDueAt).getTime() - expected.getTime())).toBeLessThan(
      2000,
    );
    expect(new Date(own.acknowledgeDueAt).getTime() - Date.now()).toBeGreaterThan(
      24 * 60 * 60 * 1000,
    );
    await prisma.complaint.update({
      where: { publicRef: own.ref },
      data: { status: 'RESOLVED', resolvedAt: new Date() },
    });
    await prisma.setting.update({ where: { key: 'complaint_ack_hours' }, data: { value: 1 } });
    const reopened = await post(`/complaints/${own.ref}/reopen`, TEST_USERS.tourist, {
      reason: 'The issue is still unresolved.',
    });
    expect(reopened.status).toBe(201);
    expect(new Date(reopened.body.data.acknowledgeDueAt).getTime()).toBeLessThan(
      new Date(own.acknowledgeDueAt).getTime(),
    );
  });

  it(
    'files a complaint linked to the tourist’s own booking with history and audit',
    async () => {
      const res = await file(TEST_USERS.tourist, {
        bookingRef: 'cl-own00001',
        mediaIds: [MEDIA.complaint],
      });
      expect(res.status).toBe(201);
      const own = res.body.data as ComplaintOwnDto;
      expect(own.ref).toMatch(/^CMP-[0-9A-F]{8}$/);
      expect(own.status).toBe('OPEN');
      expect(own.bookingRef).toBe('CL-OWN00001');
      expect(own.spot?.slug).toBe('kolatoli');
      expect(own.media).toEqual([{ id: MEDIA.complaint, url: `/api/v1/media/${MEDIA.complaint}` }]);
      expect(own.events).toEqual([
        expect.objectContaining({ action: 'CREATED', by: 'You', toStatus: 'OPEN' }),
      ]);
      expect(own.canReopen).toBe(false);

      const mine = await get('/complaints/me', TEST_USERS.tourist);
      expect((mine.body.data as ComplaintOwnSummaryDto[]).map((row) => row.ref)).toEqual([own.ref]);
      expect(await auditActions(own.ref)).toEqual(['complaint.created']);
    },
    TIMEOUT,
  );

  it(
    'rejects another tourist’s booking, unknown references and reused or foreign photos',
    async () => {
      expect((await file(TEST_USERS.tourist, { bookingRef: 'CL-OTHER0001' })).status).toBe(400);
      expect((await file(TEST_USERS.tourist, { bookingRef: 'CL-NOPE0001' })).status).toBe(400);
      expect((await file(TEST_USERS.tourist, { mediaIds: [MEDIA.lostFound] })).status).toBe(400);
      // Another tourist cannot attach this tourist's upload.
      expect((await file(TEST_USERS.otherTourist, { mediaIds: [MEDIA.complaint] })).status).toBe(
        400,
      );
      await fileRef({ mediaIds: [MEDIA.complaint] });
      expect((await file(TEST_USERS.tourist, { mediaIds: [MEDIA.complaint] })).status).toBe(400);
      expect(await prisma.complaint.count()).toBe(1);
    },
    TIMEOUT,
  );

  it(
    'validates input and lets only tourists file',
    async () => {
      expect((await file(TEST_USERS.tourist, { description: 'short' })).status).toBe(400);
      expect((await file(TEST_USERS.tourist, { category: 'NOISE' })).status).toBe(400);
      expect((await file(TEST_USERS.tourist, { destination: 'nowhere' })).status).toBe(400);
      expect((await file(TEST_USERS.tourist, { providerId: USERS.provider })).status).toBe(400);
      expect((await file(USERS.desk)).status).toBe(403);
      expect((await file(USERS.provider)).status).toBe(403);
      expect((await file(TEST_USERS.admin)).status).toBe(403);
    },
    TIMEOUT,
  );

  it(
    'limits a tourist to five new complaints an hour',
    async () => {
      for (let i = 0; i < 5; i += 1) await fileRef();
      const sixth = await file();
      expect(sixth.status).toBe(422);
      expect(sixth.body.error.details).toMatchObject({ rateLimited: true });
      expect((await file(TEST_USERS.otherTourist)).status).toBe(201);
    },
    TIMEOUT,
  );

  it(
    'hides a complaint from everyone but its tourist on the tourist endpoints',
    async () => {
      const ref = await fileRef();
      expect((await get(`/complaints/${ref}`, TEST_USERS.otherTourist)).status).toBe(404);
      expect((await get(`/complaints/${ref}`, USERS.desk)).status).toBe(404);
      expect((await get('/complaints/me', TEST_USERS.otherTourist)).body.data).toEqual([]);
      expect(
        (await post(`/complaints/${ref}/reopen`, TEST_USERS.otherTourist, { reason: 'Again' }))
          .status,
      ).toBe(404);
    },
    TIMEOUT,
  );

  /* ---------------------------------------------------------------------- */
  /* Desk scope                                                             */
  /* ---------------------------------------------------------------------- */

  it(
    'scopes the desk queue, detail, actions and photos to assigned destinations',
    async () => {
      const ref = await fileRef({ mediaIds: [MEDIA.complaint] });

      const own = await get('/desk/complaints?status=ACTIVE', USERS.desk);
      expect(own.status).toBe(200);
      const rows = own.body.data as ComplaintStaffRowDto[];
      expect(rows.map((row) => row.ref)).toEqual([ref]);
      expect(rows[0]).toMatchObject({ touristName: 'Test Tourist', overdue: false });

      expect((await get('/desk/complaints', USERS.otherDesk)).body.data).toEqual([]);
      expect((await get(`/desk/complaints/${ref}`, USERS.otherDesk)).status).toBe(404);
      expect((await post(`/desk/complaints/${ref}/acknowledge`, USERS.otherDesk)).status).toBe(404);
      expect(
        (
          await post(`/desk/complaints/${ref}/note`, USERS.otherDesk, {
            note: 'x',
            visibleToTourist: true,
          })
        ).status,
      ).toBe(404);

      // Tourists and providers cannot reach the desk or admin queues at all.
      expect((await get('/desk/complaints', TEST_USERS.tourist)).status).toBe(403);
      expect((await get('/desk/complaints', USERS.provider)).status).toBe(403);
      expect((await get('/admin/complaints', USERS.desk)).status).toBe(403);
      expect(
        (await post(`/admin/complaints/${ref}/assign`, USERS.desk, { assigneeId: USERS.desk }))
          .status,
      ).toBe(403);

      // Private photo: the desk of the destination passes authorisation (the
      // test storage has no file, so 404 follows); a desk elsewhere is refused.
      expect((await get(`/media/${MEDIA.complaint}`, USERS.otherDesk)).status).toBe(403);
      expect((await get(`/media/${MEDIA.complaint}`, TEST_USERS.otherTourist)).status).toBe(403);
      expect((await get(`/media/${MEDIA.complaint}`, USERS.desk)).status).toBe(404);
    },
    TIMEOUT,
  );

  /* ---------------------------------------------------------------------- */
  /* Workflow and note privacy                                              */
  /* ---------------------------------------------------------------------- */

  it(
    'runs the desk workflow and never shows internal notes to the tourist',
    async () => {
      const ref = await fileRef();

      const ack = await post(`/desk/complaints/${ref}/acknowledge`, USERS.desk);
      expect(ack.status).toBe(201);
      expect((ack.body.data as ComplaintStaffDto).status).toBe('ACKNOWLEDGED');
      expect((await post(`/desk/complaints/${ref}/acknowledge`, USERS.desk)).status).toBe(409);
      // A note must say whether the tourist may see it.
      expect(
        (await post(`/desk/complaints/${ref}/note`, USERS.desk, { note: INTERNAL })).status,
      ).toBe(400);

      const internal = await post(`/desk/complaints/${ref}/note`, USERS.desk, {
        note: INTERNAL,
        visibleToTourist: false,
      });
      expect((internal.body.data as ComplaintStaffDto).status).toBe('IN_PROGRESS');
      await post(`/desk/complaints/${ref}/note`, USERS.desk, {
        note: PUBLIC_NOTE,
        visibleToTourist: true,
      });

      const staff = (await get(`/desk/complaints/${ref}`, USERS.desk)).body
        .data as ComplaintStaffDto;
      expect(staff.events.map((event) => [event.action, event.visibleToTourist])).toEqual([
        ['CREATED', true],
        ['ACKNOWLEDGED', true],
        ['NOTE', false],
        ['NOTE', true],
      ]);
      expect(staff.actions).toEqual(['note', 'escalate', 'resolve']);
      expect(staff.assignees).toEqual([]);

      const tourist = await get(`/complaints/${ref}`, TEST_USERS.tourist);
      const body = JSON.stringify(tourist.body);
      expect(body).not.toContain(INTERNAL);
      expect(body).not.toContain('Desk');
      expect(body).not.toContain(USERS.desk);
      const view = tourist.body.data as ComplaintOwnDto;
      expect(view.status).toBe('IN_PROGRESS');
      expect(view.events.map((event) => [event.action, event.by, event.note])).toEqual([
        ['CREATED', 'You', null],
        ['ACKNOWLEDGED', 'Coastline desk', null],
        ['NOTE', 'Coastline desk', PUBLIC_NOTE],
      ]);

      const resolved = await post(`/desk/complaints/${ref}/resolve`, USERS.desk, {
        resolution: 'The vendor refunded the overcharge in cash.',
      });
      expect((resolved.body.data as ComplaintStaffDto).status).toBe('RESOLVED');
      const after = (await get(`/complaints/${ref}`, TEST_USERS.tourist)).body
        .data as ComplaintOwnDto;
      expect(after.canReopen).toBe(true);
      expect(after.reopenUntil).not.toBeNull();
      expect(after.events.at(-1)).toMatchObject({
        action: 'RESOLVED',
        note: 'The vendor refunded the overcharge in cash.',
      });

      expect(await auditActions(ref)).toEqual([
        'complaint.created',
        'complaint.acknowledged',
        'complaint.noted',
        'complaint.noted',
        'complaint.resolved',
      ]);
    },
    TIMEOUT,
  );

  it(
    'escalates to admin with an internal reason, then admin assigns and resolves',
    async () => {
      const ref = await fileRef();
      const escalated = await post(`/desk/complaints/${ref}/escalate`, USERS.desk, {
        reason: ESCALATION,
      });
      expect((escalated.body.data as ComplaintStaffDto).status).toBe('ESCALATED');
      expect(
        (await post(`/desk/complaints/${ref}/escalate`, USERS.desk, { reason: 'x2x' })).status,
      ).toBe(409);
      // The escalation belongs to admin now.
      expect(
        (await post(`/desk/complaints/${ref}/resolve`, USERS.desk, { resolution: 'Done here' }))
          .status,
      ).toBe(409);

      const tourist = await get(`/complaints/${ref}`, TEST_USERS.tourist);
      expect(JSON.stringify(tourist.body)).not.toContain(ESCALATION);
      expect((tourist.body.data as ComplaintOwnDto).events.at(-1)).toMatchObject({
        action: 'ESCALATED',
        note: null,
        toStatus: 'ESCALATED',
      });

      const list = await get('/admin/complaints?status=ESCALATED', TEST_USERS.admin);
      expect((list.body.data as ComplaintStaffRowDto[]).map((row) => row.ref)).toEqual([ref]);
      const detail = (await get(`/admin/complaints/${ref}`, TEST_USERS.admin)).body
        .data as ComplaintStaffDto;
      expect(detail.actions).toEqual(['note', 'resolve', 'assign']);
      // Admins and this destination's desk only; never the inactive admin or another desk.
      expect(detail.assignees.map((row) => row.id).sort()).toEqual(
        [TEST_USERS.admin, USERS.desk].sort(),
      );

      for (const assigneeId of [USERS.otherDesk, USERS.inactiveAdmin, TEST_USERS.tourist]) {
        const bad = await post(`/admin/complaints/${ref}/assign`, TEST_USERS.admin, { assigneeId });
        expect(bad.status).toBe(400);
      }
      const assigned = await post(`/admin/complaints/${ref}/assign`, TEST_USERS.admin, {
        assigneeId: USERS.desk,
      });
      expect(assigned.status).toBe(201);
      const afterAssign = assigned.body.data as ComplaintStaffDto;
      expect(afterAssign.status).toBe('IN_PROGRESS');
      expect(afterAssign.assignedTo?.id).toBe(USERS.desk);
      expect(afterAssign.events.at(-1)).toMatchObject({
        action: 'ASSIGNED',
        visibleToTourist: false,
        note: 'Assigned to Desk.',
      });

      const mineQueue = await get('/admin/complaints?assigned=unassigned', TEST_USERS.admin);
      expect(mineQueue.body.data).toEqual([]);

      const done = await post(`/admin/complaints/${ref}/resolve`, TEST_USERS.admin, {
        resolution: 'Provider warned and the overcharge was refunded.',
      });
      expect((done.body.data as ComplaintStaffDto).status).toBe('RESOLVED');
      const touristAfter = (await get(`/complaints/${ref}`, TEST_USERS.tourist)).body;
      expect(JSON.stringify(touristAfter)).not.toContain('Assigned to');
      expect((touristAfter.data as ComplaintOwnDto).events.at(-1)?.by).toBe('Coastline operations');

      expect(await auditActions(ref)).toEqual([
        'complaint.created',
        'complaint.escalated',
        'complaint.assigned',
        'complaint.resolved',
      ]);
      const assignAudit = await prisma.auditEvent.findFirstOrThrow({
        where: { action: 'complaint.assigned' },
      });
      expect(assignAudit).toMatchObject({ actorUserId: TEST_USERS.admin });
      expect(JSON.stringify(assignAudit.details)).not.toContain(ESCALATION);
    },
    TIMEOUT,
  );

  /* ---------------------------------------------------------------------- */
  /* Reopen and close                                                       */
  /* ---------------------------------------------------------------------- */

  const resolveByDesk = async (ref: string) => {
    const status = (await get(`/desk/complaints/${ref}`, USERS.desk)).body.data.status as string;
    if (status === 'OPEN') await post(`/desk/complaints/${ref}/acknowledge`, USERS.desk);
    const res = await post(`/desk/complaints/${ref}/resolve`, USERS.desk, {
      resolution: 'Resolved at the desk.',
    });
    expect(res.status).toBe(201);
  };

  it(
    'lets the tourist reopen once within 7 days',
    async () => {
      const ref = await fileRef();
      expect(
        (await post(`/complaints/${ref}/reopen`, TEST_USERS.tourist, { reason: 'Too early' }))
          .status,
      ).toBe(409);

      await resolveByDesk(ref);
      const reopened = await post(`/complaints/${ref}/reopen`, TEST_USERS.tourist, {
        reason: 'The refund never arrived.',
      });
      expect(reopened.status).toBe(201);
      const view = reopened.body.data as ComplaintOwnDto;
      expect(view).toMatchObject({ status: 'OPEN', reopenCount: 1, canReopen: false });
      expect(view.events.at(-1)).toMatchObject({
        action: 'REOPENED',
        by: 'You',
        note: 'The refund never arrived.',
      });

      await resolveByDesk(ref);
      const again = await post(`/complaints/${ref}/reopen`, TEST_USERS.tourist, {
        reason: 'Still unhappy',
      });
      expect(again.status).toBe(409);
      expect(again.body.error.details).toMatchObject({ reason: 'ALREADY_REOPENED' });
      expect((await get(`/complaints/${ref}`, TEST_USERS.tourist)).body.data.canReopen).toBe(false);
      expect(await auditActions(ref)).toContain('complaint.reopened');
    },
    TIMEOUT,
  );

  it(
    'refuses a reopen after 7 days and the sweep closes the complaint',
    async () => {
      const ref = await fileRef();
      await resolveByDesk(ref);
      await prisma.complaint.update({
        where: { publicRef: ref },
        data: { resolvedAt: new Date(Date.now() - 8 * DAY) },
      });
      const late = await post(`/complaints/${ref}/reopen`, TEST_USERS.tourist, {
        reason: 'Late reopen',
      });
      expect(late.status).toBe(409);
      expect(late.body.error.details).toMatchObject({ reason: 'WINDOW_PASSED' });

      const fresh = await fileRef({ description: 'A second complaint, resolved just now.' });
      await resolveByDesk(fresh);

      const service = app.get(ComplaintsService);
      expect(await service.closeDue()).toEqual({ closed: 1 });
      expect(await service.closeDue()).toEqual({ closed: 0 });

      const closed = (await get(`/complaints/${ref}`, TEST_USERS.tourist)).body
        .data as ComplaintOwnDto;
      expect(closed.status).toBe('CLOSED');
      expect(closed.events.at(-1)).toMatchObject({ action: 'CLOSED', by: 'Coastline' });
      expect((await get(`/complaints/${fresh}`, TEST_USERS.tourist)).body.data.status).toBe(
        'RESOLVED',
      );
      expect(
        (
          await post(`/desk/complaints/${ref}/note`, USERS.desk, {
            note: 'late',
            visibleToTourist: false,
          })
        ).status,
      ).toBe(409);
      expect(await auditActions(ref)).toContain('complaint.closed');
    },
    TIMEOUT,
  );

  /* ---------------------------------------------------------------------- */
  /* Database guarantees                                                    */
  /* ---------------------------------------------------------------------- */

  it(
    'keeps complaint history append-only and reopen bounded in the database',
    async () => {
      const ref = await fileRef();
      const complaint = await prisma.complaint.findUniqueOrThrow({ where: { publicRef: ref } });
      const event = await prisma.complaintEvent.findFirstOrThrow({
        where: { complaintId: complaint.id },
      });
      await expect(
        prisma.complaintEvent.update({ where: { id: event.id }, data: { note: 'edited' } }),
      ).rejects.toThrow(/append-only/);
      await expect(prisma.complaintEvent.delete({ where: { id: event.id } })).rejects.toThrow(
        /append-only/,
      );
      await expect(
        prisma.complaint.update({ where: { id: complaint.id }, data: { reopenCount: 2 } }),
      ).rejects.toThrow();
      await expect(
        prisma.complaint.update({ where: { id: complaint.id }, data: { status: 'RESOLVED' } }),
      ).rejects.toThrow();
    },
    TIMEOUT,
  );
});
