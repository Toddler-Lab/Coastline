import { expect, type Page } from '@playwright/test';
import { hydrated } from './fixtures';

/**
 * Asserts the page reached `url` (often by a full navigation) and is hydrated and usable.
 * Navigations get a longer budget than other assertions: route prefetches from busy pages can
 * queue ahead of the server render on a loaded local machine.
 */
export async function arrive(page: Page, url: RegExp, options?: { timeout?: number }) {
  await expect(page).toHaveURL(url, { timeout: 45_000, ...options });
  await hydrated(page);
}

/** The Asia/Dhaka calendar date `offsetDays` from today, as `YYYY-MM-DD`. */
export function dhakaDayKey(offsetDays = 0): string {
  const dhaka = new Date(Date.now() + 6 * 3_600_000 + offsetDays * 86_400_000);
  return dhaka.toISOString().slice(0, 10);
}

/**
 * Walks the shared checkout (review -> contact -> pay) and approves the `SANDBOX` gateway step.
 * Returns the gateway reference the server issued, so callers can find the payment in the ledger.
 */
export async function payWithSandbox(
  page: Page,
  method: RegExp = /bKash/i,
): Promise<{ gatewayRef: string }> {
  await arrive(page, /\/checkout\//, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await page.getByRole('radio', { name: method }).check();
  await page.getByRole('button', { name: /^Pay/ }).click();

  // The gateway step names the server-chosen adapter and its own reference; no card data exists.
  await expect(page.getByText('Provider: SANDBOX')).toBeVisible({ timeout: 20_000 });
  const gatewayRef = (await page.getByText(/^SBX-/).first().textContent())!.trim();
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('heading', { name: 'Booking Confirmed!' })).toBeVisible({
    timeout: 20_000,
  });
  return { gatewayRef };
}

/** The booking reference shown on the confirmation screen. */
export async function confirmedRef(page: Page): Promise<string> {
  const value = page
    .locator('dt', { hasText: 'Booking Reference' })
    .locator('xpath=following-sibling::dd');
  return (await value.textContent())!.trim();
}

/** "Dec 9": the month-day label booking panels show for an Asia/Dhaka date key. */
export function monthDayLabel(dayKey: string): string {
  return new Date(`${dayKey}T12:00:00+06:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'Asia/Dhaka',
  });
}

/** Page has no horizontal scroll at its current viewport. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    `no horizontal overflow at ${page.viewportSize()?.width}px on ${page.url()}`,
  ).toBe(true);
}

/**
 * Asserts `path` shows the not-found page. Visitor routes stream behind a `loading.tsx` boundary
 * (WP-42), so `notFound()` keeps the `200` status Next.js has already sent and marks the page
 * `noindex` instead (next/dist/docs: loading "Status codes"). What matters is that nothing of the
 * hidden record renders and crawlers skip it.
 */
export async function expectNotFound(page: Page, path: string) {
  const response = await page.goto(path);
  expect([200, 404], `${path} status`).toContain(response?.status());
  await expect(page.getByRole('heading', { name: 'We could not find that page' })).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
}
