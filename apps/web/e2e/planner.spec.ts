import { expect, test } from '@playwright/test';

const TOURIST = '00000000-0000-4000-8000-000000000003';

const EXPECTED_FILTER_CHIPS = [
  'All',
  'On Coastline',
  'Spots',
  'Food',
  'Stays',
  'Transport',
  'Nature',
];

test('plans and shares route via search bar with flat map and 7 filter chips', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: 'coastline_demo_user', value: TOURIST, url: baseURL ?? 'http://127.0.0.1:3000' },
  ]);
  await page.route('https://**/*', (route) => route.abort());
  await page.goto('/plan');

  // Redesigned flat map without Map | Satellite toggle.
  await expect(page.getByRole('region', { name: 'Map' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Satellite' })).toHaveCount(0);

  // 7 filter chips are visible in the floating map filter bar.
  const filterGroup = page.getByRole('group', { name: 'Filter map places' });
  await expect(filterGroup).toBeVisible();
  for (const chip of EXPECTED_FILTER_CHIPS) {
    await expect(filterGroup.getByRole('button', { name: chip, exact: true })).toBeVisible();
  }

  const search = page.getByRole('combobox', { name: 'Search places or landmarks' });
  await search.fill('Laboni');
  await page
    .getByRole('option', { name: /Laboni Beach/i })
    .first()
    .click();
  await page.getByRole('button', { name: 'Set as Start (A)' }).click();

  await search.fill('Inani');
  await page
    .getByRole('option', { name: /Inani Beach/i })
    .first()
    .click();
  await page.getByRole('button', { name: 'Set as End (B)' }).click();

  const fixtureBanner = page.getByText('Preview line (live road timing unavailable)');
  const roadMetric = page.getByText(/\d+(\.\d+)?\s*km/).first();
  await expect(fixtureBanner.or(roadMetric)).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Share with Hired Ride' }).click();
  await expect(page.getByText(/Anyone with the link can view/)).toBeVisible();
  const response = page.waitForResponse(
    (res) => res.url().endsWith('/tour-planner/routes') && res.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Create public link' }).click();
  const saved = await response;
  expect(saved.status()).toBe(201);
  const { data } = await saved.json();
  if (data.isDemoGeometry) {
    expect(data.durationSeconds).toBeNull();
  } else {
    expect(data.distanceMeters).toBeGreaterThan(0);
  }
  await page.goto(`/routes/${data.shareCode}`);
  await expect(page.getByRole('button', { name: 'Delete shared route' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete shared route' }).click();
  await expect(page).toHaveURL(/\/plan$/);
});

test('starter day route and Book -> ?from=plan Back to planner return flow', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: 'coastline_demo_user', value: TOURIST, url: baseURL ?? 'http://127.0.0.1:3000' },
  ]);
  await page.route('https://**/*', (route) => route.abort());
  await page.goto('/plan');

  // Apply a starter day route.
  await page.getByRole('button', { name: /Marine Drive Coast/i }).click();
  const fixtureBanner = page.getByText('Preview line (live road timing unavailable)');
  const roadMetric = page.getByText(/\d+(\.\d+)?\s*km/).first();
  await expect(fixtureBanner.or(roadMetric)).toBeVisible({ timeout: 15000 });

  // Click Book on a Coastline listing stop and verify ?from=plan return bar.
  const stopsRegion = page.getByRole('region', { name: 'Stops along route' });
  const bookLink = stopsRegion.getByRole('link', { name: 'Book' }).first();
  await expect(bookLink).toBeVisible();
  await bookLink.click();
  await expect(page).toHaveURL(/from=plan/);
  const backLink = page.getByRole('link', { name: 'Back to planner' });
  await expect(backLink).toBeVisible();
  await backLink.click();
  await expect(page).toHaveURL(/\/plan$/);
  await expect(page.getByText(/Laboni Beach/i).first()).toBeVisible();
});

test('mobile bottom sheet peek/half/full at 390x844', async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([
    { name: 'coastline_demo_user', value: TOURIST, url: baseURL ?? 'http://127.0.0.1:3000' },
  ]);
  await page.route('https://**/*', (route) => route.abort());
  await page.goto('/plan');

  const sheet = page.getByTestId('planner-mobile-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute('data-sheet-state', 'peek');

  await page.getByRole('button', { name: 'Expand route drawer' }).click();
  await expect(sheet).toHaveAttribute('data-sheet-state', 'half');

  // Starter routes are visible in the expanded mobile sheet.
  await expect(sheet.getByRole('button', { name: /Marine Drive Coast/i })).toBeVisible();

  await page.getByRole('button', { name: 'Expand route drawer to full height' }).click();
  await expect(sheet).toHaveAttribute('data-sheet-state', 'full');

  await page.getByRole('button', { name: 'Collapse route drawer' }).click();
  await expect(sheet).toHaveAttribute('data-sheet-state', 'peek');
});
