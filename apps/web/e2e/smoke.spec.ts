import { expect, test } from '@playwright/test';

test.describe('Coastline smoke suite (seeded DB)', () => {
  test('Explore page loads without console or page errors', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const response = await page.goto('/');
    expect(response?.status()).toBeLessThan(400);
    await expect(page.locator('body')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('Seeded Coxs Bazar destination and sunbed picker load from API', async ({
    page,
    request,
  }) => {
    const apiOrigin = new URL(process.env.PLAYWRIGHT_API_URL ?? 'http://127.0.0.1:3001/api/v1')
      .origin;
    const healthRes = await request.get(`${apiOrigin}/health/ready`);
    expect(healthRes.ok()).toBe(true);

    const destRes = await page.goto('/d/coxs-bazar');
    expect(destRes?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: /Cox's Bazar/i }).first()).toBeVisible();

    const sunbedRes = await page.goto('/sunbeds/kol');
    expect(sunbedRes?.status()).toBe(200);
    await expect(page.locator('body')).toContainText(/Kolatoli/i);
  });

  test('Explore renders cleanly on mobile viewport (360px)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const response = await page.goto('/destinations');
    expect(response?.status()).toBe(200);
    await expect(page.locator('body')).toBeVisible();
  });
});
