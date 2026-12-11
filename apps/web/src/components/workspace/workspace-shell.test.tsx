import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@coastline/api-contracts';
import { SessionProvider } from '@/components/patterns/session';
import { LanguageProvider } from '@/components/patterns/language';
import type { Language } from '@/lib/i18n';
import { WorkspaceShell } from './workspace-shell';
import type { StaffWorkspace } from './workspace-nav';

const nav = vi.hoisted(() => ({ pathname: '/admin/payments' }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@/lib/messaging', () => ({ useUnreadCount: () => 3 }));

afterEach(cleanup);

const admin: SessionUser = {
  id: '00000000-0000-4000-8000-000000000001',
  username: 'admin',
  name: 'Admin',
  email: 'admin@coastline.demo',
  role: 'ADMIN',
};

function renderShell(workspace: StaffWorkspace, pathname: string, lang: Language = 'en') {
  nav.pathname = pathname;
  return render(
    <LanguageProvider initial={lang}>
      <SessionProvider value={{ user: admin, userId: admin.id, accounts: [] }}>
        <WorkspaceShell workspace={workspace}>
          <p>Page body</p>
        </WorkspaceShell>
      </SessionProvider>
    </LanguageProvider>,
  );
}

const sidebar = () => screen.getByRole('navigation', { name: /sidebar|সাইডবার/i });
const bottomBar = () => screen.getByRole('navigation', { name: /bottom bar|বটম বার/i });

describe('WorkspaceShell (design.md §5.4)', () => {
  it('groups the admin sidebar under headed sections', () => {
    renderShell('admin', '/admin/payments');
    const headings = within(sidebar())
      .getAllByRole('heading')
      .map((h) => h.textContent);
    expect(headings).toEqual(['Catalogue', 'Operations', 'Finance', 'System']);
    const finance = within(sidebar()).getByRole('group', { name: 'Finance' });
    expect(
      within(finance)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Payments', 'Payouts']);
  });

  it('marks the current page and only the current page', () => {
    renderShell('admin', '/admin/payments');
    const current = within(sidebar()).getAllByRole('link', { current: 'page' });
    expect(current.map((a) => a.textContent)).toEqual(['Payments']);
  });

  it('keeps Overview current only on its own path', () => {
    renderShell('admin', '/admin');
    expect(
      within(sidebar()).getByRole('link', { name: 'Overview' }).getAttribute('aria-current'),
    ).toBe('page');
  });

  it('has a persistent View site link to the visitor home', () => {
    renderShell('desk', '/desk');
    const links = screen.getAllByRole('link', { name: /view site/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link.getAttribute('href')).toBe('/');
  });

  it('shows the §5.4 compact bar items followed by More', () => {
    renderShell('admin', '/admin/complaints');
    const bar = bottomBar();
    expect(
      within(bar)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Overview', 'Approvals', 'Help desk']);
    expect(within(bar).getByRole('link', { name: 'Help desk' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(within(bar).getByRole('button', { name: 'More' })).toBeTruthy();
  });

  it('puts the provider Inbox in the compact bar with its unread badge', () => {
    renderShell('provider', '/provider');
    expect(
      within(bottomBar())
        .getAllByRole('link')
        .map((a) => a.getAttribute('href')),
    ).toEqual(['/provider', '/provider/bookings', '/provider/listings', '/provider/inbox']);
    expect(within(bottomBar()).getByLabelText('3 unread')).toBeTruthy();
  });

  it('renders the navigation in Bangla', () => {
    renderShell('admin', '/admin', 'bn');
    expect(within(sidebar()).getByRole('heading', { name: 'অর্থ' })).toBeTruthy();
    expect(within(sidebar()).getByRole('link', { name: 'পেমেন্ট' })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'সাইট দেখুন' }).length).toBeGreaterThan(0);
  });

  it('marks the root for calmer portal motion and draws the progress line', () => {
    const { container } = renderShell('provider', '/provider');
    const root = container.querySelector('[data-workspace="provider"]');
    expect(root?.classList.contains('portal')).toBe(true);
    expect(screen.getAllByTestId('progress-line').length).toBeGreaterThan(0);
  });
});
