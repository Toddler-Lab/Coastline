import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BottomBar, VISITOR_AREAS } from './visitor-nav';
import { ShellActionBar, ShellProvider } from '@/components/shell/shell-context';
import { getLiveServices, getPreviewServices, serviceHref } from '@/lib/services';

vi.mock('next/navigation', () => ({ usePathname: () => '/d/coxs-bazar' }));
vi.mock('@/lib/messaging', () => ({ useUnreadCount: () => 2 }));

afterEach(cleanup);

describe('VISITOR_AREAS (design.md §5.1)', () => {
  it('is Explore · Plan · Trips · Inbox · Account, with no Saved', () => {
    expect(VISITOR_AREAS.map((item) => item.id)).toEqual([
      'explore',
      'plan',
      'trips',
      'inbox',
      'account',
    ]);
    expect(VISITOR_AREAS.some((item) => item.href.includes('saved'))).toBe(false);
  });

  it('matches Explore for home, places, listings, destinations and search', () => {
    const explore = VISITOR_AREAS[0]!;
    for (const path of [
      '/',
      '/d/coxs-bazar',
      '/d/coxs-bazar/s/laboni',
      '/l/abc',
      '/destinations',
      '/search',
    ]) {
      expect(explore.match(path), path).toBe(true);
    }
    expect(explore.match('/inbox')).toBe(false);
    expect(explore.match('/trips')).toBe(false);
  });

  it('matches Plan for the planner, /plan and shared routes', () => {
    const plan = VISITOR_AREAS[1]!;
    expect(plan.match('/plan')).toBe(true);
    expect(plan.match('/planner')).toBe(true);
    expect(plan.match('/routes/abc')).toBe(true);
    expect(plan.match('/trips')).toBe(false);
  });

  it('matches Account for /account and the legacy /profile', () => {
    const account = VISITOR_AREAS[4]!;
    expect(account.match('/account')).toBe(true);
    expect(account.match('/profile')).toBe(true);
  });
});

describe('BottomBar and the action-bar slot', () => {
  it('shows the five areas with the inbox badge', () => {
    render(
      <ShellProvider>
        <BottomBar />
      </ShellProvider>,
    );
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(nav.querySelectorAll('a').length).toBe(5);
    expect(screen.getByLabelText(/unread/i)).toBeTruthy();
  });

  it('hides only while a flow page fills the action-bar slot', () => {
    const { rerender } = render(
      <ShellProvider>
        <BottomBar />
        <ShellActionBar>
          <button type="button">Pay</button>
        </ShellActionBar>
      </ShellProvider>,
    );
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Pay' })).toBeTruthy();
    rerender(
      <ShellProvider>
        <BottomBar />
      </ShellProvider>,
    );
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
  });
});

describe('SERVICES catalogue', () => {
  it('exposes only live services for primary booking discovery', () => {
    expect(getLiveServices().map((s) => s.key)).toEqual([
      'stay',
      'food',
      'sunbeds',
      'activities',
      'rides',
      'boats',
      'tours',
      'tickets',
      'photographers',
    ]);
  });

  it('marks all active marketplace services as live', () => {
    expect(getPreviewServices()).toEqual([]);
    expect(getLiveServices().map((s) => s.key)).toContain('photographers');
    expect(getLiveServices().map((s) => s.key)).toContain('rides');
    expect(getLiveServices().map((s) => s.key)).toContain('activities');
  });

  it('builds destination-scoped, spot-scoped, and global service links', () => {
    expect(serviceHref('activities')).toBe('/activities');
    expect(serviceHref('activities', 'coxs-bazar')).toBe('/d/coxs-bazar/activities');
    expect(serviceHref('activities', 'coxs-bazar', 'laboni')).toBe(
      '/d/coxs-bazar/s/laboni/activities',
    );
  });
});
