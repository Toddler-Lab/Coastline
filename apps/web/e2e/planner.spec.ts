import { expect, test } from '@playwright/test';

const TOURIST = '00000000-0000-4000-8000-000000000003';

test('plans and shares route via search bar', async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: 'coastline_demo_user', value: TOURIST, url: baseURL ?? 'http://127.0.0.1:3000' },
  ]);
  await page.route('https://**/*', (route) => route.abort());
  await page.goto('/planner');

  const search = page.getByLabel('Search real map places');
  await search.fill('Laboni');
  await page
    .getByRole('button', { name: /Laboni Beach/i })
    .first()
    .click();
  await page.getByRole('button', { name: 'Start (A)' }).click();

  await search.fill('Inani');
  await page
    .getByRole('button', { name: /Inani Beach/i })
    .first()
    .click();
  await page.getByRole('button', { name: 'End (B)' }).click();

  await expect(page.getByText('Preview line (live road timing unavailable)')).toBeVisible({
    timeout: 15000,
  });
  await page.getByRole('button', { name: 'Share with Hired Ride' }).click();
  await expect(page.getByText(/Anyone with the link can view/)).toBeVisible();
  const response = page.waitForResponse(
    (res) => res.url().endsWith('/tour-planner/routes') && res.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Create public link' }).click();
  const saved = await response;
  expect(saved.status()).toBe(201);
  const { data } = await saved.json();
  expect(data.isDemoGeometry).toBe(true);
  expect(data.durationSeconds).toBeNull();
  await page.goto(`/routes/${data.shareCode}`);
  await expect(page.getByRole('button', { name: 'Delete shared route' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete shared route' }).click();
  await expect(page).toHaveURL(/\/planner$/);
});
