import { expect, test, type Page, type Response } from '@playwright/test';

/**
 * WP-30 performance budget checks (docs/design.md section 12).
 *
 * - Maps load only on pages and views that show a map: pages without one never download the
 *   MapLibre script, its stylesheet or its worker. The sunbed picker, which draws the shoreline
 *   map, is the positive control that proves the detector sees MapLibre when it does load.
 * - The WebGL scene pages (`/`, `/d/[d]`, `/plan`; WP-46) paint first and load MapLibre after,
 *   and never load it in `lite` mode (Save-Data).
 * - Core visitor pages load cleanly: DOM ready, a first contentful paint (recorded against the
 *   2 s budget, asserted under a smoke ceiling) and no console error or uncaught page error.
 *
 * Compressed JavaScript per page is recorded as a `js-gzip-kb` annotation rather than asserted:
 * the 200 KB budget is measured on a production build (`next start` compresses), while local runs
 * may use `next dev`.
 */

/** design.md section 12 budget, measured on a mid-range phone over 4G; recorded per page. */
const FCP_BUDGET_MS = 2_000;
/**
 * Hard ceiling for this suite. The test machine also runs the API, the web server and parallel
 * workers, so it is not the reference device; this catches a page that stalls before painting.
 */
const FCP_SMOKE_CEILING_MS = 5_000;
const LOOPBACK = /^(localhost|127\.0\.0\.1)$/;

/** Visitor pages that render no map. */
const NON_MAP_PAGES = [
  '/',
  '/destinations',
  '/d/coxs-bazar/stay',
  '/search',
  '/sign-in',
  '/help/emergency',
];

/** Pages with a WebGL scene (design.md §3.6): MapLibre loads lazily after first paint. */
const SCENE_PAGES = ['/d/bandarban', '/plan'];

/** The sunbed picker renders the MapLibre shoreline map. */
const MAP_PAGE = '/d/coxs-bazar/sunbeds';

interface PageLoad {
  maplibreScript: boolean;
  maplibreStyles: boolean;
  maplibreWorker: boolean;
  jsBytes: number;
  errors: string[];
}

/** MapLibre's own bundle: its global name appears throughout, unlike in app code. */
function isMaplibreScript(body: string): boolean {
  return (body.match(/maplibregl/g)?.length ?? 0) > 20;
}

/** A rule that only the MapLibre stylesheet defines (app CSS overrides other map classes). */
function isMaplibreStylesheet(body: string): boolean {
  return body.includes('.maplibregl-ctrl-scale');
}

function watch(page: Page): { load: PageLoad; settled: () => Promise<void> } {
  const load: PageLoad = {
    maplibreScript: false,
    maplibreStyles: false,
    maplibreWorker: false,
    jsBytes: 0,
    errors: [],
  };
  const pending: Promise<void>[] = [];

  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    // The suite resolves only loopback hosts (playwright.config.ts), so remote listing photos
    // fail to load by design; that is the test network, not a page error.
    const source = message.location().url;
    if (source && !LOOPBACK.test(new URL(source).hostname)) return;
    load.errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => load.errors.push(`pageerror: ${error.message}`));

  const inspect = async (response: Response) => {
    const url = response.url();
    if (url.includes('maplibre-gl-worker')) load.maplibreWorker = true;
    if (!url.includes('/_next/static/')) return;
    const type = response.request().resourceType();
    if (type !== 'script' && type !== 'stylesheet') return;
    try {
      const body = await response.text();
      if (type === 'script') {
        load.jsBytes += (await response.request().sizes()).responseBodySize;
        if (isMaplibreScript(body)) load.maplibreScript = true;
      } else if (isMaplibreStylesheet(body)) {
        load.maplibreStyles = true;
      }
    } catch {
      // A response from a page that has already navigated away has no body to inspect.
    }
  };
  page.on('response', (response) => {
    pending.push(inspect(response));
  });

  return {
    load,
    settled: async () => {
      // Lazy chunks (a dynamically imported map) are requested after hydration.
      await page.waitForLoadState('networkidle');
      await Promise.all(pending);
    },
  };
}

async function firstContentfulPaint(page: Page): Promise<number | null> {
  return page.evaluate(
    () =>
      new Promise<number | null>((resolve) => {
        const existing = performance.getEntriesByName('first-contentful-paint')[0];
        if (existing) return resolve(existing.startTime);
        new PerformanceObserver((list) => {
          const entry = list.getEntriesByName('first-contentful-paint')[0];
          if (entry) resolve(entry.startTime);
        }).observe({ type: 'paint', buffered: true });
        setTimeout(() => resolve(null), 5_000);
      }),
  );
}

test.describe('performance budget', () => {
  for (const path of NON_MAP_PAGES) {
    test(`${path} loads cleanly without MapLibre`, async ({ page }) => {
      const { load, settled } = watch(page);

      const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), `${path} status`).toBeLessThan(400);
      await settled();

      const fcp = await firstContentfulPaint(page);
      expect(fcp, 'first contentful paint is recorded').not.toBeNull();
      expect(fcp!, `first contentful paint under ${FCP_SMOKE_CEILING_MS} ms`).toBeLessThan(
        FCP_SMOKE_CEILING_MS,
      );

      expect(load.maplibreScript, 'MapLibre script on a page without a map').toBe(false);
      expect(load.maplibreStyles, 'MapLibre stylesheet on a page without a map').toBe(false);
      expect(load.maplibreWorker, 'MapLibre worker on a page without a map').toBe(false);
      expect(load.errors, 'console and page errors').toEqual([]);

      test.info().annotations.push({
        type: 'js-gzip-kb',
        description: `${path}: ${Math.round(load.jsBytes / 1024)}`,
      });
      test.info().annotations.push({
        type: 'fcp-ms',
        description: `${path}: ${Math.round(fcp!)} (budget ${FCP_BUDGET_MS})`,
      });
    });
  }

  test(`${MAP_PAGE} loads MapLibre only with its map`, async ({ page }) => {
    const { load, settled } = watch(page);

    await page.goto(MAP_PAGE, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.maplibregl-map').first()).toBeVisible({ timeout: 30_000 });
    await settled();

    expect(load.maplibreScript, 'MapLibre script on the map page').toBe(true);
    expect(load.maplibreStyles, 'MapLibre stylesheet on the map page').toBe(true);
  });
});

test.describe('WebGL scene budget (design.md §12)', () => {
  for (const path of SCENE_PAGES) {
    test(`${path} paints before its scene and loads MapLibre only lazily`, async ({ page }) => {
      const { load, settled } = watch(page);
      const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), `${path} status`).toBeLessThan(400);

      const fcp = await firstContentfulPaint(page);
      expect(fcp, 'first contentful paint is recorded').not.toBeNull();
      expect(fcp!).toBeLessThan(FCP_SMOKE_CEILING_MS);
      // The scene starts only after first paint.
      await page.locator('[data-scene-state]').first().scrollIntoViewIfNeeded();
      await expect(page.locator('.maplibregl-canvas').first()).toBeAttached({ timeout: 30_000 });
      await settled();

      expect(load.maplibreScript, 'MapLibre loads for the scene').toBe(true);
      expect(load.errors, 'console and page errors').toEqual([]);
      test.info().annotations.push({
        type: 'js-gzip-kb',
        description: `${path} (with lazy map chunk): ${Math.round(load.jsBytes / 1024)}`,
      });
      test.info().annotations.push({
        type: 'fcp-ms',
        description: `${path}: ${Math.round(fcp!)} (budget ${FCP_BUDGET_MS})`,
      });
    });

    test(`${path} never loads MapLibre in lite mode`, async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'connection', {
          configurable: true,
          get: () => ({ saveData: true, effectiveType: '4g' }),
        });
      });
      const { load, settled } = watch(page);
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveClass(/\blite\b/);
      await settled();

      expect(load.maplibreScript, 'MapLibre script in lite mode').toBe(false);
      expect(load.maplibreWorker, 'MapLibre worker in lite mode').toBe(false);
      await expect(page.locator('canvas')).toHaveCount(0);
      expect(load.errors, 'console and page errors').toEqual([]);
    });
  }
});
