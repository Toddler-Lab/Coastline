import type { Page } from '@playwright/test';
import { expect, test } from './support/fixtures';
import { expectNoHorizontalOverflow } from './support/helpers';

/**
 * WP-43 done-when (docs/testing.md §4.1 Shell): the same AppHeader on every visitor page, the
 * five-area BottomBar on phones, the PlaceBar inside /d/*, and no sideways scroll at 320/390 px.
 */

async function listingPath(page: Page): Promise<string> {
  await page.goto('/d/coxs-bazar/stay');
  const href = await page.locator('main a[href^="/l/"]').first().getAttribute('href');
  expect(href, 'a listing link on the stay list').toBeTruthy();
  return href!.split('?')[0]!;
}

/** The accessible names of the top bar's controls, in order. */
async function headerControls(page: Page): Promise<string[]> {
  return (
    page
      .getByRole('banner')
      .locator('a, button')
      .evaluateAll((els) =>
        els
          .filter((el) => (el as HTMLElement).offsetParent !== null)
          .map((el) => el.getAttribute('aria-label') ?? el.textContent?.trim() ?? ''),
      )
      // The Inbox unread badge is live data shared with parallel specs; compare the controls only.
      .then((names) => names.map((name) => name.replace(/\d+$/, '')))
  );
}

test('one visitor shell on the six reference routes', async ({ openAs, tourist }) => {
  const page = await openAs(tourist);
  const listing = await listingPath(page);
  const routes = ['/', '/d/coxs-bazar', '/d/coxs-bazar/s/laboni-beach', listing, '/trips', '/help'];

  let reference: string[] | null = null;
  for (const route of routes) {
    await page.goto(route);
    const controls = await headerControls(page);
    if (reference) expect(controls, `top bar on ${route}`).toEqual(reference);
    reference ??= controls;

    const inPlace = route.startsWith('/d/');
    await expect(page.getByTestId('place-bar')).toHaveCount(inPlace ? 1 : 0);
  }
});

test('place bar tabs stay at their own scope', async ({ openAs }) => {
  const page = await openAs(null);
  await page.goto('/d/coxs-bazar/s/laboni-beach');
  const bar = page.getByTestId('place-bar');
  const hrefs = await bar
    .locator('a')
    .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
  expect(hrefs[0]).toBe('/d/coxs-bazar');
  for (const href of hrefs.slice(1)) expect(href).toMatch(/^\/d\/coxs-bazar\/s\/laboni-beach/);
});

test('phones: five-area bottom bar and no sideways scroll at 320 and 390', async ({ openAs }) => {
  const page = await openAs(null);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const route of ['/', '/d/coxs-bazar', '/d/coxs-bazar/s/laboni-beach', '/help']) {
      await page.goto(route);
      await expectNoHorizontalOverflow(page);
      const bottom = page.getByRole('navigation', { name: 'Main' }).last();
      await expect(bottom.locator('a')).toHaveCount(5);
    }
  }
});
