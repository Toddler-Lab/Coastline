import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../catalogue/testing/test-bootstrap';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  TEST_USERS,
  auth,
  createTestApp,
  testDbReady,
} from '../../common/testing/integration-fixture';
import { reseedTestDatabase } from '../catalogue/testing/test-database';
import { AuthRateLimitService } from './auth-rate-limit.service';

const describeDb = testDbReady() ? describe : describe.skip;
const TEST_TIMEOUT = 30_000;
const API = '/api/v1';

function extractCookie(setCookie: string[] | string | undefined, name: string): string | null {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  for (const header of list) {
    if (header.startsWith(`${name}=`)) {
      const value = header.slice(name.length + 1).split(';')[0] ?? '';
      return decodeURIComponent(value);
    }
  }
  return null;
}

describeDb(
  'auth API (WP-35)',
  () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let rateLimit: AuthRateLimitService;

    beforeAll(async () => {
      app = await createTestApp();
      prisma = app.get(PrismaService);
      rateLimit = app.get(AuthRateLimitService);
    }, TEST_TIMEOUT);

    beforeEach(async () => {
      await reseedTestDatabase(prisma);
      rateLimit.reset();
    }, TEST_TIMEOUT);

    afterAll(async () => {
      await app?.close();
    }, TEST_TIMEOUT);

    it(
      'registers a tourist with immutable @username, sets HttpOnly session + CSRF cookies, and enforces CSRF on writes',
      async () => {
        const reg = await request(app.getHttpServer())
          .post(`${API}/auth/register`)
          .send({
            name: 'Sadia Islam',
            username: 'Sadia.Bazar',
            email: 'sadia@example.com',
            password: 'Password123!',
          })
          .expect(201);

        expect(reg.body.data.user.username).toBe('sadia.bazar');
        expect(reg.body.data.user.role).toBe('TOURIST');

        const sessionCookie = extractCookie(reg.headers['set-cookie'], 'coastline_session');
        const csrfCookie = extractCookie(reg.headers['set-cookie'], 'coastline_csrf');
        expect(sessionCookie).toBeTruthy();
        expect(csrfCookie).toBeTruthy();
        expect(reg.body.data.csrfToken).toBe(csrfCookie);

        // Cookie-authenticated GET works without CSRF header
        const me = await request(app.getHttpServer())
          .get(`${API}/auth/me`)
          .set('Cookie', `coastline_session=${sessionCookie}`)
          .expect(200);
        expect(me.body.data.user.username).toBe('sadia.bazar');

        // Cookie-authenticated write WITHOUT CSRF header is rejected with 403
        await request(app.getHttpServer())
          .patch(`${API}/auth/profile`)
          .set('Cookie', `coastline_session=${sessionCookie}`)
          .send({ name: 'Sadia Updated' })
          .expect(403);

        // Cookie-authenticated write WITH matching CSRF header succeeds
        const updated = await request(app.getHttpServer())
          .patch(`${API}/auth/profile`)
          .set('Cookie', `coastline_session=${sessionCookie}`)
          .set('x-csrf-token', csrfCookie!)
          .send({ name: 'Sadia Updated', phone: '+8801711223344' })
          .expect(200);
        expect(updated.body.data.name).toBe('Sadia Updated');
        expect(updated.body.data.phone).toBe('+8801711223344');
        expect(updated.body.data.username).toBe('sadia.bazar');

        // Duplicate username or email fails with 409
        await request(app.getHttpServer())
          .post(`${API}/auth/register`)
          .send({
            name: 'Duplicate',
            username: 'sadia.bazar',
            email: 'other@example.com',
            password: 'Password123!',
          })
          .expect(409);
      },
      TEST_TIMEOUT,
    );

    it(
      'logs in by username or email, rejects wrong passwords generically, and revokes on logout',
      async () => {
        await request(app.getHttpServer())
          .post(`${API}/auth/register`)
          .send({
            name: 'Mahmudul Hasan',
            username: 'mahmud99',
            email: 'mahmud@example.com',
            password: 'Password123!',
          })
          .expect(201);

        // Login by username
        const byUsername = await request(app.getHttpServer())
          .post(`${API}/auth/login`)
          .send({ identifier: 'mahmud99', password: 'Password123!' })
          .expect(200);
        expect(byUsername.body.data.user.username).toBe('mahmud99');

        // Login by email
        const byEmail = await request(app.getHttpServer())
          .post(`${API}/auth/login`)
          .send({ identifier: 'MAHMUD@example.com', password: 'Password123!' })
          .expect(200);

        const sessionCookie = extractCookie(byEmail.headers['set-cookie'], 'coastline_session')!;
        const csrfToken = byEmail.body.data.csrfToken as string;

        // Wrong password returns generic 401
        const bad = await request(app.getHttpServer())
          .post(`${API}/auth/login`)
          .send({ identifier: 'mahmud99', password: 'WrongPassword' })
          .expect(401);
        expect(bad.body.error.message).toBe('Invalid username/email or password.');

        // Logout revokes session
        await request(app.getHttpServer())
          .post(`${API}/auth/logout`)
          .set('Cookie', `coastline_session=${sessionCookie}`)
          .set('x-csrf-token', csrfToken)
          .expect(200);

        await request(app.getHttpServer())
          .get(`${API}/auth/me`)
          .set('Cookie', `coastline_session=${sessionCookie}`)
          .expect(401);
      },
      TEST_TIMEOUT,
    );

    it(
      'revokes sessions on admin role change and supports admin-assisted temporary password reset',
      async () => {
        const reg = await request(app.getHttpServer())
          .post(`${API}/auth/register`)
          .send({
            name: 'Staff Candidate',
            username: 'staff_cand',
            email: 'staff.cand@example.com',
            password: 'Password123!',
          })
          .expect(201);
        const userId = reg.body.data.user.id as string;
        const sessionCookie = extractCookie(reg.headers['set-cookie'], 'coastline_session')!;

        // Admin changes role -> revokes active session immediately
        await request(app.getHttpServer())
          .patch(`${API}/admin/users/${userId}/role`)
          .set(auth(TEST_USERS.admin))
          .send({ role: 'DESK' })
          .expect(200);

        await request(app.getHttpServer())
          .get(`${API}/auth/me`)
          .set('Cookie', `coastline_session=${sessionCookie}`)
          .expect(401);

        // Admin resets password -> returns one-time temp password & sets mustChangePassword
        const reset = await request(app.getHttpServer())
          .post(`${API}/admin/users/${userId}/reset-password`)
          .set(auth(TEST_USERS.admin))
          .expect(201);
        const tempPassword = reset.body.data.temporaryPassword as string;
        expect(tempPassword).toHaveLength(12);

        const loginTemp = await request(app.getHttpServer())
          .post(`${API}/auth/login`)
          .send({ identifier: 'staff_cand', password: tempPassword })
          .expect(200);
        expect(loginTemp.body.data.user.mustChangePassword).toBe(true);

        const newCookie = extractCookie(loginTemp.headers['set-cookie'], 'coastline_session')!;
        const newCsrf = loginTemp.body.data.csrfToken as string;

        const changed = await request(app.getHttpServer())
          .post(`${API}/auth/change-password`)
          .set('Cookie', `coastline_session=${newCookie}`)
          .set('x-csrf-token', newCsrf)
          .send({ currentPassword: tempPassword, newPassword: 'NewPrivatePassword1!' })
          .expect(200);
        expect(changed.body.data.user.mustChangePassword).toBe(false);
      },
      TEST_TIMEOUT,
    );

    it(
      'rate-limits repeated failed login attempts with 429',
      async () => {
        for (let i = 0; i < 10; i++) {
          await request(app.getHttpServer())
            .post(`${API}/auth/login`)
            .send({ identifier: 'nobody', password: 'bad' })
            .expect(401);
        }
        await request(app.getHttpServer())
          .post(`${API}/auth/login`)
          .send({ identifier: 'nobody', password: 'bad' })
          .expect(429);
      },
      TEST_TIMEOUT,
    );
  },
);
