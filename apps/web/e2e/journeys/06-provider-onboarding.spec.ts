import { test, expect } from '../support/fixtures';
import { arrive, expectNoHorizontalOverflow } from '../support/helpers';

/** docs/testing.md section 2, journey 6. */
test('provider onboarding: apply -> admin approves -> listing submitted -> approved -> visible on Explore', async ({
  openAs,
  runId,
}) => {
  test.slow();
  const username = `e2e.${runId}`;
  const business = `Kaptai Kayak Co ${runId}`;
  const listingTitle = `Sunrise kayak on Kaptai Lake ${runId}`;

  // 1. A new visitor creates an account through the real sign-up form, then applies.
  const applicant = await openAs(null);
  await applicant.goto('/sign-up?next=/become-a-provider');
  await applicant.getByLabel('Full name').fill('Mitu Chakma');
  await applicant.getByLabel('Username').fill(username);
  await expect(applicant.getByText(/available/i).first()).toBeVisible();
  await applicant.getByLabel('Email').fill(`${username}@example.test`);
  await applicant.getByLabel('Password', { exact: true }).fill('Kayak-Lake-2026!');
  await applicant.locator('form').getByRole('button', { name: 'Create account' }).click();
  await arrive(applicant, /\/become-a-provider$/);

  await applicant.getByLabel('Business name', { exact: true }).fill(business);
  await applicant.getByLabel('Primary destination').selectOption({ label: 'Rangamati' });
  await applicant.getByLabel('Business phone').fill('+880 1000-000000');
  await applicant.getByLabel(/^Short summary/).fill('Guided sunrise kayaking on Kaptai Lake.');
  // Apply for tours only: the form starts with ACTIVITY and keeps at least one type selected.
  await applicant.getByRole('button', { name: 'TOUR', exact: true }).click();
  await applicant.getByRole('button', { name: 'ACTIVITY', exact: true }).click();
  await expect(applicant.getByRole('button', { name: 'ACTIVITY', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(applicant.getByRole('button', { name: 'TOUR', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expectNoHorizontalOverflow(applicant);
  await applicant.getByRole('button', { name: 'Submit provider application' }).click();
  await arrive(applicant, /\/provider$/);

  // 2. Admin finds the application and approves the provider and its service type.
  const admin = await openAs('admin');
  await admin.goto('/admin/providers');
  await admin.getByLabel('Filter providers').fill(business);
  await admin.getByRole('link', { name: new RegExp(business) }).click();
  await expect(admin.getByText('APPLIED', { exact: true }).first()).toBeVisible();
  await admin.getByRole('button', { name: 'Approve provider' }).click();
  await expect(admin.getByRole('button', { name: 'Approve provider' })).toHaveCount(0);
  await expect(admin.getByText('APPROVED', { exact: true }).first()).toBeVisible();

  // 3. The new provider creates a tour listing and submits it for review.
  await applicant.goto('/provider/listings');
  await applicant.getByRole('button', { name: 'New listing' }).click();
  // Only the service type the admin approved is offered.
  await expect(applicant.getByLabel('Service type').locator('option')).toHaveText(['TOUR']);
  await applicant.getByLabel('Destination').selectOption({ label: 'Rangamati' });
  await applicant.getByLabel('Listing title').fill(listingTitle);
  await applicant.getByLabel('Summary').fill('Two hours paddling past floating villages at dawn.');
  await applicant
    .getByLabel('Description')
    .fill('Life jackets, dry bags and a local guide included.');
  await applicant.getByLabel('Starting price (Tk)').fill('1500');
  await applicant.getByRole('button', { name: 'Create & submit for approval' }).click();
  await arrive(applicant, /\/provider\/listings\/[^/]+$/);
  await expect(applicant.getByText('PENDING REVIEW').first()).toBeVisible();

  // Not on Explore until approved.
  const guest = await openAs(null);
  await guest.goto('/d/rangamati/tours');
  await expect(guest.getByText(listingTitle)).toHaveCount(0);

  // 4. Admin approves the listing.
  await admin.goto('/admin/listings');
  // The page opens on the revision queue whenever revisions are pending.
  await admin.getByRole('button', { name: /^All Listings \(\d+\)$/ }).click();
  await admin.getByLabel('Search listings').fill(listingTitle);
  const row = admin.locator('div.p-4', { hasText: listingTitle });
  await row.getByRole('button', { name: 'Approve' }).click();
  await expect(row.getByText('ACTIVE')).toBeVisible();

  // 5. Visitors find it on Explore and can open it.
  await guest.reload();
  const card = guest.getByRole('link', { name: new RegExp(listingTitle) }).first();
  await expect(card).toBeVisible();
  await card.click();
  await arrive(guest, /\/l\/[^/]+$/);
  await expect(guest.getByRole('heading', { name: listingTitle })).toBeVisible();
  await expectNoHorizontalOverflow(guest);
});
