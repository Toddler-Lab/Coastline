import { expect, test } from '@playwright/test';

/**
 * WP-44 done-when (docs/testing.md §4.1 Redirects): one case per row of design.md §6.2. Each
 * answers with a permanent redirect and keeps the query string.
 */
const CASES: Array<[string, string]> = [
  ['/planner', '/plan'],
  ['/saved', '/trips'],
  ['/nearby', '/search?type=nearby'],
  ['/profile', '/account'],
  ['/stays', '/search?type=stay'],
  ['/dining', '/search?type=food'],
  ['/activities', '/search?type=things-to-do'],
  ['/rides', '/search?type=rides'],
  ['/photographers', '/search?type=photographers'],
  ['/sunbeds', '/search?type=sunbeds'],
  ['/d/sylhet/activities', '/d/sylhet/things-to-do'],
  ['/d/coxs-bazar/s/laboni-beach/stay', '/d/coxs-bazar/stay?spot=laboni-beach'],
  ['/d/coxs-bazar/s/laboni-beach/sunbeds', '/d/coxs-bazar/sunbeds?spot=laboni-beach'],
];

for (const [from, to] of CASES) {
  test(`${from} → ${to}`, async ({ request }) => {
    const res = await request.get(`${from}${from.includes('?') ? '&' : '?'}utm=keep`, {
      maxRedirects: 0,
    });
    expect([301, 308]).toContain(res.status());
    const location = new URL(res.headers()['location']!, 'http://x');
    const expected = new URL(to, 'http://x');
    expect(location.pathname).toBe(expected.pathname);
    for (const [key, value] of expected.searchParams) {
      expect(location.searchParams.get(key)).toBe(value);
    }
    expect(location.searchParams.get('utm')).toBe('keep');
  });
}

test('/sunbeds/[beachPoint] resolves to the spot in the one picker', async ({ request }) => {
  const res = await request.get('/sunbeds/kol', { maxRedirects: 0 });
  expect([301, 308]).toContain(res.status());
  expect(res.headers()['location']).toMatch(/^\/d\/coxs-bazar\/sunbeds\?spot=/);
});
