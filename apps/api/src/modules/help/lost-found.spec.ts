import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type {
  FoundItemBoardDto,
  LostFoundDetailDto,
  LostFoundOwnItemDto,
  LostFoundStaffItemDto,
  LostFoundStaffRowDto,
  MyLostFoundDto,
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
import { LostFoundService } from './lost-found.service';

const describeDb = testDbReady() ? describe : describe.skip;
const TIMEOUT = 30_000;
const API = '/api/v1';

const OTHER_DESTINATION = '40000000-0000-4000-8000-0000000000f9';
const USERS = {
  desk: '00000000-0000-4000-8000-0000000000f1',
  otherDesk: '00000000-0000-4000-8000-0000000000f2',
  owner: '00000000-0000-4000-8000-0000000000f3',
  third: '00000000-0000-4000-8000-0000000000f4',
};
const PROVIDER = '50000000-0000-4000-8000-0000000000f1';

const PRIVATE_DETAIL = 'Wallpaper shows a red kite; crack lower left';
const STORAGE = 'Locker 7, Kolatoli desk';
const CONTACT = '+8801700000123';
const ANSWERS = ['blue', 'samsung', 'kite'];

const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();
const HOUR = 3_600_000;

describeDb('lost and found (WP-21)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const post = (path: string, user: string, body: object = {}) =>
    request(app.getHttpServer()).post(`${API}${path}`).set(auth(user)).send(body);
  const get = (path: string, user?: string) => {
    const req = request(app.getHttpServer()).get(`${API}${path}`);
    return user ? req.set(auth(user)) : req;
  };

  const lostReport = (user: string = TEST_USERS.tourist, extra: object = {}) =>
    post('/lost-found', user, {
      kind: 'LOST',
      destination: 'coxs-bazar',
      spot: 'kolatoli',
      category: 'PHONE',
      title: 'Blue Samsung phone',
      publicDescription: 'Samsung phone in a blue case',
      privateDetails: PRIVATE_DETAIL,
      contactPhone: CONTACT,
      occurredFrom: iso(-4 * HOUR),
      occurredTo: iso(-2 * HOUR),
      ...extra,
    });

  const logFound = (user: string = USERS.desk, extra: object = {}) =>
    post('/desk/lost-found', user, {
      destination: 'coxs-bazar',
      spot: 'kolatoli',
      category: 'PHONE',
      title: 'Samsung phone',
      publicDescription: 'Phone with a blue case',
      privateDetails: PRIVATE_DETAIL,
      occurredFrom: iso(-90 * 60_000),
      occurredTo: iso(-60 * 60_000),
      storageLocation: STORAGE,
      questions: [
        { question: 'What colour is the case?', answer: 'Blue' },
        { question: 'What brand is it?', answer: 'Samsung' },
        { question: 'What is on the wallpaper?', answer: 'A kite' },
      ],
      ...extra,
    });

  const claim = (ref: string, user: string, answers: string[] = ANSWERS, extra: object = {}) =>
    post(`/lost-found/${ref}/claims`, user, { answers, pickupAt: iso(3 * HOUR), ...extra });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, TIMEOUT);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);
    await prisma.destination.create({
      data: {
        id: OTHER_DESTINATION,
        slug: 'elsewhere-lf',
        name: 'Elsewhere',
        tagline: 't',
        latitude: 24,
        longitude: 91,
      },
    });
    await prisma.user.createMany({
      data: [
        { id: USERS.desk, username: 'lf_desk', name: 'Desk', role: 'DESK' },
        { id: USERS.otherDesk, username: 'lf_other_desk', name: 'Other Desk', role: 'DESK' },
        { id: USERS.owner, username: 'lf_owner', name: 'Owner', role: 'PROVIDER' },
        { id: USERS.third, username: 'lf_third', name: 'Third Tourist', role: 'TOURIST' },
      ],
    });
    await prisma.deskAssignment.createMany({
      data: [
        { userId: USERS.desk, destinationId: TEST_DESTINATION },
        { userId: USERS.otherDesk, destinationId: OTHER_DESTINATION },
      ],
    });
    await prisma.provider.create({
      data: {
        id: PROVIDER,
        publicId: 'PRV-LF',
        name: 'Beach Cafe',
        destinationId: TEST_DESTINATION,
      },
    });
    await prisma.providerMember.create({
      data: { providerId: PROVIDER, userId: USERS.owner, role: 'OWNER' },
    });
  }, TIMEOUT);

  afterAll(async () => {
    await app?.close();
  });

  it(
    'never exposes private details, contact, storage location or answers outside the desk',
    async () => {
      const lost = await lostReport();
      expect(lost.status).toBe(201);
      const own = lost.body.data as LostFoundOwnItemDto;
      expect(own.status).toBe('OPEN');

      const found = await logFound();
      expect(found.status).toBe(201);
      const staff = found.body.data as LostFoundStaffItemDto;
      expect(staff.privateDetails).toBe(PRIVATE_DETAIL);
      expect(staff.storageLocation).toBe(STORAGE);
      expect(staff.questions).toHaveLength(3);
      expect(JSON.stringify(staff)).not.toMatch(/answer/i);
      // The desk's new item was matched against the open lost report.
      expect(staff.matches).toHaveLength(1);
      expect(staff.matches[0]!.status).toBe('SUGGESTED');

      const board = await get('/lost-found?destination=coxs-bazar');
      expect(board.status).toBe(200);
      const items = (board.body.data as FoundItemBoardDto).items;
      expect(items.map((item) => item.ref)).toEqual([staff.ref]);
      expect(Object.keys(items[0]!).sort()).toEqual(
        [
          'category',
          'desk',
          'destination',
          'foundOn',
          'publicDescription',
          'ref',
          'spot',
          'title',
        ].sort(),
      );

      const publicBodies = [
        board.body,
        (await get(`/lost-found/${staff.ref}`)).body,
        (await get(`/lost-found/${staff.ref}`, TEST_USERS.otherTourist)).body,
        (await get(`/lost-found/${own.ref}`, TEST_USERS.tourist)).body,
        (await get('/lost-found/me', TEST_USERS.tourist)).body,
        own,
      ];
      const hashes = await prisma.verificationQuestion.findMany({ select: { answerHash: true } });
      for (const body of publicBodies) {
        const text = JSON.stringify(body);
        expect(text).not.toContain(PRIVATE_DETAIL);
        expect(text).not.toContain(STORAGE);
        expect(text).not.toContain(CONTACT);
        for (const { answerHash } of hashes) expect(text).not.toContain(answerHash);
        expect(text).not.toMatch(/"(privateDetails|storageLocation|contactPhone|media)"/);
      }

      const detail = (await get(`/lost-found/${staff.ref}`, TEST_USERS.otherTourist)).body
        .data as LostFoundDetailDto;
      expect(detail.view).toBe('public');
      if (detail.view === 'public') {
        expect(detail.item.questions).toHaveLength(3);
        expect(detail.item.viewer?.canClaim).toBe(true);
      }

      // Another visitor cannot read someone else's lost report.
      expect((await get(`/lost-found/${own.ref}`, TEST_USERS.otherTourist)).status).toBe(404);
      expect((await get(`/lost-found/${own.ref}`)).status).toBe(404);

      // The owner sees the suggested match, public fields only.
      const mine = (await get('/lost-found/me', TEST_USERS.tourist)).body.data as MyLostFoundDto;
      expect(mine.items[0]!.matches.map((match) => match.item.ref)).toEqual([staff.ref]);

      // Answers are stored hashed.
      for (const { answerHash } of hashes) {
        expect(answerHash).toMatch(/^[0-9a-f]{64}$/);
        for (const answer of ANSWERS) expect(answerHash).not.toContain(answer);
      }
    },
    TIMEOUT,
  );

  it(
    'locks claims on an item after three wrong attempts, per tourist',
    async () => {
      const ref = (await logFound()).body.data.ref as string;
      const wrong = ['red', 'nokia', 'boat'];

      const remaining: number[] = [];
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const res = await claim(ref, TEST_USERS.otherTourist, wrong);
        expect(res.status).toBe(422);
        remaining.push(res.body.error.details.attemptsRemaining);
      }
      expect(remaining).toEqual([2, 1, 0]);

      // Correct answers no longer help once locked.
      const locked = await claim(ref, TEST_USERS.otherTourist);
      expect(locked.status).toBe(422);
      expect(locked.body.error.details.locked).toBe(true);
      expect(await prisma.claim.count()).toBe(0);
      // The fourth try was refused before an attempt was recorded.
      expect(
        await prisma.claimAttempt.count({ where: { claimantId: TEST_USERS.otherTourist } }),
      ).toBe(3);

      // The lock is per tourist: another visitor can still claim.
      const ok = await claim(ref, TEST_USERS.tourist, ['Blue', 'samsung', 'wrong']);
      expect(ok.status).toBe(201);
      expect(ok.body.data.claim.status).toBe('SUBMITTED');

      const audit = await prisma.auditEvent.count({
        where: { action: 'lost_found.claims_locked' },
      });
      expect(audit).toBe(1);
    },
    TIMEOUT,
  );

  it(
    'hands over to one verified claimant, rejects the other claims and returns the lost report',
    async () => {
      const lostRef = (await lostReport()).body.data.ref as string;
      const foundRef = (await logFound()).body.data.ref as string;

      const first = await claim(foundRef, TEST_USERS.tourist, ANSWERS, { lostItemRef: lostRef });
      const second = await claim(foundRef, USERS.third);
      expect(first.status).toBe(201);
      expect(second.status).toBe(201);
      const firstRef = first.body.data.claim.ref as string;
      const secondRef = second.body.data.claim.ref as string;

      // A second open claim by the same tourist is refused.
      expect((await claim(foundRef, TEST_USERS.tourist)).status).toBe(409);

      // Handover needs a verified claim and an ID check.
      expect(
        (await post(`/desk/claims/${firstRef}/handover`, USERS.desk, { idChecked: true })).status,
      ).toBe(409);
      expect((await post(`/desk/claims/${firstRef}/verify`, USERS.desk)).status).toBe(201);
      expect(
        (await post(`/desk/claims/${firstRef}/handover`, USERS.desk, { idChecked: false })).status,
      ).toBe(400);

      const done = await post(`/desk/claims/${firstRef}/handover`, USERS.desk, {
        idChecked: true,
        note: 'Owner unlocked the phone at the desk',
      });
      expect(done.status).toBe(201);
      const item = done.body.data as LostFoundStaffItemDto;
      expect(item.status).toBe('RETURNED');
      const statuses = Object.fromEntries(item.claims.map((row) => [row.ref, row.status]));
      expect(statuses).toEqual({ [firstRef]: 'HANDED_OVER', [secondRef]: 'REJECTED' });

      const lost = await prisma.lostFoundItem.findUniqueOrThrow({ where: { publicRef: lostRef } });
      expect(lost.status).toBe('RETURNED');

      // Off the public board, and a second handover is refused.
      const board = (await get('/lost-found')).body.data as FoundItemBoardDto;
      expect(board.items).toHaveLength(0);
      expect(
        (await post(`/desk/claims/${firstRef}/handover`, USERS.desk, { idChecked: true })).status,
      ).toBe(409);
      expect(await prisma.auditEvent.count({ where: { action: 'lost_found.handed_over' } })).toBe(
        1,
      );
    },
    TIMEOUT,
  );

  it(
    'lets only one of two concurrent handovers win',
    async () => {
      const foundRef = (await logFound()).body.data.ref as string;
      const refs: string[] = [];
      for (const user of [TEST_USERS.tourist, USERS.third]) {
        const res = await claim(foundRef, user);
        refs.push(res.body.data.claim.ref);
        expect(
          (await post(`/desk/claims/${res.body.data.claim.ref}/verify`, USERS.desk)).status,
        ).toBe(201);
      }
      const results = await Promise.all(
        refs.map((ref) => post(`/desk/claims/${ref}/handover`, USERS.desk, { idChecked: true })),
      );
      expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
      expect(await prisma.claim.count({ where: { status: 'HANDED_OVER' } })).toBe(1);
    },
    TIMEOUT,
  );

  it(
    'scopes desk staff to their destinations and keeps other roles out',
    async () => {
      const ref = (await logFound()).body.data.ref as string;

      expect((await get(`/desk/lost-found/${ref}`, USERS.otherDesk)).status).toBe(404);
      expect((await get('/desk/lost-found', USERS.otherDesk)).body.data).toEqual([]);
      expect((await logFound(USERS.otherDesk)).status).toBe(403);
      expect((await get('/desk/claims', USERS.otherDesk)).body.data).toEqual([]);

      expect((await get(`/desk/lost-found/${ref}`, TEST_USERS.tourist)).status).toBe(403);
      expect((await get('/admin/lost-found', USERS.desk)).status).toBe(403);
      expect((await post('/provider/lost-found', TEST_USERS.tourist, {})).status).toBe(403);

      const admin = (await get('/admin/lost-found', TEST_USERS.admin)).body
        .data as LostFoundStaffRowDto[];
      expect(admin.map((row) => row.ref)).toEqual([ref]);
    },
    TIMEOUT,
  );

  it(
    'holds a visitor-found item off the board until the desk receives it',
    async () => {
      const res = await post('/lost-found', TEST_USERS.tourist, {
        kind: 'FOUND',
        destination: 'coxs-bazar',
        category: 'WALLET',
        title: 'Brown wallet',
        publicDescription: 'Leather wallet near the lifeguard post',
        occurredFrom: iso(-2 * HOUR),
        occurredTo: iso(-HOUR),
      });
      expect(res.status).toBe(201);
      const ref = res.body.data.ref as string;
      expect(res.body.data.status).toBe('AWAITING_DROPOFF');
      expect(((await get('/lost-found')).body.data as FoundItemBoardDto).items).toHaveLength(0);

      // The finder cannot claim their own find; nobody else sees it yet.
      expect((await get(`/lost-found/${ref}`, TEST_USERS.otherTourist)).status).toBe(404);

      expect(
        (await post(`/desk/lost-found/${ref}/receive`, USERS.desk, { storageLocation: 'Shelf 2' }))
          .status,
      ).toBe(400);
      const received = await post(`/desk/lost-found/${ref}/receive`, USERS.desk, {
        storageLocation: 'Shelf 2',
        questions: [
          { question: 'What colour?', answer: 'brown' },
          { question: 'Which bank card is inside?', answer: 'city bank' },
        ],
      });
      expect(received.status).toBe(201);
      expect(received.body.data.status).toBe('OPEN');
      expect(((await get('/lost-found')).body.data as FoundItemBoardDto).items).toHaveLength(1);

      // The finder is not offered a claim on their own report.
      const finderView = (await get(`/lost-found/${ref}`, TEST_USERS.tourist)).body
        .data as LostFoundDetailDto;
      expect(finderView.view).toBe('owner');
      expect((await claim(ref, TEST_USERS.tourist, ['brown', 'city bank'])).status).toBe(404);
    },
    TIMEOUT,
  );

  it(
    'expires held items idempotently and records disposal',
    async () => {
      const ref = (await logFound()).body.data.ref as string;
      const lostRef = (await lostReport(TEST_USERS.otherTourist, { category: 'KEYS' })).body.data
        .ref as string;
      expect(
        (await post(`/desk/lost-found/${ref}/dispose`, USERS.desk, { method: 'DONATED' })).status,
      ).toBe(409);

      await prisma.lostFoundItem.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
      const service = app.get(LostFoundService);
      expect(await service.expireDue()).toEqual({ expired: 2, closed: 0 });
      expect(await service.expireDue()).toEqual({ expired: 0, closed: 0 });

      // An expired lost report can be renewed by its owner.
      const renewed = await post(`/lost-found/${lostRef}/renew`, TEST_USERS.otherTourist);
      expect(renewed.status).toBe(201);
      expect(renewed.body.data.status).toBe('OPEN');

      const disposed = await post(`/desk/lost-found/${ref}/dispose`, USERS.desk, {
        method: 'DONATED',
        note: 'Given to the local charity shop',
      });
      expect(disposed.status).toBe(201);
      expect(disposed.body.data.status).toBe('DISPOSED');
      expect(disposed.body.data.disposal).toBe('DONATED');
    },
    TIMEOUT,
  );

  it(
    'lets a provider log found items only where the business operates',
    async () => {
      const ok = await logFound(USERS.owner);
      // The desk endpoint is not for providers.
      expect(ok.status).toBe(403);

      const body = {
        destination: 'coxs-bazar',
        category: 'BAG',
        title: 'Beach bag',
        publicDescription: 'Striped beach bag left at a table',
        occurredFrom: iso(-3 * HOUR),
        occurredTo: iso(-2 * HOUR),
        storageLocation: 'Behind the counter',
        questions: [
          { question: 'What colour are the stripes?', answer: 'red and white' },
          { question: 'What is inside?', answer: 'towel' },
        ],
      };
      const logged = await post('/provider/lost-found', USERS.owner, body);
      expect(logged.status).toBe(201);
      expect(logged.body.data.status).toBe('OPEN');
      expect(
        (await post('/provider/lost-found', USERS.owner, { ...body, destination: 'elsewhere-lf' }))
          .status,
      ).toBe(403);

      const rows = (await get('/provider/lost-found', USERS.owner)).body
        .data as LostFoundStaffRowDto[];
      expect(rows.map((row) => row.ref)).toEqual([logged.body.data.ref]);
      // The desk at that destination sees it too.
      expect(
        (await get(`/desk/lost-found/${logged.body.data.ref}`, USERS.desk)).body.data.providerName,
      ).toBe('Beach Cafe');

      // A suspended business loses access to the items it logged.
      await prisma.provider.update({ where: { id: PROVIDER }, data: { status: 'SUSPENDED' } });
      const afterSuspension = await get('/provider/lost-found', USERS.owner);
      expect(afterSuspension.status).toBe(200);
      expect(afterSuspension.body.data).toEqual([]);
    },
    TIMEOUT,
  );

  it(
    'validates reports at the boundary',
    async () => {
      expect((await lostReport(TEST_USERS.tourist, { occurredTo: iso(-6 * HOUR) })).status).toBe(
        400,
      );
      expect((await lostReport(TEST_USERS.tourist, { destination: 'nowhere' })).status).toBe(400);
      expect((await lostReport(TEST_USERS.tourist, { spot: 'not-a-spot' })).status).toBe(400);
      expect(
        (
          await lostReport(TEST_USERS.tourist, {
            questions: [
              { question: 'q1?', answer: 'a' },
              { question: 'q2?', answer: 'b' },
            ],
          })
        ).status,
      ).toBe(400);
      expect((await lostReport(TEST_USERS.tourist, { status: 'RETURNED' })).status).toBe(400);
      expect(
        (await logFound(USERS.desk, { questions: [{ question: 'Only one?', answer: 'x' }] }))
          .status,
      ).toBe(400);
      expect((await get('/lost-found?cursor=bad')).status).toBe(400);
    },
    TIMEOUT,
  );
});
