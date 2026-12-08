import fs from 'node:fs';
import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { authFile, type Persona } from './accounts';

export { expect };

/**
 * True once React has hydrated every form control and button in the page's main content.
 * Typing into server-rendered inputs before then is lost when hydration resets them.
 */
function interactiveContentHydrated(): boolean {
  const hydrated = (el: Element) => Object.keys(el).some((key) => key.startsWith('__reactFiber'));
  // MapLibre builds its own zoom and attribution buttons; React never owns those.
  const controls = [
    ...document.querySelectorAll(
      'main button, main input, main select, main textarea, form button, form input',
    ),
  ].filter((el) => !el.closest('.maplibregl-map'));
  return controls.length > 0 ? controls.every(hydrated) : hydrated(document.body);
}

/** Waits after a click loaded a new document (a full navigation) until it can be used. */
export async function hydrated(page: Page): Promise<void> {
  await page.waitForFunction(interactiveContentHydrated, undefined, { timeout: 30_000 });
}

/** `goto` and `reload` resolve only when the page can be used, not merely when HTML arrived. */
function waitForHydrationOnNavigation(page: Page): void {
  const goto = page.goto.bind(page);
  const reload = page.reload.bind(page);
  const settle = async <T>(response: T): Promise<T> => {
    // Error pages (404) are hydrated too, and offline reloads render the cached ticket shell.
    await page.waitForFunction(interactiveContentHydrated, undefined, { timeout: 30_000 });
    return response;
  };
  page.goto = async (url, options) => settle(await goto(url, options));
  page.reload = async (options) => settle(await reload(options));
}

export interface JourneyFixtures {
  /**
   * The tourist acting in this project. The 360 px and 1280 px projects run at the same time,
   * so each owns a tourist and neither sees the other's latest request, report or claim.
   */
  tourist: Persona;
  /** Short suffix that keeps names, titles and slugs created by one run unique. */
  runId: string;
  /**
   * A new page in its own browser context, signed in as `persona` (or a guest for `null`),
   * at this project's viewport. Every page fails the test on an uncaught page error.
   */
  openAs: (persona: Persona | null) => Promise<Page>;
}

export const test = base.extend<JourneyFixtures>({
  tourist: async ({}, use, testInfo) => {
    await use(testInfo.project.name === 'mobile-360' ? 'tanvir' : 'nusrat');
  },

  runId: async ({}, use, testInfo) => {
    const viewport = testInfo.project.name === 'mobile-360' ? 'm' : 'd';
    await use(`${Date.now().toString(36)}${viewport}${testInfo.retry}`);
  },

  openAs: async ({ browser }, use, testInfo) => {
    const options = testInfo.project.use;
    const opened: Array<{ persona: string; context: BrowserContext; page: Page }> = [];
    const pageErrors: string[] = [];

    await use(async (persona) => {
      const context = await browser.newContext({
        baseURL: options.baseURL,
        viewport: options.viewport,
        isMobile: options.isMobile,
        hasTouch: options.hasTouch,
        deviceScaleFactor: options.deviceScaleFactor,
        userAgent: options.userAgent,
        locale: 'en-GB',
        timezoneId: 'Asia/Dhaka',
        storageState: persona ? authFile(persona) : undefined,
      });
      const page = await context.newPage();
      waitForHydrationOnNavigation(page);
      const name = persona ?? 'guest';
      page.on('pageerror', (error) => pageErrors.push(`[${name}] ${page.url()}: ${error.message}`));
      opened.push({ persona: name, context, page });
      return page;
    });

    if (testInfo.status !== testInfo.expectedStatus) {
      // Every actor's page, not only the one the failing step used.
      for (const [index, { persona, page }] of opened.entries()) {
        if (page.isClosed()) continue;
        const name = `${index + 1}-${persona}`;
        const shot = testInfo.outputPath(`${name}.png`);
        if (await page.screenshot({ path: shot, fullPage: true }).catch(() => null)) {
          await testInfo.attach(`${name}.png`, { path: shot, contentType: 'image/png' });
        }
        const aria = await page
          .locator('body')
          .ariaSnapshot({ timeout: 5_000 })
          .catch(() => null);
        if (aria) {
          const file = testInfo.outputPath(`${name}.aria.yml`);
          fs.writeFileSync(file, `# ${page.url()}\n${aria}\n`);
          await testInfo.attach(`${name}.aria.yml`, { path: file, contentType: 'text/yaml' });
        }
      }
    }
    for (const { context } of opened) await context.close();
    expect(pageErrors, 'uncaught errors in the browser').toEqual([]);
  },
});
