import { expect, test } from '@playwright/test';
const API = process.env.PLAYWRIGHT_API_URL ?? 'http://127.0.0.1:3001/api/v1';
const TOURIST = '00000000-0000-4000-8000-000000000003';
test('books a database ride package through shared sandbox checkout', async ({
  page,
  context,
  baseURL,
  request,
}) => {
  await context.addCookies([
    { name: 'coastline_demo_user', value: TOURIST, url: baseURL ?? 'http://127.0.0.1:3000' },
  ]);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/d/coxs-bazar/rides?package=coxs-coastal-bike-hire');
  await expect(page.getByLabel('Ride date')).toBeVisible({ timeout: 20000 });
  await page
    .getByLabel('Ride date')
    .fill(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  await page.getByRole('button', { name: /Continue to checkout/ }).click();
  await expect(page).toHaveURL(/\/checkout\//, { timeout: 20000 });
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await page.getByRole('radio', { name: /Nagad/ }).check();
  await page.getByRole('button', { name: /^Pay/ }).click();
  await expect(page.getByText('Provider: SANDBOX')).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('heading', { name: 'Booking Confirmed!' })).toBeVisible();
  const ref = (await page.getByText(/^RIDE-[A-F0-9]{8}$/).textContent())!.trim();
  const response = await request.get(`${API}/rides/jobs/me`, {
    headers: { 'x-demo-user-id': TOURIST },
  });
  expect(response.ok()).toBe(true);
  const { data } = await response.json();
  const job = data.find((j: { publicRef: string }) => j.publicRef === ref);
  expect(job.status).toBe('CONFIRMED');
  expect(job.payments).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ provider: 'SANDBOX', purpose: 'DEPOSIT', status: 'SUCCEEDED' }),
    ]),
  );
  expect(errors).toEqual([]);
});
