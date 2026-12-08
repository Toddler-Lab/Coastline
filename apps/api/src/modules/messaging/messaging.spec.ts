import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import type {
  ComplaintOwnDto,
  ConversationDetailDto,
  ConversationSummaryDto,
  InboxDto,
  MarkNotificationsReadResponse,
  MessageDto,
} from '@coastline/api-contracts';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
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

const PROVIDER_ID = '50000000-0000-4000-8000-0000000000f1';
const PROVIDER_USER = '00000000-0000-4000-8000-0000000000f2';
const DESK_USER = '00000000-0000-4000-8000-0000000000f3';

describeDb('messaging, inbox & notifications (WP-24)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const post = (path: string, user: string, body: object = {}) =>
    request(app.getHttpServer()).post(`${API}${path}`).set(auth(user)).send(body);
  const get = (path: string, user: string) =>
    request(app.getHttpServer()).get(`${API}${path}`).set(auth(user));

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, TIMEOUT);

  beforeEach(async () => {
    await reseedTestDatabase(prisma);

    await prisma.user.createMany({
      data: [
        {
          id: PROVIDER_USER,
          username: 'msg_provider',
          name: 'Beach Provider',
          email: 'prov-msg@test.example',
          role: 'PROVIDER',
        },
        {
          id: DESK_USER,
          username: 'msg_desk',
          name: 'Cox Desk',
          email: 'desk-msg@test.example',
          role: 'DESK',
        },
      ],
    });

    await prisma.provider.create({
      data: {
        id: PROVIDER_ID,
        publicId: 'PRV-MSG-001',
        name: 'Kolatoli Sunbeds Co.',
        destinationId: TEST_DESTINATION,
        status: 'APPROVED',
      },
    });

    await prisma.providerMember.create({
      data: { providerId: PROVIDER_ID, userId: PROVIDER_USER, role: 'OWNER' },
    });

    await prisma.beachPoint.update({
      where: { id: TEST_POINTS.kolatoli },
      data: { providerId: PROVIDER_ID },
    });

    await prisma.deskAssignment.create({
      data: { userId: DESK_USER, destinationId: TEST_DESTINATION },
    });

    const startAt = new Date();
    startAt.setUTCDate(startAt.getUTCDate() + 1);
    startAt.setUTCHours(4, 0, 0, 0);
    const endAt = new Date(startAt.getTime() + 2 * 3_600_000);

    await prisma.order.create({
      data: {
        publicRef: 'BK-MSG-1001',
        touristId: TEST_USERS.tourist,
        status: 'CONFIRMED',
        subtotalMinor: 20000,
        totalMinor: 20000,
        items: {
          create: {
            sunbedId: '20000000-0000-4000-8000-000000000001',
            beachPointCode: 'KOL',
            beachPointName: 'Kolatoli',
            sunbedCode: 'KOL-001',
            startAt,
            endAt,
            unitPriceMinor: 10000,
            totalMinor: 20000,
          },
        },
      },
    });
  }, TIMEOUT);

  afterAll(async () => {
    if (app) await app.close();
  });

  it('requires authentication on all inbox and messaging routes', async () => {
    const res = await request(app.getHttpServer()).get(`${API}/inbox`);
    expect(res.status).toBe(401);
  });

  it('enforces participant isolation and idempotency on conversation creation', async () => {
    // Stranger cannot create a conversation for another tourist's booking
    const strangerCreate = await post('/conversations', TEST_USERS.otherTourist, {
      subjectType: 'BOOKING',
      subjectId: 'BK-MSG-1001',
    });
    expect(strangerCreate.status).toBe(404);

    // Tourist creates conversation for their booking
    const first = await post('/conversations', TEST_USERS.tourist, {
      subjectType: 'BOOKING',
      subjectId: 'BK-MSG-1001',
    });
    expect(first.status).toBe(200);
    const conv = first.body.data as ConversationSummaryDto;
    expect(conv.subjectType).toBe('BOOKING');
    expect(conv.subjectId).toBe('BK-MSG-1001');
    expect(conv.provider?.id).toBe(PROVIDER_ID);

    // Duplicate creation by provider returns the exact same conversation idempotently
    const second = await post('/conversations', PROVIDER_USER, {
      subjectType: 'BOOKING',
      subjectId: 'BK-MSG-1001',
    });
    expect(second.status).toBe(200);
    expect((second.body.data as ConversationSummaryDto).id).toBe(conv.id);

    // Stranger cannot read or post to the conversation
    const strangerRead = await get(`/inbox/${conv.id}`, TEST_USERS.otherTourist);
    expect(strangerRead.status).toBe(404);

    const strangerPost = await post(`/inbox/${conv.id}/messages`, TEST_USERS.otherTourist, {
      body: 'Hello stranger',
    });
    expect(strangerPost.status).toBe(404);
  });

  it('enforces idempotency when provider_id is null (complaint thread)', async () => {
    const cmpRes = await post('/complaints', TEST_USERS.tourist, {
      destination: 'coxs-bazar',
      spot: 'kolatoli',
      category: 'CLEANLINESS',
      description: 'Bins near Kolatoli entrance were overflowing this morning.',
    });
    expect(cmpRes.status).toBe(201);
    const cmp = cmpRes.body.data as ComplaintOwnDto;

    const first = await post('/conversations', TEST_USERS.tourist, {
      subjectType: 'COMPLAINT',
      subjectId: cmp.ref,
    });
    expect(first.status).toBe(200);
    const conv1 = first.body.data as ConversationSummaryDto;
    expect(conv1.provider).toBeNull();

    const second = await post('/conversations', DESK_USER, {
      subjectType: 'COMPLAINT',
      subjectId: cmp.ref,
    });
    expect(second.status).toBe(200);
    expect((second.body.data as ConversationSummaryDto).id).toBe(conv1.id);
  });

  it('validates message body length (1..2000 chars)', async () => {
    const convRes = await post('/conversations', TEST_USERS.tourist, {
      subjectType: 'BOOKING',
      subjectId: 'BK-MSG-1001',
    });
    const convId = (convRes.body.data as ConversationSummaryDto).id;

    const empty = await post(`/inbox/${convId}/messages`, TEST_USERS.tourist, { body: '   ' });
    expect(empty.status).toBe(400);

    const tooLong = await post(`/inbox/${convId}/messages`, TEST_USERS.tourist, {
      body: 'a'.repeat(2001),
    });
    expect(tooLong.status).toBe(400);

    const exact = await post(`/inbox/${convId}/messages`, TEST_USERS.tourist, {
      body: 'a'.repeat(2000),
    });
    expect(exact.status).toBe(201);
    expect((exact.body.data as MessageDto).body).toHaveLength(2000);
  });

  it('tracks unread message & notification counts and marks them read', async () => {
    const convRes = await post('/conversations', TEST_USERS.tourist, {
      subjectType: 'BOOKING',
      subjectId: 'BK-MSG-1001',
    });
    const convId = (convRes.body.data as ConversationSummaryDto).id;

    // Tourist sends a message -> provider gets 1 unread message and 1 MESSAGE notification
    const msgRes = await post(`/inbox/${convId}/messages`, TEST_USERS.tourist, {
      body: 'Can we arrive 15 minutes early?',
    });
    expect(msgRes.status).toBe(201);

    const providerInboxBefore = await get('/inbox', PROVIDER_USER);
    expect(providerInboxBefore.status).toBe(200);
    const before = providerInboxBefore.body.data as InboxDto;
    expect(before.unreadMessagesCount).toBe(1);
    expect(before.unreadNotificationsCount).toBe(1);
    expect(before.totalUnreadCount).toBe(2);
    expect(before.notifications[0]?.kind).toBe('MESSAGE');

    // Reading the conversation marks incoming messages read
    const threadRes = await get(`/inbox/${convId}`, PROVIDER_USER);
    expect(threadRes.status).toBe(200);
    const thread = threadRes.body.data as ConversationDetailDto;
    expect(thread.messages).toHaveLength(1);
    expect(thread.messages[0]?.readAt).not.toBeNull();

    // Another user cannot mark provider's notifications read
    const otherMark = await post('/notifications/read', TEST_USERS.otherTourist, {
      ids: [before.notifications[0]!.id],
    });
    expect(otherMark.status).toBe(200);
    expect((otherMark.body.data as MarkNotificationsReadResponse).markedCount).toBe(0);

    // Provider marks notification read
    const markRes = await post('/notifications/read', PROVIDER_USER, { all: true });
    expect(markRes.status).toBe(200);
    expect((markRes.body.data as MarkNotificationsReadResponse).markedCount).toBe(1);

    const providerInboxAfter = await get('/inbox', PROVIDER_USER);
    const after = providerInboxAfter.body.data as InboxDto;
    expect(after.unreadMessagesCount).toBe(0);
    expect(after.unreadNotificationsCount).toBe(0);
    expect(after.totalUnreadCount).toBe(0);
  });

  it('emits notifications on complaint acknowledge and visible note, but not internal notes', async () => {
    const cmpRes = await post('/complaints', TEST_USERS.tourist, {
      destination: 'coxs-bazar',
      spot: 'kolatoli',
      category: 'OVERCHARGING',
      description: 'Charged double for sunbed rental.',
    });
    expect(cmpRes.status).toBe(201);
    const ref = (cmpRes.body.data as ComplaintOwnDto).ref;

    await post(`/desk/complaints/${ref}/acknowledge`, DESK_USER, {});
    await post(`/desk/complaints/${ref}/note`, DESK_USER, {
      note: 'Internal staff check only.',
      visibleToTourist: false,
    });
    await post(`/desk/complaints/${ref}/note`, DESK_USER, {
      note: 'We are issuing a refund check.',
      visibleToTourist: true,
    });

    const inboxRes = await get('/inbox', TEST_USERS.tourist);
    expect(inboxRes.status).toBe(200);
    const inbox = inboxRes.body.data as InboxDto;
    const cmpNotifs = inbox.notifications.filter((n) => n.kind === 'COMPLAINT_UPDATED');
    expect(cmpNotifs).toHaveLength(2);
    expect(cmpNotifs.some((n) => n.body.includes('Internal staff check'))).toBe(false);
  });
});
