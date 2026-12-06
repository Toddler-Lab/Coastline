import { expect, test } from '@playwright/test';

test.describe('Virtual Guide chatbot (/guide)', () => {
  test('loads /guide, sends a starter prompt, renders Coastline links, and stays responsive', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const res = await page.goto('/guide');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: /Virtual Guide/i }).first()).toBeVisible();

    // Click a starter prompt
    await page.getByRole('button', { name: /1-day Cox's Bazar plan/i }).click();

    // Assistant reply and Coastline destination link appear
    await expect(page.getByText(/Cox's Bazar/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('a[href="/d/coxs-bazar"]').first()).toBeVisible({ timeout: 15_000 });

    // Send a follow-up question
    const input = page.getByLabel('Ask Virtual Guide');
    await input.fill('How do I plan a route in Sylhet?');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.locator('a[href="/planner"]').first()).toBeVisible({ timeout: 15_000 });

    // Check 360px mobile viewport has no horizontal overflow
    await page.setViewportSize({ width: 360, height: 800 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasOverflow).toBe(false);
    expect(pageErrors).toEqual([]);
  });
});
