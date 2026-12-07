import { expect, test } from '@playwright/test';

const TOURIST = '00000000-0000-4000-8000-000000000003';
const API = process.env.PLAYWRIGHT_API_URL ?? 'http://127.0.0.1:3001/api/v1';

test.describe('WP-15 offerings: Kaptai Lake boat departure & eco-park entry ticket', () => {
  test('books a Kaptai Lake boat departure end-to-end through shared checkout', async ({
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

    await page.goto('/d/rangamati/boats');
    await expect(
      page.getByRole('heading', { name: /Kaptai Lake & Shuvolong Waterfall Cruise/i }),
    ).toBeVisible({ timeout: 20_000 });

    await page.goto('/l/activity-kaptai-lake-shuvolong-boat');
    await page.getByRole('button', { name: /Tomorrow/i }).click();
    await expect(page.getByRole('button', { name: /left$/i }).first()).toBeEnabled({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: /Continue to checkout/i }).click();

    await expect(page).toHaveURL(/\/checkout\//, { timeout: 20_000 });
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    await page.getByRole('radio', { name: /bKash/i }).check();
    await page.getByRole('button', { name: /^Pay/ }).click();

    await expect(page.getByText('Provider: SANDBOX')).toBeVisible();
    await expect(page.getByText(/^SBX-ACT-/)).toBeVisible();
    await page.getByRole('button', { name: 'Approve' }).click();

    await expect(page.getByRole('heading', { name: 'Booking Confirmed!' })).toBeVisible();
    const ref = (await page.getByText(/^ACT-[A-F0-9]{6}$/).textContent())!.trim();

    await page.goto(`/trips/${ref}`);
    await expect(page.getByText(ref).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/SANDBOX/).first()).toBeVisible();

    const apiRes = await request.get(`${API}/bookings/${ref}`, {
      headers: { 'x-demo-user-id': TOURIST },
    });
    expect(apiRes.ok()).toBe(true);
    const body = (await apiRes.json()) as {
      data: { status: string; ticket: { code: string } | null };
    };
    expect(body.data.status).toBe('CONFIRMED');
    expect(body.data.ticket?.code).toBe(ref);
    // Confirmed ticket remains readable after a full offline reload, including QR.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const cache = JSON.parse(localStorage.getItem('coastline_offline_tickets_v1') ?? 'null');
          return cache?.tickets.some(
            (t: { trip: { ref: string }; qrSvg?: string }) =>
              t.trip.ref === location.pathname.split('/')[2] && !!t.qrSvg,
          );
        }),
      )
      .toBe(true);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Saved offline' })).toBeVisible();
    await expect(page.getByRole('img', { name: `QR ticket ${ref}` })).toBeVisible();
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      }
    }
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'All saved tickets' })).toBeFocused();
    await page.goto('/trips');
    await expect(page.getByRole('heading', { name: 'Saved offline' })).toBeVisible();
    await expect(page.getByText(ref, { exact: false }).first()).toBeVisible();
    await context.setOffline(false);
    expect(pageErrors).toEqual([]);
  });

  test('books and cancels an eco-park entry ticket end-to-end', async ({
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

    await page.goto('/d/rangamati/tickets');
    await expect(
      page.getByRole('heading', { name: /Kaptai Eco-Park & Hanging Bridge Pass/i }),
    ).toBeVisible({ timeout: 20_000 });

    await page.goto('/l/activity-kaptai-eco-park-entry');
    await page.getByRole('button', { name: /Tomorrow/i }).click();
    await expect(page.getByRole('button', { name: /left$/i }).first()).toBeEnabled({
      timeout: 15_000,
    });
    await page.getByRole('button', { name: /Continue to checkout/i }).click();

    await expect(page).toHaveURL(/\/checkout\//, { timeout: 20_000 });
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    await page.getByRole('button', { name: /^Pay/ }).click();
    await page.getByRole('button', { name: 'Approve' }).click();

    await expect(page.getByRole('heading', { name: 'Booking Confirmed!' })).toBeVisible();
    const ref = (await page.getByText(/^ACT-[A-F0-9]{6}$/).textContent())!.trim();

    await page.goto(`/trips/${ref}`);
    await page.getByRole('button', { name: 'Cancel booking' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel booking' }).click();
    await expect(page.getByText('Booking cancelled.')).toBeVisible({ timeout: 15_000 });

    const apiRes = await request.get(`${API}/bookings/${ref}`, {
      headers: { 'x-demo-user-id': TOURIST },
    });
    expect(apiRes.ok()).toBe(true);
    const body = (await apiRes.json()) as {
      data: { status: string; payments: Array<{ type: string; status: string }> };
    };
    expect(body.data.status).toBe('CANCELLED');
    expect(body.data.payments.some((p) => p.type === 'REFUND' && p.status === 'SUCCEEDED')).toBe(
      true,
    );
    expect(pageErrors).toEqual([]);
  });
});
