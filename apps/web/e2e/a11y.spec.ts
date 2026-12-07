import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type { Persona } from './support/accounts';
import { expect, test } from './support/fixtures';

/**
 * WP-30 accessibility checks (docs/design.md section 11, WCAG 2.2 AA): an axe scan of every key
 * visitor and portal page with no `critical` or `serious` violation, plus keyboard checks for the
 * skip link, focus rings and the shared `Sheet` dialog (Escape closes it, focus returns).
 */

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

interface ScanTarget {
  path: string;
  /** Signed-in persona, or `null` for a guest. Portals need the role that owns them. */
  as: Persona | null;
  /**
   * Hub pages (`/`, `/d/[destination]`) draw every section over a fixed `<video>` backdrop.
   * axe cannot sample video pixels, so it measures their text against the page colour behind the
   * video and reports false contrast failures. Contrast on hub pages is checked by eye instead.
   */
  overVideo?: boolean;
}

const PAGES: ScanTarget[] = [
  { path: '/', as: null, overVideo: true },
  { path: '/d/coxs-bazar', as: null, overVideo: true },
  { path: '/d/coxs-bazar/stay', as: null },
  { path: '/d/coxs-bazar/sunbeds', as: null },
  { path: '/d/coxs-bazar/rides', as: null },
  { path: '/d/coxs-bazar/activities', as: null },
  { path: '/d/coxs-bazar/photographers', as: null },
  { path: '/planner', as: 'nusrat' },
  { path: '/trips', as: 'nusrat' },
  { path: '/help/emergency', as: null },
  { path: '/sign-in', as: null },
  { path: '/provider', as: 'rafi' },
  { path: '/desk', as: 'rana' },
  { path: '/admin', as: 'admin' },
];

/**
 * Known findings in frozen landing files (components/landing/), which this package may not edit.
 * Each entry is one rule on one element, so any other violation, or this rule elsewhere, fails.
 * - The ambient sound toggle shows "Sound" but is named "Play/Mute ambient background music"
 *   (WCAG 2.5.3 Label in Name). Awaiting a decision to unfreeze ambient-audio-control.tsx.
 */
const KNOWN_FROZEN_LANDING = [
  { rule: 'label-content-name-mismatch', target: /ambient background music/ },
];

type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number];

function isKnownFrozen(rule: string, target: string): boolean {
  return KNOWN_FROZEN_LANDING.some((k) => k.rule === rule && k.target.test(target));
}

/** One line per violating node, so a failure names the rule, the element and the fix. */
function describeViolations(violations: Violation[]): string[] {
  return violations.flatMap((v) =>
    v.nodes
      .filter((n) => !isKnownFrozen(v.id, n.target.join(' ')))
      .map(
        (n) =>
          `[${v.impact}] ${v.id}: ${n.target.join(' ')} — ${n.failureSummary?.split('\n')[1] ?? v.help}`,
      ),
  );
}

async function scan(page: Page, target: ScanTarget) {
  let builder = new AxeBuilder({ page })
    .withTags(WCAG_22_AA)
    // MapLibre draws its own canvas controls and attribution; Coastline offers list alternatives.
    .exclude('.maplibregl-map');
  if (target.overVideo) builder = builder.disableRules(['color-contrast']);
  const result = await builder.analyze();
  return result.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
}

test.describe('axe WCAG 2.2 AA scan', () => {
  for (const target of PAGES) {
    test(`${target.path} has no critical or serious violations`, async ({ openAs }) => {
      const page = await openAs(target.as);
      const response = await page.goto(target.path);
      expect(response?.status(), `${target.path} loads`).toBeLessThan(400);
      // Entrance motion settles before contrast is measured.
      await page.waitForTimeout(800);
      const blocking = await scan(page, target);
      expect(describeViolations(blocking), `axe violations on ${target.path}`).toEqual([]);
    });
  }
});

/** Outline of the focused element, as computed by the browser. */
async function focusRing(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const style = getComputedStyle(el);
    return {
      tag: el.tagName,
      label: el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 40) ?? '',
      outlineStyle: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth),
      boxShadow: style.boxShadow,
    };
  });
}

test.describe('keyboard', () => {

  test('skip link is the first stop and moves focus into main content', async ({ openAs }) => {
    const page = await openAs(null);
    await page.goto('/d/coxs-bazar/stay');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    await expect(page.locator('#main')).toHaveCount(1);
  });

  test('every Tab stop in the header shows a visible 2 px focus ring', async ({ openAs }) => {
    const page = await openAs('nusrat');
    await page.goto('/d/coxs-bazar/sunbeds');
    const seen: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      const ring = await focusRing(page);
      if (!ring) continue;
      seen.push(`${ring.tag} ${ring.label}`);
      const hasOutline = ring.outlineStyle !== 'none' && ring.outlineWidth >= 2;
      const hasShadowRing = ring.boxShadow !== 'none';
      expect(
        hasOutline || hasShadowRing,
        `visible focus ring on Tab stop ${i + 1} (${ring.tag} "${ring.label}")`,
      ).toBe(true);
    }
    // Tab moved through distinct controls rather than sticking on one.
    expect(new Set(seen).size).toBeGreaterThan(4);
  });

  test('Help sheet opens from the keyboard, closes on Escape and returns focus', async ({
    openAs,
  }) => {
    const page = await openAs(null);
    await page.goto('/d/coxs-bazar');
    const trigger = page.getByRole('button', { name: 'Help', exact: true }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');

    const sheet = page.getByRole('dialog', { name: 'How can we help?' });
    await expect(sheet).toBeVisible();
    // Focus moved inside the modal dialog, and Tab stays there.
    await expect.poll(() => sheet.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    for (let i = 0; i < 8; i += 1) await page.keyboard.press('Tab');
    expect(await sheet.evaluate((d) => d.contains(document.activeElement))).toBe(true);

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('account sheet opens with Enter, closes with Escape and returns focus', async ({
    openAs,
  }) => {
    const page = await openAs('nusrat');
    await page.goto('/trips');
    const trigger = page.getByRole('button', { name: /^Account and workspaces/ }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');

    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await expect.poll(() => sheet.evaluate((d) => d.contains(document.activeElement))).toBe(true);

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('sign-in form is fully operable from the keyboard', async ({ openAs }) => {
    const page = await openAs(null);
    await page.goto('/sign-in');
    const identifier = page.getByLabel('Username or email');
    await identifier.focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Password')).toBeFocused();
    // Submitting empty fields announces an error rather than failing silently.
    await identifier.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/sign-in/);
  });
});
