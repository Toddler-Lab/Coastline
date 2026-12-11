import { test, expect } from '../support/fixtures';
import { arrive, dhakaDayKey, expectNoHorizontalOverflow } from '../support/helpers';

const CHECKPOINT = 'Marine Drive Sea-View Cafe';

/**
 * docs/testing.md section 2, journey 8. The API this suite starts runs the planner with
 * TOUR_PLANNER_PROVIDER_MODE=fixture, so no routing, place or geocoding service is called.
 */
test('planner: Laboni -> Inani preset -> checkpoint -> labelled stops -> share -> /routes/<code> -> ride request', async ({
  openAs,
  tourist,
}) => {
  test.slow();
  const page = await openAs(tourist);

  // 1. Pick Laboni -> Inani via the map place search bar.
  await page.goto('/plan');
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
  await expect(page.getByText(/Laboni Beach/i).first()).toBeVisible();
  await expect(page.getByText(/Inani Beach/i).first()).toBeVisible();
  // Fixture routing draws a preview line and never claims a road distance or time.
  await expect(page.getByText('Preview line (live road timing unavailable)')).toBeVisible();

  // 2. Suggested stops carry their type and source: Coastline listings and general places.
  const stops = page.getByRole('list', { name: 'Suggested stops' });
  const listing = stops.getByRole('listitem').filter({ hasText: 'Coastline listing' }).first();
  await expect(listing).toContainText(/Coastline (Listing|Dining)/);
  const general = stops.getByRole('listitem').filter({ hasText: CHECKPOINT });
  await expect(general).toContainText('General place');
  await expect(general).toContainText('Coastline Route Fixture');

  // 3. Add a general place as a checkpoint.
  await general.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('button', { name: `Remove ${CHECKPOINT}` })).toBeVisible();
  await expect(stops.getByRole('listitem').filter({ hasText: CHECKPOINT })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);

  // 4. Share the route and read its code from the link.
  // Desktop shows the full pill; phones show the compact Share button in the route panel.
  await page
    .getByRole('button', { name: /^Share( with Hired Ride)?$/ })
    .first()
    .click();
  // Nothing is published until the tourist approves the public link.
  await expect(page.getByText(/Anyone with the link can view your route/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Shareable route link' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Create public link' }).click();
  const link = page.getByRole('textbox', { name: 'Shareable route link' });
  await expect(link).toHaveValue(/\/routes\/[A-Za-z0-9-]+$/, { timeout: 20_000 });
  const shareCode = (await link.inputValue()).split('/routes/')[1]!;

  // 5. Anyone with the link opens the driver view.
  const driver = await openAs(null);
  const shared = await driver.goto(`/routes/${shareCode}`);
  expect(shared?.status()).toBe(200);
  await expect(driver.getByText(/Laboni Beach/i).first()).toBeVisible();
  await expect(driver.getByText(/Inani Beach/i).first()).toBeVisible();
  await expect(driver.getByText(CHECKPOINT).first()).toBeVisible();
  await expectNoHorizontalOverflow(driver);

  // 6. Attach the route to a new ride request.
  await page.getByRole('link', { name: 'Hire a new ride for this route' }).click();
  await arrive(page, new RegExp(`/search\\?type=rides&route=${shareCode}$`));
  await expect(page.getByText(`Planned Route (${shareCode})`).first()).toBeVisible();
  await expect(page.getByLabel('Pickup point')).toHaveValue(/Laboni Beach/i);
  await expect(page.getByLabel('Dropoff / route')).toHaveValue(/Inani Beach/i);
  await page.getByLabel('Ride date').fill(dhakaDayKey(2));
  await page.getByRole('button', { name: 'Post Request for Sealed Bids' }).click();
  const posted = page.getByText(/Request \S+ posted to verified/);
  await expect(posted).toBeVisible();
  const requestRef = /Request (\S+) posted/.exec((await posted.textContent())!)![1]!;

  const mine = await page.request.get('/api/v1/rides/requests/me');
  expect(mine.ok()).toBe(true);
  const request = (
    (await mine.json()) as {
      data: Array<{ publicRef: string; tourRoute: { shareCode: string } | null }>;
    }
  ).data.find((r) => r.publicRef === requestRef);
  expect(request?.tourRoute?.shareCode).toBe(shareCode);
});
