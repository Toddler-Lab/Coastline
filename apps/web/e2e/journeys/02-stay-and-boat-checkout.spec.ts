import { test, expect } from '../support/fixtures';
import {
  arrive,
  confirmedRef,
  dhakaDayKey,
  expectNoHorizontalOverflow,
  monthDayLabel,
  payWithSandbox,
} from '../support/helpers';

/** docs/testing.md section 2, journey 2: two services, one shared checkout. */
test('books a stay and a boat departure through the shared checkout', async ({
  openAs,
  tourist,
}, testInfo) => {
  const mobile = testInfo.project.name === 'mobile-360';
  const page = await openAs(tourist);

  // Stay: Cox's Bazar stays -> Sayeman Beach Resort -> one night, first room that fits.
  await page.goto('/d/coxs-bazar/stay');
  await page
    .getByRole('link', { name: /Sayeman Beach Resort/ })
    .first()
    .click();
  await arrive(page, /\/l\/hotel-sayeman-beach-resort$/);
  // "Choose room" on phones, "Choose dates and room" in the desktop booking panel.
  await page
    .getByRole('link', { name: /^Choose (dates and )?room$/ })
    .first()
    .click();
  await arrive(page, /\/l\/hotel-sayeman-beach-resort\/book/);
  const checkIn = dhakaDayKey(mobile ? 12 : 10);
  await page.locator(`input[type=radio][value="${checkIn}"]`).check({ force: true });
  await page.getByRole('button', { name: 'See rooms for 1 night' }).click();
  const room = page.locator('input[type=radio][name=room]:not([disabled])').first();
  await expect(room).toBeVisible({ timeout: 20_000 });
  await room.check();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Continue to checkout' }).click();

  const stay = await payWithSandbox(page, /bKash/i);
  const stayRef = await confirmedRef(page);
  await expect(page.getByText('Sayeman Beach Resort')).toBeVisible();

  // Boat: Rangamati things to do (boats folded in by WP-44) -> Kaptai Lake cruise -> a departure.
  await page.goto('/d/rangamati/things-to-do');
  // The cruise's own Book link, not the place bar's Book tab or another activity.
  await page
    .locator('a[href="/l/activity-kaptai-lake-shuvolong-boat"]')
    .filter({ hasText: /^Book$/ })
    .first()
    .click();
  await arrive(page, /\/l\/activity-kaptai-lake-shuvolong-boat$/);
  const departureDay = dhakaDayKey(mobile ? 3 : 2);
  await page.getByRole('button', { name: new RegExp(`${monthDayLabel(departureDay)}$`) }).click();
  const seat = page.getByRole('button', { name: /left$/ }).first();
  await expect(seat).toBeEnabled({ timeout: 20_000 });
  await seat.click();
  await page.getByRole('button', { name: /Continue to checkout/ }).click();

  const boat = await payWithSandbox(page, /Nagad/i);
  const boatRef = await confirmedRef(page);
  expect(boatRef).toMatch(/^ACT-[A-F0-9]{6}$/);
  expect(boatRef).not.toBe(stayRef);
  expect(stay.gatewayRef).not.toBe(boat.gatewayRef);

  // Both bookings sit in Trips, each with its SANDBOX receipt.
  for (const ref of [stayRef, boatRef]) {
    await page.goto(`/trips/${ref}`);
    await expect(page.getByText(ref).first()).toBeVisible();
    await expect(page.getByText(/SANDBOX/).first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }
  const res = await page.request.get(`/api/v1/bookings/${boatRef}`);
  expect(res.ok()).toBe(true);
  expect(((await res.json()) as { data: { status: string } }).data.status).toBe('CONFIRMED');
});
