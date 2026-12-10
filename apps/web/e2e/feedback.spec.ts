import { expect, test } from './support/fixtures';

/**
 * WP-42 done-when (docs/testing.md §4.1 Feedback): with Slow 3G throttling, pressing a
 * destination card shows the navigation progress line and the hub skeleton before the hub.
 */

const SLOW_3G = {
  offline: false,
  latency: 2000,
  downloadThroughput: (500 * 1024) / 8,
  uploadThroughput: (500 * 1024) / 8,
};

test('destination card shows the progress line and hub skeleton on a slow network', async ({
  openAs,
}) => {
  const page = await openAs(null);
  await page.goto('/');

  const card = page.locator('#destinations a[href="/d/coxs-bazar"]').first();
  await card.scrollIntoViewIfNeeded();
  await expect(card).toBeVisible();

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', SLOW_3G);

  await card.click();

  await expect(page.locator('[data-testid="progress-line"][data-state="loading"]')).toBeAttached();
  await expect(page.locator('[data-skeleton="hub"]')).toBeVisible();

  await cdp.send('Network.emulateNetworkConditions', {
    ...SLOW_3G,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await expect(page.getByRole('heading', { level: 1, name: /Cox/ })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.locator('[data-skeleton="hub"]')).toHaveCount(0);
});
