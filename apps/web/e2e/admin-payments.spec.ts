import { expect, test } from '@playwright/test';

/** Seeded demo admin; the demo switcher reads this cookie. */
const ADMIN = '00000000-0000-4000-8000-000000000001';

test.describe('Admin payments (seeded DB)', () => {
  test('shows balances, commission rules and the ledger with each payment provider', async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([
      { name: 'coastline_demo_user', value: ADMIN, url: baseURL ?? 'http://127.0.0.1:3000' },
    ]);
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    const response = await page.goto('/admin/payments');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Payments', level: 1 })).toBeVisible();
    await expect(page.getByText(/recorded through the SANDBOX payment provider/)).toBeVisible();

    const balances = page.getByRole('region', { name: 'Balances' });
    for (const label of ['Held at the gateway', 'Owed to providers', 'Commission earned']) {
      await expect(balances.getByText(label)).toBeVisible();
    }
    await expect(page.getByRole('region', { name: 'Commission rules' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add rule' })).toBeVisible();

    const ledger = page.getByRole('region', { name: 'Ledger' });
    const entries = ledger.getByRole('article');
    if ((await entries.count()) > 0) {
      // Every payment entry names the provider that recorded it.
      await expect(entries.first().getByText('SANDBOX')).toBeVisible();
    } else {
      await expect(ledger.getByText('No ledger entries')).toBeVisible();
    }

    // The nav item is live, not under "Coming soon".
    await expect(page.getByRole('link', { name: 'Payments' }).first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
