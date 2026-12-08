import { test, expect } from '../support/fixtures';
import { arrive, expectNoHorizontalOverflow } from '../support/helpers';

/** docs/testing.md section 2, journey 5. */
test('complaint: tourist files -> desk acknowledges -> desk resolves', async ({
  openAs,
  runId,
}) => {
  const description = `The sunbed attendant at Laboni asked for Tk 300 more than the booked price (${runId}).`;

  // 1. A tourist files an overcharging complaint at Laboni Beach. The account is new each run:
  //    a tourist may file five complaints an hour, and reruns must not depend on earlier ones.
  const visitor = await openAs('newTourist');
  await visitor.goto('/help/complaints/new');
  // The choice cards visually hide their radio inputs.
  await visitor.getByRole('radio', { name: 'Overcharging' }).check({ force: true });
  await expect(visitor.getByRole('radio', { name: 'Overcharging' })).toBeChecked();
  await visitor.getByLabel('Destination').selectOption('coxs-bazar');
  await visitor.getByLabel(/^Spot/).selectOption('laboni-beach');
  await visitor.getByLabel('What happened?').fill(description);
  await expectNoHorizontalOverflow(visitor);
  await visitor.getByRole('button', { name: 'Send complaint' }).click();
  await arrive(visitor, /\/help\/complaints\/[A-Z0-9-]+$/);
  const ref = visitor.url().split('/').pop()!;
  await expect(visitor.getByText('Received').first()).toBeVisible();

  // 2. The Cox's Bazar desk acknowledges it.
  const desk = await openAs('rana');
  await desk.goto(`/desk/complaints/${ref}`);
  await expect(desk.getByText(description)).toBeVisible();
  await desk.getByRole('button', { name: 'Acknowledge' }).click();
  await expect(desk.getByText('Acknowledged').first()).toBeVisible();

  await visitor.reload();
  await expect(visitor.getByText('Acknowledged').first()).toBeVisible();

  // 3. The desk resolves it with a note the visitor can read.
  const resolution = `Attendant refunded Tk 300 in person and was reminded of listed prices (${runId}).`;
  await desk.getByRole('button', { name: 'Resolve', exact: true }).click();
  await desk.getByLabel('What was done?').fill(resolution);
  await desk.getByRole('button', { name: 'Resolve complaint' }).click();
  await expect(desk.getByText('Resolved').first()).toBeVisible();
  await expectNoHorizontalOverflow(desk);

  await visitor.reload();
  await expect(visitor.getByText('Resolved').first()).toBeVisible();
  await expect(visitor.getByText(resolution)).toBeVisible();
});
