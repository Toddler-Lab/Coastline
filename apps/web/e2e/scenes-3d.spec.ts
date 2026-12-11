import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * WP-46: the three WebGL scenes (design.md §3.6, §7.1, §7.2, §7.17).
 *
 * The suite resolves only loopback hosts (playwright.config.ts), so every scene here renders in
 * fixture mode with no network: terrain comes from the tiles bundled under `public/terrain`.
 * Each scene is also checked in `lite` mode (Save-Data), where no WebGL canvas may appear and the
 * list alternative carries the page.
 */

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SCENE = '.maplibregl-canvas';
/**
 * Headless Chromium renders WebGL in software, and terrain reads pixels back, so a scene's first
 * full draw takes from about 1 s to 20 s on the test machine (measured the same before and after
 * WP-47). Real GPUs draw in well under a second; this budget is for the test environment only.
 */
const SCENE_DRAWN = { timeout: 60_000 };

/** Emulates Save-Data before the inline `lite` boot script runs. */
async function emulateLite(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'connection', {
      configurable: true,
      get: () => ({ saveData: true, effectiveType: '4g' }),
    });
  });
}

/**
 * Records bundled terrain tiles served from loopback. Tiles outside the bundled areas (the far
 * horizon of a tilted camera) go to AWS and fail offline; the scene still renders, flat there.
 */
function watchBundledTerrain(page: Page) {
  const tiles: string[] = [];
  page.on('requestfinished', (request) => {
    const url = new URL(request.url());
    if (/^\/terrain\/\d+\/\d+\/\d+\.png$/.test(url.pathname)) tiles.push(url.pathname);
  });
  return tiles;
}

/** No critical or serious axe violation; pins and controls are scanned, the canvas is not. */
async function expectAccessible(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(WCAG_22_AA).exclude(SCENE).analyze();
  const blocking = result.violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
  expect(blocking).toEqual([]);
}

test.describe('home 3D map', () => {
  test('renders offline from bundled terrain, and a pin fills the search', async ({ page }) => {
    const tiles = watchBundledTerrain(page);
    await page.goto('/');

    const hero = page.locator('#hero [data-scene-state]');
    await expect(hero).toHaveAttribute('data-scene-state', 'shown', SCENE_DRAWN);
    await expect(page.locator(`#hero ${SCENE}`)).toHaveCount(1);

    const pin = page.locator('#hero .maplibregl-marker').getByRole('button', { name: /Sylhet/ });
    await pin.click();
    await expect(pin).toHaveAttribute('aria-pressed', 'true');
    const card = page.getByRole('group', { name: 'Sylhet' });
    await expect(card.getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/d/sylhet');
    await expect(page.getByLabel('Destination', { exact: true })).toHaveValue('sylhet');

    expect(tiles.length, 'bundled terrain tiles drawn').toBeGreaterThan(0);
    await expectAccessible(page);
  });

  test('keeps the photo poster and no WebGL in lite mode', async ({ page }) => {
    await emulateLite(page);
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/\blite\b/);
    await expect(page.locator('#hero img').first()).toBeVisible();
    await expect(
      page.getByRole('list', { name: 'Destinations' }).getByRole('link'),
    ).not.toHaveCount(0);
    await page.waitForTimeout(1500);
    await expect(page.locator(SCENE)).toHaveCount(0);
  });
});

test.describe('destination spots in 3D', () => {
  test('loads near the viewport, pins open a spot, and the list toggle works', async ({ page }) => {
    await page.goto('/d/bandarban');
    const section = page.getByRole('region', { name: 'Spots in 3D' });
    await section.scrollIntoViewIfNeeded();
    await expect(section.locator('[data-scene-state]')).toHaveAttribute(
      'data-scene-state',
      'shown',
      SCENE_DRAWN,
    );

    await section.getByRole('button', { name: 'Nilgiri' }).click();
    await expect(
      section.getByRole('group', { name: 'Nilgiri' }).getByRole('link', { name: 'Spot guide' }),
    ).toHaveAttribute('href', '/d/bandarban/s/nilgiri');
    await expectAccessible(page);

    await section.getByRole('button', { name: 'List' }).click();
    const list = section.getByRole('list', { name: 'Spots' });
    await expect(list.getByRole('link')).not.toHaveCount(0);
    await list.getByRole('link').first().focus();
    await expect(list.getByRole('link').first()).toBeFocused();
  });

  test('shows only the spot list in lite mode', async ({ page }) => {
    await emulateLite(page);
    await page.goto('/d/bandarban');
    const section = page.getByRole('region', { name: 'Spots' });
    await expect(section.getByRole('list', { name: 'Spots' }).getByRole('link')).not.toHaveCount(0);
    await expect(section.getByRole('button', { name: '3D' })).toHaveCount(0);
    await expect(page.locator(SCENE)).toHaveCount(0);
  });
});

test.describe('planner 3D map', () => {
  test('tilts the map over offline terrain', async ({ page }) => {
    const tiles = watchBundledTerrain(page);
    await page.goto('/plan');
    await expect(page.locator(SCENE)).toHaveCount(1, { timeout: 30_000 });
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.querySelector('[data-scene-state]')?.getAttribute('data-scene-state'),
        ),
      )
      .toBe('ready');
    await expect.poll(() => tiles.length, { timeout: 15_000 }).toBeGreaterThan(0);
  });

  test('replaces the map with a note in lite mode', async ({ page }) => {
    await emulateLite(page);
    await page.goto('/plan');
    await expect(page.getByText(/3D map is off to save data/)).toBeVisible();
    await expect(page.locator(SCENE)).toHaveCount(0);
  });
});
