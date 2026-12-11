import { expect, test, type Locator, type Page } from '@playwright/test';

/** Sends a starter prompt and a follow-up inside the guide, expecting Coastline links back. */
async function chat(scope: Locator) {
  await scope.getByRole('button', { name: /1-day Cox's Bazar plan/i }).click();
  await expect(scope.getByText(/Cox's Bazar/i).first()).toBeVisible({ timeout: 15_000 });
  await expect(scope.locator('a[href="/d/coxs-bazar"]').first()).toBeVisible({ timeout: 15_000 });

  await scope.getByLabel('Ask Virtual Guide').fill('How do I plan a route in Sylhet?');
  await scope.getByRole('button', { name: 'Send' }).click();
  // The answer links the destination it names (the five link slots fill with Sylhet and its spots).
  await expect(scope.locator('a[href="/d/sylhet"]').first()).toBeVisible({ timeout: 15_000 });
}

async function noHorizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
}

test.describe('Nautix guide panel (/plan?panel=guide)', () => {
  test('docks beside the map on desktop, answers a starter prompt with Coastline links', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    const res = await page.goto('/plan?panel=guide');
    expect(res?.status()).toBe(200);

    const panel = page.getByRole('complementary', { name: /Nautix guide/i });
    await expect(panel).toBeVisible();
    await chat(panel);

    expect(await noHorizontalOverflow(page)).toBe(true);
    expect(pageErrors).toEqual([]);
  });

  test('opens as a sheet on a phone-width screen with no horizontal overflow', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/plan?panel=guide');

    const sheet = page.getByRole('dialog', { name: /Nautix guide/i });
    await expect(sheet).toBeVisible();
    await chat(sheet);

    expect(await noHorizontalOverflow(page)).toBe(true);
    expect(pageErrors).toEqual([]);
  });
});
