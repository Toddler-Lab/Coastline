import { test, expect } from '../support/fixtures';
import { arrive, expectNoHorizontalOverflow } from '../support/helpers';

/** docs/testing.md section 2, journey 7. Places are hidden, never deleted. */
test('admin creates a destination and spot -> visible on Explore -> hidden again', async ({
  openAs,
  runId,
}) => {
  test.slow();
  const slug = `e2e-${runId}`;
  const name = `Nijhum Dwip ${runId}`;
  const spotSlug = `chowdhury-khal-${runId}`;
  const spotName = `Chowdhury Khal ${runId}`;

  // 1. Admin creates the destination, then a spot inside it.
  const admin = await openAs('admin');
  await admin.goto('/admin/destinations');
  await admin.getByRole('button', { name: 'Add destination' }).click();
  await admin.getByLabel('URL slug').fill(slug);
  await admin.getByLabel('Name', { exact: true }).fill(name);
  await admin.getByLabel('Tagline').fill('Deer, mangroves and quiet island beaches');
  await admin.getByLabel('Latitude').fill('22.0466');
  await admin.getByLabel('Longitude').fill('91.0233');
  await admin.getByRole('button', { name: 'Create destination' }).click();
  await arrive(admin, new RegExp(`/admin/destinations/${slug}$`));

  await admin.getByRole('button', { name: 'Add spot' }).click();
  await admin.getByLabel('Slug', { exact: true }).fill(spotSlug);
  await admin.getByLabel('Spot name').fill(spotName);
  await admin.getByLabel(/^Description/).fill('Mangrove channel where spotted deer come to drink.');
  await admin.getByLabel('Latitude').fill('22.0601');
  await admin.getByLabel('Longitude').fill('91.0402');
  await admin.getByRole('button', { name: 'Create spot' }).click();
  const spotRow = admin.getByRole('region', { name: /Spots/ }).getByRole('listitem').filter({
    hasText: spotName,
  });
  await expect(spotRow.getByText('Visible')).toBeVisible();
  await expectNoHorizontalOverflow(admin);

  // 2. Visitors find it on Explore and open it, then the spot.
  const guest = await openAs(null);
  await guest.goto('/');
  const launcher = guest.getByRole('search', { name: 'Launch destination and service' });
  await expect(launcher.locator(`option[value="${slug}"]`)).toHaveText(name);
  await launcher.getByLabel('Destination').selectOption(slug);
  await launcher.getByRole('button', { name: 'Explore' }).click();
  await arrive(guest, new RegExp(`/d/${slug}$`));
  await expect(guest.getByRole('heading', { name }).first()).toBeVisible();
  const spotPage = await guest.goto(`/d/${slug}/s/${spotSlug}`);
  expect(spotPage?.status()).toBe(200);
  await expect(guest.getByRole('heading', { name: spotName }).first()).toBeVisible();
  await expectNoHorizontalOverflow(guest);

  // 3. Admin hides the spot, then the destination.
  await spotRow.getByRole('button', { name: 'Hide' }).click();
  await expect(spotRow.getByText('Hidden')).toBeVisible();
  expect((await guest.goto(`/d/${slug}/s/${spotSlug}`))?.status()).toBe(404);

  await admin.getByRole('checkbox', { name: /Visible to visitors/ }).uncheck();
  await admin.getByRole('button', { name: 'Save destination' }).click();
  await expect(admin.getByText('Destination updated.')).toBeVisible();
  await admin.goto('/admin/destinations');
  const card = admin.locator(`a[href="/admin/destinations/${slug}"]`);
  await expect(card.getByText('Hidden')).toBeVisible();

  // 4. Gone from Explore; the record still exists for admin.
  await guest.goto('/');
  await expect(
    guest
      .getByRole('search', { name: 'Launch destination and service' })
      .locator(`option[value="${slug}"]`),
  ).toHaveCount(0);
  expect((await guest.goto(`/d/${slug}`))?.status()).toBe(404);
});
