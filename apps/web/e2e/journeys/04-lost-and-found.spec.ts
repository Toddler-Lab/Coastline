import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import {
  arrive,
  dhakaDayKey,
  expectNoHorizontalOverflow,
  expectNotFound,
} from '../support/helpers';

/** Fills the shared place, category and time-window fields of a lost-and-found form. */
async function fillWhereAndWhen(page: Page, windowLegend: string) {
  await page.getByLabel('Destination').selectOption('coxs-bazar');
  await page.getByLabel(/^Spot/).selectOption('laboni-beach');
  await page.getByLabel('What is it?').selectOption('WALLET');
  const when = page.getByRole('group', { name: windowLegend });
  await when.getByLabel('Date').fill(dhakaDayKey(-1));
  await when.getByLabel('From').fill('10:00');
  await when.getByLabel('To').fill('12:00');
}

/** docs/testing.md section 2, journey 4. */
test('lost and found: report lost -> desk logs found -> match -> claim -> handover', async ({
  openAs,
  tourist,
  runId,
}) => {
  test.slow();
  const lostTitle = `Brown leather wallet ${runId}`;
  const foundTitle = `Brown wallet ${runId}`;

  // 1. The tourist reports a lost wallet at Laboni Beach.
  const visitor = await openAs(tourist);
  await visitor.goto('/help/lost-found/report');
  await visitor.getByRole('radio', { name: 'I lost something' }).check({ force: true });
  await expect(visitor.getByRole('radio', { name: 'I lost something' })).toBeChecked();
  await fillWhereAndWhen(visitor, 'When did you lose it?');
  await visitor.getByLabel('Short title').fill(lostTitle);
  await visitor
    .getByLabel('Public description')
    .fill('Brown leather bifold, lost near the sunbeds.');
  await visitor.getByLabel(/^Private details/).fill('Library card and a blue ticket stub inside.');
  await expectNoHorizontalOverflow(visitor);
  await visitor.getByRole('button', { name: 'Report lost item' }).click();
  await arrive(visitor, /\/help\/lost-found\/[A-Z0-9-]+$/);
  const lostRef = visitor.url().split('/').pop()!;

  // 2. The Cox's Bazar desk logs a found wallet with two verification questions.
  const desk = await openAs('rana');
  await desk.goto('/desk/lost-found/new');
  await fillWhereAndWhen(desk, 'When was it found?');
  await desk.getByLabel('Short title').fill(foundTitle);
  await desk.getByLabel('Public description').fill('Brown wallet handed in at the Laboni desk.');
  await desk.getByLabel(/^Private details/).fill('Contains a library card.');
  await desk.getByLabel('Where is it stored?').fill('Locker 3');
  await desk.getByLabel('Question 1').fill('What colour is the wallet?');
  await desk.getByLabel('Answer').nth(0).fill('Brown');
  await desk.getByLabel('Question 2').fill('Which card is inside?');
  await desk.getByLabel('Answer').nth(1).fill('Library card');
  await desk.getByRole('button', { name: 'Log found item' }).click();
  await arrive(desk, /\/desk\/lost-found\/[A-Z0-9-]+$/);
  const foundRef = desk.url().split('/').pop()!;
  expect(foundRef).not.toBe(lostRef);

  // 3. The desk confirms the suggested match with the tourist's report.
  const matches = desk.getByRole('region', { name: 'Matches' });
  const match = matches.getByRole('listitem').filter({ hasText: lostRef });
  await expect(match).toBeVisible();
  await match.getByRole('button', { name: 'Confirm' }).click();
  await expect(match.getByRole('button', { name: 'Confirm' })).toHaveCount(0);
  await expectNoHorizontalOverflow(desk);

  // 4. The tourist claims the found wallet, answering the desk's questions.
  await visitor.goto(`/help/lost-found/${foundRef}`);
  await expect(visitor.getByText(foundTitle).first()).toBeVisible();
  await visitor.getByLabel('What colour is the wallet?').fill('brown');
  await visitor.getByLabel('Which card is inside?').fill('library card');
  const linkReport = visitor.getByLabel(/^Link your lost report/);
  if (await linkReport.isVisible()) await linkReport.selectOption(lostRef);
  await visitor.getByRole('button', { name: 'Send claim' }).click();
  await expect(visitor.getByText(/Claim sent/).first()).toBeVisible();

  // 5. The desk verifies the claim, checks photo ID in person and hands the wallet over.
  await desk.reload();
  const claims = desk.getByRole('region', { name: 'Claims' });
  const claim = claims.getByRole('listitem').first();
  await expect(claim).toContainText(lostRef);
  await claim.getByRole('button', { name: 'Verify' }).click();
  await expect(desk.getByText('Claim verified.')).toBeVisible();
  await expect(claim.getByRole('button', { name: 'Hand over' })).toBeVisible();
  await claim.getByRole('button', { name: 'Hand over' }).click();
  await desk.getByRole('checkbox', { name: "I checked the claimant's photo ID" }).check();
  await desk.getByRole('button', { name: 'Record handover' }).click();
  await expect(desk.getByText('Handed over. The item is marked returned.')).toBeVisible();
  await desk.reload();
  await expect(claims.getByRole('listitem').filter({ hasText: lostRef })).toContainText(
    'ID checked · handed over',
  );

  // The tourist's own lost report is marked returned; the wallet leaves the public board.
  await visitor.goto(`/help/lost-found/${lostRef}`);
  await expect(visitor.getByText('Returned', { exact: true }).first()).toBeVisible();
  const board = await openAs(null);
  await expectNotFound(board, `/help/lost-found/${foundRef}`);
});
