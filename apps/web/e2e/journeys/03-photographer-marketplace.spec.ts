import type { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import {
  arrive,
  confirmedRef,
  dhakaDayKey,
  expectNoHorizontalOverflow,
  payWithSandbox,
} from '../support/helpers';

/** The provider board card (a request or a job) labelled with this public reference. */
function boardCard(page: Page, ref: string) {
  return page
    .locator('span.font-mono', { hasText: ref })
    .locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " rounded-md ")][1]');
}

async function submitSealedBid(page: Page, ref: string, priceTk: string, note: string) {
  await page.goto('/provider/requests');
  const card = boardCard(page, ref);
  await card.getByRole('button', { name: 'Submit sealed bid' }).click();
  await card.getByLabel('Unit / package price (Tk)').fill(priceTk);
  await card.getByLabel('Included photos').fill('20');
  await card.getByLabel('Extra photo price (Tk)').fill('100');
  await card.getByLabel('Note to tourist').fill(note);
  await card.getByRole('button', { name: 'Submit sealed bid' }).click();
  await expect(card.getByText('Your sealed bid (Rev 1)')).toBeVisible();
}

/** docs/testing.md section 2, journey 3. */
test('photographer request -> two sealed bids -> counter -> accept -> deposit -> deliver -> select -> balance -> admin commission', async ({
  openAs,
  tourist,
  runId,
}, testInfo) => {
  test.slow();
  const mobile = testInfo.project.name === 'mobile-360';
  const visitor = await openAs(tourist);

  // 1. The tourist posts a shoot brief for Cox's Bazar.
  await visitor.goto('/d/coxs-bazar/photographers');
  await visitor.getByRole('button', { name: 'Post a shoot request' }).first().click();
  await visitor.getByLabel('Shoot date').fill(dhakaDayKey(mobile ? 5 : 4));
  await visitor.getByLabel('Expected photos').fill('20');
  await visitor.getByLabel('Total budget (Tk)').fill('3000');
  await visitor.getByLabel('Your idea').fill(`Sunset couple shoot ${runId}`);
  await visitor.getByRole('button', { name: 'Post request' }).click();
  const posted = visitor.getByRole('status').filter({ hasText: /Request \S+ posted/ });
  await expect(posted).toBeVisible();
  const requestRef = /Request (\S+) posted/.exec((await posted.textContent())!)![1]!;
  // The new request stays on screen even if the page's first load answers after the post.
  await expect(visitor.getByText(`Request · ${requestRef}`)).toBeVisible();

  // 2. Two Cox's Bazar photographers each send a sealed bid.
  const rafi = await openAs('rafi');
  await submitSealedBid(rafi, requestRef, '2500', `Golden hour at Laboni ${runId}`);
  const nila = await openAs('nila');
  await submitSealedBid(nila, requestRef, '2800', `Drone and beach portraits ${runId}`);

  // Sealed: a photographer's view of the request carries only their own bid.
  const sealed = await rafi.request.get('/api/v1/provider/requests');
  const rafiView = (
    (await sealed.json()) as {
      data: Array<{
        publicRef: string;
        bids?: unknown[];
        myBid: { unitPriceMinor: number } | null;
      }>;
    }
  ).data.find((r) => r.publicRef === requestRef)!;
  expect(rafiView.myBid?.unitPriceMinor).toBe(250_000);
  expect(rafiView.bids ?? []).toEqual([]);

  // 3. The tourist sees both offers and counters Nila's once.
  await visitor.getByRole('button', { name: 'Refresh offers' }).click();
  const rafiOffer = visitor.getByRole('article', { name: 'Offer from Rafi Hasan' });
  const nilaOffer = visitor.getByRole('article', { name: 'Offer from Nila Rahman' });
  await expect(rafiOffer).toBeVisible();
  await expect(nilaOffer).toBeVisible();
  await nilaOffer.getByRole('button', { name: 'Make one counter-offer' }).click();
  await visitor.getByLabel(/Your proposed price per package/).fill('2400');
  await visitor.getByRole('button', { name: 'Send counter-offer' }).click();
  await expect(
    nilaOffer.getByText(/Your counter: Tk 2,400 · awaiting the photographer/),
  ).toBeVisible();
  await expect(nilaOffer.getByRole('button', { name: 'Counter-offer used' })).toBeDisabled();

  // 4. Nila accepts the counter; her offer is revised to the countered price.
  await nila.reload();
  const nilaCard = boardCard(nila, requestRef);
  await expect(nilaCard.getByText(/Tourist counter-offer: Tk 2,400/)).toBeVisible();
  await nilaCard.getByRole('button', { name: 'Accept counter' }).click();
  await expect(nilaCard.getByText('Your sealed bid (Rev 2)')).toBeVisible();

  // 5. The tourist accepts Nila's revised offer and pays the deposit through SANDBOX.
  await visitor.getByRole('button', { name: 'Refresh offers' }).click();
  await expect(nilaOffer.getByText(/accepted by the photographer/)).toBeVisible();
  await expect(nilaOffer.getByText('Tk 2,400').first()).toBeVisible();
  await expectNoHorizontalOverflow(visitor);
  await nilaOffer.getByRole('button', { name: 'Accept & pay deposit' }).click();
  await payWithSandbox(visitor, /bKash/i);
  const jobRef = await confirmedRef(visitor);
  expect(jobRef).toMatch(/^PJOB-/);

  // Trips -> Requests lists the request with its two bids and leads back to its bids.
  await visitor.goto('/trips');
  await visitor.getByRole('link', { name: /^Requests/ }).click();
  await arrive(visitor, /\/trips\?tab=requests$/);
  const requestCard = visitor.locator(`a[href*="request=${requestRef}"]`);
  await expect(requestCard).toContainText('2 bids');
  await expect(requestCard).toContainText('Accepted');
  await requestCard.click();
  await arrive(
    visitor,
    new RegExp(`/d/coxs-bazar/photographers\\?tab=bids&request=${requestRef}$`),
  );

  // Accepting one bid closes the other.
  await expect(visitor.getByRole('tab', { name: 'Request bids' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(visitor.getByText('Accepted · other bids closed')).toBeVisible();
  await expect(rafiOffer.getByText('Closed', { exact: true })).toBeVisible();
  await expect(nilaOffer.getByText('Accepted', { exact: true })).toBeVisible();

  // 6. Nila delivers watermarked previews (the link is stored, never fetched).
  await nila.goto('/provider/requests');
  await nila.getByRole('button', { name: /^Jobs \(\d+\)$/ }).click();
  const job = boardCard(nila, jobRef);
  await expect(job.getByText('SCHEDULED', { exact: true })).toBeVisible();
  await job.getByRole('button', { name: 'Deliver previews' }).click();
  await job.getByLabel('Delivered photo count').fill('24');
  await job.getByRole('button', { name: 'Send watermarked previews' }).click();
  await expect(job.getByText('DELIVERED', { exact: true })).toBeVisible();

  // 7. On the trip detail, the tourist selects photos and pays the balance through SANDBOX.
  await visitor.goto(`/trips/${jobRef}`);
  await expect(visitor.getByRole('heading', { name: 'Your preview gallery' })).toBeVisible();
  await visitor.getByRole('button', { name: /Deselect photo 20$/ }).click();
  await visitor.getByRole('button', { name: /Select photo 21$/ }).click();
  await visitor.getByRole('button', { name: /Select photo 22$/ }).click();
  await expect(visitor.getByText('21 selected', { exact: false })).toBeVisible();
  await visitor.getByRole('button', { name: /unlock$/ }).click();
  const balance = await payWithSandbox(visitor, /Nagad/i);

  const settled = await visitor.request.get(`/api/v1/photo-jobs/${jobRef}`);
  const jobBody = (await settled.json()) as {
    data: { status: string; selectedCount: number; finalTotalMinor: number; depositMinor: number };
  };
  expect(jobBody.data.status).toBe('SETTLED');
  expect(jobBody.data.selectedCount).toBe(21);
  // Per package: Tk 2,400 for 20 photos plus one extra at Tk 100.
  expect(jobBody.data.finalTotalMinor).toBe(250_000);

  // 8. Admin sees the balance payment's commission credited, attributed to Nila.
  const admin = await openAs('admin');
  await admin.goto('/admin/payments');
  await admin.getByLabel('Filter by provider').selectOption({ label: 'Nila Rahman' });
  const entry = admin
    .getByRole('region', { name: 'Ledger' })
    .getByRole('article')
    .filter({ hasText: balance.gatewayRef });
  await expect(entry).toBeVisible();
  await expect(entry.getByText('SANDBOX')).toBeVisible();
  const commission = entry.getByRole('row').filter({ hasText: 'Commission earned' });
  await expect(commission).toContainText('Nila Rahman');
  await expect(commission).toContainText(/Tk [\d,]+/);
});
