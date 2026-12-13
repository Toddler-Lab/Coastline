import { expect, test } from './support/fixtures';

test('button-styled and nav links show immediate pending feedback and skeleton under 1200ms RSC latency', async ({
  openAs,
}) => {
  const page = await openAs(null);
  await page.goto('/about');

  await page.route('**/*', async (route) => {
    const headers = route.request().headers();
    if (headers['rsc'] === '1' || route.request().url().includes('_rsc=')) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    await route.continue();
  });

  const tripsLink = page.locator('header nav a[href="/trips"]').first();
  await expect(tripsLink).toBeVisible();
  await tripsLink.click();

  await expect(page.locator('[data-testid="progress-line"][data-state="loading"]')).toBeAttached();
  await expect(page.locator('[data-skeleton="trips"]')).toBeVisible();

  await expect(page).toHaveURL(/\/trips/);
  await expect(page.locator('[data-skeleton="trips"]')).toHaveCount(0);
});

test('progress line still enters loading state under prefers-reduced-motion: reduce', async ({
  openAs,
}) => {
  const page = await openAs(null);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about');

  await page.route('**/*', async (route) => {
    const headers = route.request().headers();
    if (headers['rsc'] === '1' || route.request().url().includes('_rsc=')) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    await route.continue();
  });

  const planLink = page.locator('header nav a[href="/plan"]').first();
  await expect(planLink).toBeVisible();
  await planLink.click();

  await expect(page.locator('[data-testid="progress-line"][data-state="loading"]')).toBeAttached();
  await expect(page.locator('[data-skeleton="page"]')).toBeVisible();
});
