import { expect, test } from '@playwright/test';

const TOURIST = '00000000-0000-4000-8000-000000000003';

for (const name of ['Laboni Beach → Inani Beach', "Rangamati → Cox's Bazar"]) {
  test(`plans and shares fixture route: ${name}`, async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: 'coastline_demo_user', value: TOURIST, url: baseURL ?? 'http://127.0.0.1:3000' },
    ]);
    await page.route('https://**/*', (route) => route.abort());
    await page.goto('/planner');
    await page.getByRole('button', { name, exact: true }).click();
    await expect(
      page
        .getByRole('region', { name: 'Estimated schedule' })
        .or(page.locator('[aria-label="Estimated schedule"]')),
    ).toBeVisible({ timeout: 15000 });
    await page.getByLabel('Available time (minutes)').fill('120');
    await expect(page.getByText('Road travel time is unknown.', { exact: false })).toBeVisible();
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
}
