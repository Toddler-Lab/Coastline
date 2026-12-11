import { test, expect } from '../support/fixtures';
import {
  arrive,
  dhakaDayKey,
  expectNoHorizontalOverflow,
  payWithSandbox,
} from '../support/helpers';

/** docs/testing.md section 2, journey 1. */
test('explore -> destination -> spot -> book a sunbed -> pay (SANDBOX) -> ticket offline', async ({
  openAs,
  tourist,
}, testInfo) => {
  const page = await openAs(tourist);

  // Explore lists every destination; open Cox's Bazar.
  await page.goto('/');
  await page.getByRole('link', { name: "Cox's Bazar", exact: true }).first().click();
  await arrive(page, /\/d\/coxs-bazar$/);
  await expect(page.getByRole('heading', { name: /Cox's Bazar/ }).first()).toBeVisible();

  // Destination -> its spots -> Laboni Beach.
  await page.getByRole('link', { name: /Explore \d+ spots/ }).click();
  await arrive(page, /\/d\/coxs-bazar\/spots$/);
  const laboni = page.getByRole('button', { name: 'Laboni Beach', exact: true });
  await laboni.click();
  await expect(laboni).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Laboni Beach', level: 3 })).toBeVisible();
  await page.getByRole('link', { name: 'Spot guide' }).click();
  await arrive(page, /\/d\/coxs-bazar\/s\/laboni-beach$/);
  await expectNoHorizontalOverflow(page);

  // Spot -> its sunbed picker, on a day no other spec books (one per viewport project).
  await page.getByRole('link', { name: 'Book sunbeds now' }).click();
  await arrive(page, /\/d\/coxs-bazar\/sunbeds\?spot=laboni-beach/);
  const day = dhakaDayKey(testInfo.project.name === 'mobile-360' ? 7 : 6);
  // Click the visible day tile, as a visitor does; Playwright scrolls it clear of the fixed
  // checkout bar (a forced click on the hidden radio can land on the bar instead).
  await page
    .locator('label')
    .filter({ has: page.locator(`input[type=radio][value="${day}"]`) })
    .click();
  await arrive(page, new RegExp(`date=${day}`));

  const freeBed = page.locator('label', { hasText: /free/i }).locator('input[type=checkbox]');
  await expect(freeBed.first()).toBeEnabled({ timeout: 20_000 });
  await freeBed.first().check({ force: true });
  await page.getByRole('button', { name: /Confirm & Reserve/ }).click();

  const { gatewayRef } = await payWithSandbox(page, /Nagad/);
  expect(gatewayRef).toMatch(/^SBX-BK-/);
  const ref = (await page.getByText(/^BK-\d{8}-[A-F0-9]{4}$/).textContent())!.trim();

  // The ticket opens in Trips, then stays readable (with its QR) after an offline reload.
  await page.getByRole('link', { name: /Open Digital Ticket/ }).click();
  await arrive(page, new RegExp(`/trips/${ref}$`));
  await expect(page.getByText(ref).first()).toBeVisible();
  await expect(page.getByText(/SANDBOX/).first()).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate((wanted) => {
        const cache = JSON.parse(
          localStorage.getItem('coastline_offline_tickets_v1') ?? 'null',
        ) as {
          tickets: Array<{ trip: { ref: string }; qrSvg?: string }>;
        } | null;
        return cache?.tickets.some((t) => t.trip.ref === wanted && !!t.qrSvg) ?? false;
      }, ref),
    )
    .toBe(true);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  // Plain browser navigations: offline, the service worker answers and nothing needs hydrating.
  await page.context().setOffline(true);
  await page.evaluate(() => location.reload());
  await expect(page.getByRole('heading', { name: 'Saved offline' })).toBeVisible();
  await expect(page.getByRole('img', { name: `QR ticket ${ref}` })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.evaluate(() => location.assign('/trips'));
  await expect(page).toHaveURL(/\/trips$/);
  await expect(page.getByRole('heading', { name: 'Saved offline' })).toBeVisible();
  await expect(page.getByText(ref).first()).toBeVisible();
  await page.context().setOffline(false);
});
