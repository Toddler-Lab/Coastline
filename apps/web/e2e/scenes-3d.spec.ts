import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * WP-46: the WebGL scenes (design.md §3.6, §7.17), the home video hero that replaced the home 3D
 * map on 2026-12-12 (§7.1), and the editorial destination spots showcase (§7.2).
 *
 * Each scene is also checked in `lite` mode (Save-Data), where no WebGL or map canvas may appear
 * and the card/list alternative carries the page.
 */

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SCENE = '.maplibregl-canvas';

/** Emulates Save-Data before the inline `lite` boot script runs. */
async function emulateLite(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'connection', {
      configurable: true,
      get: () => ({ saveData: true, effectiveType: '4g' }),
    });
  });
}

/** No critical or serious axe violation; pins and controls are scanned, the canvas is not. */
async function expectAccessible(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(WCAG_22_AA).exclude(SCENE).analyze();
  const blocking = result.violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious')
    .flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
  expect(blocking).toEqual([]);
}

test.describe('home video hero', () => {
  test('plays the cropped drone video instead of a 3D map', async ({ page }) => {
    await page.goto('/');
    const video = page.locator('#hero [data-cropped-video] video');
    await expect(video).toHaveAttribute('src', '/media/video/bd_cinematic.mp4');
    await expect(page.getByRole('button', { name: 'Pause video' })).toBeVisible();
    await expect(
      page.getByRole('list', { name: 'Destinations' }).getByRole('link'),
    ).not.toHaveCount(0);
    await page.waitForTimeout(1500);
    await expect(page.locator(SCENE)).toHaveCount(0);
    await expectAccessible(page);
  });

  test('keeps the Pause button clear of the hero content on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');
    const button = page.getByRole('button', { name: 'Pause video' });
    await expect(button).toBeVisible();
    const box = (await button.boundingBox())!;
    for (const target of [
      page.getByRole('heading', { level: 1 }),
      page.getByRole('search'),
      page.getByRole('list', { name: 'Destinations' }),
    ]) {
      const other = (await target.boundingBox())!;
      const overlaps =
        box.x < other.x + other.width &&
        other.x < box.x + box.width &&
        box.y < other.y + other.height &&
        other.y < box.y + box.height;
      expect(overlaps, `Pause button overlaps ${target}`).toBe(false);
    }
    // Nothing above the frame may swallow the tap (the link row once did, invisibly).
    await button.click();
    await expect(page.getByRole('button', { name: 'Play video' })).toBeVisible();
  });

  test('keeps the cropped poster and never fetches the clip in lite mode', async ({ page }) => {
    const clips = watchClipRequests(page);
    await emulateLite(page);
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/\blite\b/);
    await expect(page.locator('#hero [data-cropped-video] img')).toBeVisible();
    await expect(page.locator('#hero video')).toHaveCount(0);
    await expect(
      page.getByRole('list', { name: 'Destinations' }).getByRole('link'),
    ).not.toHaveCount(0);
    await page.waitForTimeout(1500);
    expect(clips).toEqual([]);
  });

  test('never fetches the clip under reduced motion', async ({ page }) => {
    const clips = watchClipRequests(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('#hero [data-cropped-video] img')).toBeVisible();
    await expect(page.locator('#hero video')).toHaveCount(0);
    await page.waitForTimeout(1500);
    expect(clips).toEqual([]);
  });
});

/** Records every request for a video file, from the HTML parse onward. */
function watchClipRequests(page: Page) {
  const clips: string[] = [];
  page.on('request', (request) => {
    if (/\.mp4(\?|$)/.test(request.url())) clips.push(request.url());
  });
  return clips;
}

test.describe('destination spots showcase', () => {
  test('shows photo cards by default with no WebGL canvas, and toggles to the map on demand', async ({
    page,
  }) => {
    await page.goto('/d/bandarban');
    const section = page.getByRole('region', { name: 'Spots in Bandarban' });
    const list = section.getByRole('list', { name: 'Spots' });
    await expect(list.getByRole('link')).not.toHaveCount(0);
    await expect(page.locator(SCENE)).toHaveCount(0);
    await expectAccessible(page);

    await section.getByRole('button', { name: 'Map' }).click();
    await expect(section.getByRole('region', { name: 'Bandarban' })).toBeVisible();

    await section.getByRole('button', { name: 'Cards' }).click();
    await expect(section.getByRole('list', { name: 'Spots' }).getByRole('link')).not.toHaveCount(0);
    await expect(page.locator(SCENE)).toHaveCount(0);
  });

  test('shows only photo cards and hides the Map toggle in lite mode', async ({ page }) => {
    await emulateLite(page);
    await page.goto('/d/bandarban');
    const section = page.getByRole('region', { name: 'Spots in Bandarban' });
    await expect(section.getByRole('list', { name: 'Spots' }).getByRole('link')).not.toHaveCount(0);
    await expect(section.getByRole('button', { name: 'Map' })).toHaveCount(0);
    await expect(page.locator(SCENE)).toHaveCount(0);
  });
});

test.describe('planner 3D map', () => {
  test('renders the planner map in offline fixture mode', async ({ page }) => {
    await page.goto('/plan');
    await expect(page.locator(SCENE)).toHaveCount(1, { timeout: 30_000 });
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.querySelector('[data-scene-state]')?.getAttribute('data-scene-state'),
        ),
      )
      .toBe('ready');
  });

  test('replaces the map with a note in lite mode', async ({ page }) => {
    await emulateLite(page);
    await page.goto('/plan');
    await expect(page.getByText(/3D map is off to save data/)).toBeVisible();
    await expect(page.locator(SCENE)).toHaveCount(0);
  });
});
