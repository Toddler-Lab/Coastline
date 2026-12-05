import { expect, test } from '@playwright/test';

/** Seeded demo tourist (Nusrat Jahan); the demo switcher reads this cookie. */
const TOURIST = '00000000-0000-4000-8000-000000000003';
const API = process.env.PLAYWRIGHT_API_URL ?? 'http://127.0.0.1:3001/api/v1';

function dhakaDayKey(offsetDays: number): string {
  const dhaka = new Date(Date.now() + 6 * 3_600_000 + offsetDays * 86_400_000);
  return dhaka.toISOString().slice(0, 10);
}

test.describe('Held checkout journey (seeded DB, sandbox gateway)', () => {
  test('reserves a sunbed: hold, decline, pay again, approve', async ({
    page,
    context,
    baseURL,
    request,
  }) => {
    await context.addCookies([
      { name: 'coastline_demo_user', value: TOURIST, url: baseURL ?? 'http://127.0.0.1:3000' },
    ]);
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    // A few days ahead, so the run does not collide with seeded bookings.
    await page.goto(`/d/coxs-bazar/sunbeds?point=lab&date=${dhakaDayKey(5)}`);
    const freeBed = page.locator('label', { hasText: /free/i }).locator('input[type=checkbox]');
    // The picker enables beds once its time slots load; dev servers compile on first visit.
    await expect(freeBed.first()).toBeEnabled({ timeout: 20_000 });
    await freeBed.first().check({ force: true });
    await page.getByRole('button', { name: /Confirm & Reserve/ }).click();

    await expect(page).toHaveURL(/\/checkout\//, { timeout: 20_000 });
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    await page.getByRole('radio', { name: /Nagad/ }).check();
    await page.getByRole('button', { name: /^Pay/ }).click();

    // The gateway step names the server-chosen adapter and its own reference.
    await expect(page.getByText('Provider: SANDBOX')).toBeVisible();
    await expect(page.getByText(/^SBX-BK-/)).toBeVisible();
    await page.getByRole('button', { name: 'Decline' }).click();

    await expect(page.getByText('Payment declined')).toBeVisible();
    await expect(page.getByText(/Your booking is held until/)).toBeVisible();

    await page.getByRole('button', { name: /^Pay/ }).click();
    await page.getByRole('button', { name: 'Approve' }).click();

    await expect(page.getByRole('heading', { name: 'Booking Confirmed!' })).toBeVisible();
    const ref = (await page.getByText(/^BK-\d{8}-[A-F0-9]{4}$/).textContent())!.trim();

    const order = await request.get(`${API}/orders/${ref}`, {
      headers: { 'x-demo-user-id': TOURIST },
    });
    expect(order.ok()).toBe(true);
    const body = (await order.json()) as {
      data: { status: string; payments: Array<{ status: string; provider: string }> };
    };
    expect(body.data.status).toBe('CONFIRMED');
    expect(body.data.payments.map((p) => p.status)).toEqual(['FAILED', 'SUCCEEDED']);
    expect(body.data.payments.every((p) => p.provider === 'SANDBOX')).toBe(true);
    expect(pageErrors).toEqual([]);
  });
});
