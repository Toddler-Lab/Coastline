import fs from 'node:fs';
import path from 'node:path';
import { expect, test as setup, type APIRequestContext } from '@playwright/test';
import { ACCOUNTS, SEED_PASSWORD, authFile } from './support/accounts';

/**
 * Real sign-in (WP-35) for every persona the journeys use. One persona signs in through the
 * `/sign-in` form; the rest call `POST /api/v1/auth/login` on the web origin, which sets the same
 * httpOnly session and CSRF cookies. A stored session that `GET /auth/me` still accepts is reused,
 * so repeated local runs stay inside the API's sign-in rate limit. One more tourist registers
 * through `POST /api/v1/auth/register` on every run (`newTourist`).
 */

async function sessionStillValid(
  request: APIRequestContext,
  persona: keyof typeof ACCOUNTS,
): Promise<boolean> {
  const file = authFile(persona);
  if (!fs.existsSync(file)) return false;
  const state = JSON.parse(fs.readFileSync(file, 'utf8')) as {
    cookies: Array<{ name: string; value: string }>;
  };
  const cookie = state.cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  const res = await request.get('/api/v1/auth/me', { headers: { cookie } });
  if (!res.ok()) return false;
  const body = (await res.json()) as { data: { user: { id: string } } };
  return body.data.user.id === ACCOUNTS[persona].id;
}

setup.beforeAll(() => {
  fs.mkdirSync(path.dirname(authFile('admin')), { recursive: true });
});

setup('tourist signs in through the /sign-in form', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Username or email').fill(ACCOUNTS.nusrat.username);
  await page.getByLabel('Password').fill(SEED_PASSWORD);
  await page.locator('form').getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/sign-in/, { timeout: 20_000 });

  const me = await page.request.get('/api/v1/auth/me');
  expect(me.ok()).toBe(true);
  expect(((await me.json()) as { data: { user: { id: string } } }).data.user.id).toBe(
    ACCOUNTS.nusrat.id,
  );
  await page.context().storageState({ path: authFile('nusrat') });
});

setup('a new tourist registers through the API', async ({ playwright, baseURL }) => {
  const api = await playwright.request.newContext({ baseURL });
  const username = `e2e.t${Date.now().toString(36)}`;
  const res = await api.post('/api/v1/auth/register', {
    data: {
      name: 'Mim Akter',
      username,
      email: `${username}@example.test`,
      password: 'Shell-Beach-2026!',
    },
  });
  expect(res.status(), await res.text()).toBe(201);
  await api.storageState({ path: authFile('newTourist') });
  await api.dispose();
});

for (const persona of Object.keys(ACCOUNTS) as Array<keyof typeof ACCOUNTS>) {
  if (persona === 'nusrat') continue;
  setup(`${persona} signs in through the API`, async ({ playwright, baseURL, request }) => {
    if (await sessionStillValid(request, persona)) return;
    const api = await playwright.request.newContext({ baseURL });
    const res = await api.post('/api/v1/auth/login', {
      data: { identifier: ACCOUNTS[persona].username, password: SEED_PASSWORD },
    });
    expect(res.status(), await res.text()).toBe(200);
    await api.storageState({ path: authFile(persona) });
    await api.dispose();
  });
}
