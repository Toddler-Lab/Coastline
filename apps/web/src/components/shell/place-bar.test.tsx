import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/components/patterns/language';
import { PlaceBar, placeTabs } from './place-bar';

let pathname = '/d/coxs-bazar';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));
afterEach(cleanup);

const DEST = {
  slug: 'coxs-bazar',
  name: "Cox's Bazar",
  nameBn: 'কক্সবাজার',
  spots: [{ slug: 'laboni-beach', name: 'Laboni Beach', nameBn: 'লাবণী বিচ' }],
};

describe('placeTabs (design.md §5.2)', () => {
  it('destination: Overview · Spots · Book · Know · Help at destination scope', () => {
    const { back, tabs } = placeTabs(DEST, '/d/coxs-bazar', 'en');
    expect(back).toEqual({ href: '/', label: 'Bangladesh' });
    expect(tabs.map((t) => t.label)).toEqual(['Overview', 'Spots', 'Book', 'Know', 'Help']);
    expect(tabs.find((t) => t.id === 'book')?.href).toBe('/d/coxs-bazar/book');
    for (const t of tabs) expect(t.href.startsWith('/d/coxs-bazar')).toBe(true);
    expect(tabs.some((t) => t.href.includes('/s/'))).toBe(false);
  });

  it('spot: tabs stay at spot scope and the back link is the destination', () => {
    const { back, tabs } = placeTabs(DEST, '/d/coxs-bazar/s/laboni-beach/know', 'en');
    expect(back).toEqual({ href: '/d/coxs-bazar', label: "Cox's Bazar" });
    expect(tabs.map((t) => t.label)).toEqual(['Overview', 'Book', 'Nearby', 'Know', 'Help']);
    for (const t of tabs) expect(t.href.startsWith('/d/coxs-bazar/s/laboni-beach')).toBe(true);
  });

  it('marks the active tab, with service lists counting as Book', () => {
    expect(placeTabs(DEST, '/d/coxs-bazar/know', 'en').tabs.find((t) => t.active)?.id).toBe('know');
    expect(placeTabs(DEST, '/d/coxs-bazar/food', 'en').tabs.find((t) => t.active)?.id).toBe('book');
    expect(placeTabs(DEST, '/d/coxs-bazar', 'en').tabs.find((t) => t.active)?.id).toBe('overview');
    expect(
      placeTabs(DEST, '/d/coxs-bazar/s/laboni-beach/stay', 'en').tabs.find((t) => t.active)?.id,
    ).toBe('book');
  });

  it('uses Bangla labels', () => {
    const { back, tabs } = placeTabs(DEST, '/d/coxs-bazar/s/laboni-beach', 'bn');
    expect(back.label).toBe('কক্সবাজার');
    expect(tabs[0]!.label).toBe('পরিচিতি');
  });
});

describe('PlaceBar', () => {
  it('is a labelled navigation with a back link and current tab', () => {
    pathname = '/d/coxs-bazar/spots';
    render(
      <LanguageProvider initial="en">
        <PlaceBar destination={DEST} />
      </LanguageProvider>,
    );
    const nav = screen.getByRole('navigation', { name: "Cox's Bazar" });
    expect(
      within(nav)
        .getByRole('link', { name: /Bangladesh/ })
        .getAttribute('href'),
    ).toBe('/');
    expect(within(nav).getByRole('link', { name: 'Spots' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(nav.className).toContain('bg-surface-sunk');
    expect(nav.className).not.toContain('glass');
    expect(nav.className).not.toContain('sticky');
    expect(nav.parentElement?.className).not.toContain('sticky');
  });
});
