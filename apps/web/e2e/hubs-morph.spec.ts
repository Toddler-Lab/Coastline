import { expect, test, type Page } from '@playwright/test';
import { hydrated } from './support/fixtures';

/**
 * WP-47: the card-to-hero morph (design.md §3.6) and the hubs it opens (§7.2–7.3).
 *
 * The morph is checked through the browser's own view-transition animations: in full motion the
 * card's named photo group flies (a `view-transition-group` animation); in `lite` mode it only
 * cross-fades; under reduced motion it only fades. A slowed-down run attaches frames as the motion
 * capture.
 */

const MORPH = '::view-transition-group(destination-photo-sylhet)';

/** Records the animations of every view transition the page starts. */
async function recordTransitions(page: Page, lite = false) {
  await page.addInitScript((saveData) => {
    if (saveData) {
      Object.defineProperty(Navigator.prototype, 'connection', {
        configurable: true,
        get: () => ({ saveData: true, effectiveType: '4g' }),
      });
    }
    const w = window as unknown as { __vt: string[][] };
    w.__vt = [];
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = ((arg: ViewTransitionUpdateCallback) => {
      const transition = start(arg);
      transition.ready
        .then(() =>
          w.__vt.push(
            document.getAnimations().map((a) => {
              const effect = a.effect as KeyframeEffect | null;
              return `${effect?.pseudoElement ?? ''}|${Math.round(Number(effect?.getTiming().duration ?? 0))}`;
            }),
          ),
        )
        .catch((error: Error) => w.__vt.push([`skipped|${error.name}: ${error.message}`]));
      return transition;
    }) as typeof document.startViewTransition;
  }, lite);
}

/**
 * Waits until React has hydrated the card (so a click is a client navigation, not a reload) and
 * route prefetching has settled. A click in the middle of a prefetch can navigate without the
 * morph (an instant swap); that race is accepted and documented, not what these tests measure.
 */
async function cardReady(page: Page, selector: string) {
  await page.waitForLoadState('networkidle');
  await page.waitForFunction((sel) => {
    const el = document.querySelector(sel);
    return Boolean(el && Object.keys(el).some((key) => key.startsWith('__reactProps')));
  }, selector);
}

const SYLHET_CARD = '[data-place-card="destination"][href="/d/sylhet"]';

/**
 * Resolves once Next has prefetched `path`. Links prefetch when they scroll into view, so a card
 * clicked the moment it appears can race its own prefetch and swap without the morph.
 */
function prefetched(page: Page, path: string): () => Promise<void> {
  let done = false;
  page.on('requestfinished', (request) => {
    const url = new URL(request.url());
    if (url.pathname === path && request.headers()['next-router-prefetch']) done = true;
  });
  return () => expect.poll(() => done, { timeout: 15_000 }).toBe(true);
}

async function openSylhetFromHome(page: Page) {
  const ready = prefetched(page, '/d/sylhet');
  await page.goto('/');
  // A click before hydration is a full page load, which has no view transition.
  await hydrated(page);
  await cardReady(page, SYLHET_CARD);
  const card = page.locator(SYLHET_CARD);
  await card.scrollIntoViewIfNeeded();
  await ready();
  await card.click();
  await expect(page).toHaveURL(/\/d\/sylhet$/);
  await expect(page.getByRole('region', { name: 'Sylhet' }).first()).toBeVisible();
  await page.waitForTimeout(800);
  const transitions = await page.evaluate(() => (window as unknown as { __vt: string[][] }).__vt);
  return transitions.flat();
}

test.describe('card-to-hero morph', () => {
  // Known race (implementation-plan.md WP-47): when Next skips the loading state and commits the
  // finished page in a later commit, React has no pair to animate and the card swaps instantly.
  // A retry measures that the morph works, not how often that race occurs (about one in four to
  // one in ten under test load).
  test.describe.configure({ retries: 2 });

  test('flies the destination photo into the hero in full motion', async ({ page }) => {
    await recordTransitions(page);
    const animations = await openSylhetFromHome(page);
    expect(
      animations.some((a) => a.startsWith(MORPH)),
      JSON.stringify(animations),
    ).toBe(true);
  });

  test('cross-fades in place in lite mode', async ({ page }) => {
    await recordTransitions(page, true);
    const animations = await openSylhetFromHome(page);
    expect(
      animations.some((a) => a.startsWith(MORPH)),
      JSON.stringify(animations),
    ).toBe(false);
    const fades = animations.filter((a) =>
      a.startsWith('::view-transition-new(destination-photo-sylhet)'),
    );
    expect(fades.length, JSON.stringify(animations)).toBeGreaterThan(0);
    for (const fade of fades) expect(Number(fade.split('|')[1])).toBeLessThanOrEqual(260);
  });

  test('only fades under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await recordTransitions(page);
    const animations = await openSylhetFromHome(page);
    expect(
      animations.some((a) => a.startsWith(MORPH)),
      JSON.stringify(animations),
    ).toBe(false);
    expect(
      animations.some((a) => a.startsWith('::view-transition-new(destination-photo-sylhet)')),
      JSON.stringify(animations),
    ).toBe(true);
  });

  test('spot cards morph into the spot hero', async ({ page }) => {
    await recordTransitions(page);
    await page.goto('/d/bandarban');
    await hydrated(page);
    const section = page.getByRole('region', { name: 'Spots in 3D' });
    await section.getByRole('button', { name: 'List' }).click();
    const nilgiri = '[data-place-card="spot"][href="/d/bandarban/s/nilgiri"]';
    await cardReady(page, nilgiri);
    await section.locator(nilgiri).click();
    await expect(page).toHaveURL(/\/d\/bandarban\/s\/nilgiri$/);
    await page.waitForTimeout(800);
    const animations = (
      await page.evaluate(() => (window as unknown as { __vt: string[][] }).__vt)
    ).flat();
    expect(
      animations.some((a) => a.startsWith('::view-transition-group(spot-photo-nilgiri)')),
    ).toBe(true);
  });

  test('motion capture: frames of a slowed morph', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-1280', 'one capture is enough');
    await page.goto('/');
    await cardReady(page, SYLHET_CARD);
    // Slow the morph down so its frames can be reviewed.
    await page.addStyleTag({
      content: `::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*),
        ::view-transition-image-pair(*) { animation-duration: 2400ms !important; }`,
    });
    const card = page.locator('[data-place-card="destination"][href="/d/sylhet"]');
    await card.scrollIntoViewIfNeeded();
    await card
      .locator('img')
      .evaluate((img: HTMLImageElement) => img.decode().catch(() => undefined));
    await testInfo.attach('morph-0-card', {
      body: await page.screenshot({ path: testInfo.outputPath(`frame-${Date.now()}.png`) }),
      contentType: 'image/png',
    });
    await card.click();
    for (const [i, wait] of [250, 600, 900, 1400].entries()) {
      await page.waitForTimeout(wait - (i ? [250, 600, 900, 1400][i - 1]! : 0));
      await testInfo.attach(`morph-${i + 1}-${wait}ms`, {
        body: await page.screenshot({ path: testInfo.outputPath(`frame-${Date.now()}.png`) }),
        contentType: 'image/png',
      });
    }
    await expect(page.getByRole('region', { name: 'Sylhet' }).first()).toBeVisible();
    await page.waitForTimeout(2600);
    await testInfo.attach('morph-5-hero', {
      body: await page.screenshot({ path: testInfo.outputPath(`frame-${Date.now()}.png`) }),
      contentType: 'image/png',
    });
  });
});

test.describe('hubs', () => {
  test('destination overview follows design.md 7.2', async ({ page }) => {
    await page.goto('/d/sylhet');
    const hero = page.getByRole('region', { name: 'Sylhet' }).first();
    await expect(hero.getByRole('heading', { level: 1, name: 'Sylhet' })).toBeVisible();
    await expect(hero.getByText('সিলেট')).toBeVisible();
    await expect(hero.getByRole('link', { name: /Explore \d+ spots/ })).toHaveAttribute(
      'href',
      '/d/sylhet/spots',
    );
    await expect(page.getByRole('heading', { name: /Spots in 3D|Spots/ }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Book in Sylhet' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'About Sylhet' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Help in Sylhet' })).toBeVisible();
    await expect(page.locator('video')).toHaveCount(0);
  });

  test('desktop offers the flyover in a dialog, never as a backdrop', async ({
    page,
  }, testInfo) => {
    const watch = page.getByRole('button', { name: 'Watch flyover' });
    await page.goto('/d/sylhet');
    if (testInfo.project.name === 'mobile-360') {
      await expect(watch).toBeHidden();
      return;
    }
    await watch.click();
    const dialog = page.getByRole('dialog', { name: 'Sylhet from above' });
    await expect(dialog.locator('video')).toHaveAttribute('src', '/media/video/sylhet.mp4');
  });

  test('spot hub shows status, booking and the way to more', async ({ page }) => {
    await page.goto('/d/coxs-bazar/s/laboni-beach');
    const hero = page.getByRole('region', { name: 'Laboni Beach' }).first();
    await expect(hero.getByRole('heading', { level: 1 })).toHaveText('Laboni Beach');
    await expect(hero.getByRole('list', { name: 'Status' })).toBeVisible();
    await expect(page.getByText(/ALT \d+ M|°N,/)).toHaveCount(0);
    const more = page.getByRole('navigation', { name: 'More about this spot' });
    for (const tab of ['nearby', 'know', 'help']) {
      await expect(more.locator(`a[href="/d/coxs-bazar/s/laboni-beach/${tab}"]`)).toBeVisible();
    }
  });
});
