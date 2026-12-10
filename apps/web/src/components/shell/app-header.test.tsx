import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/components/patterns/language';
import { AppHeader } from './app-header';

let pathname = '/';
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/messaging', () => ({ useUnreadCount: () => 3 }));

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(cleanup);

function renderAt(path: string) {
  pathname = path;
  return render(
    <LanguageProvider initial="en">
      <AppHeader />
    </LanguageProvider>,
  );
}

describe('AppHeader (design.md §5.1)', () => {
  it('has the logo, four areas, search, help, language and account', () => {
    renderAt('/trips');
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: 'Coastline home' })).toBeTruthy();
    const areas = within(header).getByRole('navigation', { name: 'Main' });
    expect(
      within(areas)
        .getAllByRole('link')
        .map((a) => a.textContent?.replace(/\d+/g, '').trim()),
    ).toEqual(['Explore', 'Plan', 'Trips', 'Inbox']);
    expect(within(header).getByRole('button', { name: 'Search' })).toBeTruthy();
    expect(within(header).getByRole('button', { name: 'Help' })).toBeTruthy();
    expect(within(header).getByRole('group', { name: 'Language' })).toBeTruthy();
    expect(within(header).getByTestId('progress-line')).toBeTruthy();
  });

  it('marks the active area and shows the inbox unread badge', () => {
    renderAt('/trips/ABC');
    const areas = screen.getByRole('navigation', { name: 'Main' });
    expect(within(areas).getByRole('link', { name: /Trips/ }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(within(areas).getByLabelText('3 unread')).toBeTruthy();
  });

  it('renders the same contents on home, hubs and flow pages (no per-page branches)', () => {
    const names = (path: string) => {
      const { unmount } = renderAt(path);
      const header = screen.getByRole('banner');
      const list = [...header.querySelectorAll('a, button')].map(
        (el) => el.getAttribute('aria-label') ?? el.textContent?.trim(),
      );
      unmount();
      return list;
    };
    const home = names('/');
    expect(names('/d/coxs-bazar')).toEqual(home);
    expect(names('/l/abc/book')).toEqual(home);
  });

  it('has no Guide button and no duplicate Planner or Search pills', () => {
    renderAt('/d/coxs-bazar');
    const header = screen.getByRole('banner');
    expect(within(header).queryByRole('button', { name: /guide/i })).toBeNull();
    expect(within(header).queryAllByRole('link', { name: /Planner|Search/ })).toEqual([]);
  });

  it('opens the search sheet', () => {
    renderAt('/');
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(screen.getByRole('searchbox')).toBeTruthy();
  });
});
