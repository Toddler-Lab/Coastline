import type { Page } from '@playwright/test';
import type { Persona } from './support/accounts';
import { expect, test } from './support/fixtures';
import { expectNoHorizontalOverflow } from './support/helpers';

/**
 * WP-49 done-when (docs/implementation-plan.md §8, design.md §5.4): each role portal on the v3
 * workspace shell. At 1366 px the sidebar is grouped; at 390 px the compact bar shows the §5.4
 * items plus More. Every page in the persona's navigation renders its heading, keeps the
 * "View site" link and never scrolls sideways at either width.
 */

interface Portal {
  workspace: 'provider' | 'desk' | 'admin';
  as: Persona;
  headings: string[];
  compact: string[];
}

const PORTALS: Portal[] = [
  {
    workspace: 'provider',
    as: 'rafi',
    headings: ['Sell', 'Customers', 'Money'],
    compact: ['Today', 'Bookings', 'Listings', 'Inbox'],
  },
  {
    workspace: 'desk',
    as: 'rana',
    headings: [],
    compact: ['Scan', 'Arrivals', 'Alerts', 'Lost & found'],
  },
  {
    workspace: 'admin',
    as: 'admin',
    headings: ['Catalogue', 'Operations', 'Finance', 'System'],
    compact: ['Overview', 'Approvals', 'Help desk'],
  },
];

const sidebar = (page: Page) => page.getByRole('navigation', { name: /sidebar$/ });
const bottomBar = (page: Page) => page.getByRole('navigation', { name: /bottom bar$/ });

async function expectPortalPage(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('main h1').first(), `heading on ${path}`).toBeVisible();
  await expect(page.getByRole('link', { name: 'View site' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
}

for (const portal of PORTALS) {
  test.describe(`${portal.workspace} portal`, () => {
    test('1366: grouped sidebar, and every page fits', async ({ openAs }) => {
      test.slow();
      const page = await openAs(portal.as);
      await page.setViewportSize({ width: 1366, height: 860 });
      await page.goto(`/${portal.workspace}`);

      const nav = sidebar(page);
      await expect(nav).toBeVisible();
      await expect(nav.getByRole('heading')).toHaveText(portal.headings);
      await expect(bottomBar(page)).toBeHidden();

      const hrefs = await nav
        .getByRole('link')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
      expect(hrefs.length).toBeGreaterThan(3);
      for (const href of hrefs) {
        await expectPortalPage(page, href);
        await expect(
          sidebar(page).locator(`a[href="${href}"]`),
          `${href} is current in the sidebar`,
        ).toHaveAttribute('aria-current', 'page');
      }
    });

    test('390: compact bar with More, and every page fits', async ({ openAs }) => {
      test.slow();
      const page = await openAs(portal.as);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/${portal.workspace}`);

      const bar = bottomBar(page);
      await expect(bar.getByRole('link')).toHaveText(
        portal.compact.map((label) => new RegExp(`^${label}`)),
      );
      await expect(sidebar(page)).toBeHidden();

      await bar.getByRole('button', { name: 'More' }).click();
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      const hrefs = await sheet
        .getByRole('link')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
      expect(hrefs.length).toBeGreaterThanOrEqual(portal.compact.length);
      await page.keyboard.press('Escape');

      for (const href of hrefs) await expectPortalPage(page, href);
    });
  });
}

test('a portal link shows the progress line and table skeleton on a slow network', async ({
  openAs,
}) => {
  const page = await openAs('admin');
  await page.setViewportSize({ width: 1366, height: 860 });
  await page.goto('/admin');

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 2000,
    downloadThroughput: (500 * 1024) / 8,
    uploadThroughput: (500 * 1024) / 8,
  });

  await sidebar(page).getByRole('link', { name: 'Payments' }).click();
  await expect(page.locator('[data-testid="progress-line"][data-state="loading"]')).toBeAttached();
  await expect(page.locator('[data-skeleton="table"]')).toBeVisible();

  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await expect(page).toHaveURL(/\/admin\/payments$/, { timeout: 60_000 });
  await expect(page.locator('main h1').first()).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('[data-skeleton="table"]')).toHaveCount(0);
});

test('View site returns to the visitor home', async ({ openAs }) => {
  const page = await openAs('rana');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/desk');
  await page.getByRole('link', { name: 'View site' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('navigation', { name: 'Main' }).last()).toBeVisible();
});
