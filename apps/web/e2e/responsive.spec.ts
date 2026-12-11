import type { Page } from '@playwright/test';
import type { Persona } from './support/accounts';
import { expect, test } from './support/fixtures';
import { expectNoHorizontalOverflow } from './support/helpers';

/**
 * WP-30 responsive checks (docs/design.md sections 11 and 13): key visitor and portal pages at
 * 320, 360, 390, 768 and 1280 px, in English and Bangla, never scroll sideways; on the 360 px layout the
 * primary controls (top bar, bottom bar, Help, account and form submits) are at least 44 x 44.
 */

const WIDTHS = [320, 360, 390, 768, 1280] as const;
const LANGS = ['en', 'bn'] as const;

interface Target {
  path: string;
  as: Persona | null;
}

const PAGES: Target[] = [
  { path: '/', as: null },
  { path: '/d/coxs-bazar', as: null },
  { path: '/d/coxs-bazar/stay', as: null },
  { path: '/d/coxs-bazar/sunbeds', as: null },
  { path: '/d/coxs-bazar/rides', as: null },
  { path: '/d/coxs-bazar/rides?tab=request', as: 'nusrat' },
  { path: '/d/coxs-bazar/activities', as: null },
  { path: '/d/coxs-bazar/photographers', as: null },
  { path: '/d/coxs-bazar/photographers?tab=bids', as: 'nusrat' },
  { path: '/trips?tab=requests', as: 'nusrat' },
  { path: '/planner', as: 'nusrat' },
  { path: '/trips', as: 'nusrat' },
  { path: '/help/emergency', as: null },
  { path: '/sign-in', as: null },
  { path: '/provider', as: 'rafi' },
  { path: '/desk', as: 'rana' },
  { path: '/admin', as: 'admin' },
];

async function setLanguage(page: Page, lang: (typeof LANGS)[number]) {
  const url = new URL(test.info().project.use.baseURL ?? 'http://127.0.0.1:3000');
  await page
    .context()
    .addCookies([{ name: 'coastline_lang', value: lang, domain: url.hostname, path: '/' }]);
}

/**
 * Visible interactive controls in headers, labelled navigation, forms and dialog triggers that
 * are smaller than 44 x 44 (docs/design.md section 11). The v2 landing freeze was lifted by
 * ADR-004, so hub pages and the shared top bar are held to the same rule.
 */
async function undersizedPrimaryTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selectors = [
      'header a[href]',
      'header button',
      'nav[aria-label] a[href]',
      'nav[aria-label] button',
      'form button[type="submit"]',
      'form input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])',
      '[aria-haspopup="dialog"]',
    ];
    const undersized: string[] = [];
    for (const el of new Set(document.querySelectorAll<HTMLElement>(selectors.join(',')))) {
      if (el.closest('footer, .maplibregl-map, [aria-hidden="true"], [inert]')) continue;
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (rect.width === 0 || rect.height === 0 || style.visibility === 'hidden') continue;
      if (rect.bottom < 0 || rect.top > window.innerHeight * 3) continue;
      // The skip link is off-screen until focused.
      if (el.getAttribute('href') === '#main') continue;
      if (rect.width >= 43.5 && rect.height >= 43.5) continue;
      const name =
        el.getAttribute('aria-label') ??
        el.textContent?.trim().replace(/\s+/g, ' ').slice(0, 30) ??
        el.tagName;
      const line = `${el.tagName.toLowerCase()} "${name}" ${Math.round(rect.width)}x${Math.round(rect.height)}`;
      undersized.push(line);
    }
    return undersized;
  });
}

test.describe('responsive layout', () => {
  for (const target of PAGES) {
    for (const lang of LANGS) {
      test(`${target.path} [${lang}] never scrolls sideways at 360/768/1280`, async ({
        openAs,
      }) => {
        const page = await openAs(target.as);
        await setLanguage(page, lang);
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 800 });
          const response = await page.goto(target.path);
          expect(response?.status(), `${target.path} loads at ${width}px`).toBeLessThan(400);
          await expect(page.locator('html')).toHaveAttribute('lang', lang);
          await page.waitForTimeout(400);
          await expectNoHorizontalOverflow(page);
          // Scroll to the end too: lazily revealed sections must not widen the page either.
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await page.waitForTimeout(300);
          await expectNoHorizontalOverflow(page);

          if (width === 360) {
            await page.evaluate(() => window.scrollTo(0, 0));
            const undersized = await undersizedPrimaryTargets(page);
            expect(
              undersized,
              `touch targets under 44 px at 360px on ${target.path} [${lang}]`,
            ).toEqual([]);
          }
        }
      });
    }
  }
});
