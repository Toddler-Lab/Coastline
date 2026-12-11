import { describe, expect, it } from 'vitest';
import type { SessionUser } from '@coastline/api-contracts';
import { WORKSPACE_COMPACT, WORKSPACE_NAV, compactItems, visibleGroups } from './workspace-nav';

const user = (role: SessionUser['role'], providers?: SessionUser['providers']): SessionUser => ({
  id: '00000000-0000-4000-8000-000000000001',
  username: 'u',
  name: 'U',
  email: 'u@coastline.demo',
  role,
  providers,
});

const photographer = user('PROVIDER', [
  {
    providerId: '00000000-0000-4000-8000-0000000000aa',
    name: 'Rafi Photos',
    role: 'OWNER',
    status: 'APPROVED',
    serviceTypes: ['PHOTOGRAPHER'],
  } as NonNullable<SessionUser['providers']>[number],
]);

const headings = (groups: ReturnType<typeof visibleGroups>) =>
  groups.map((group) => group.label?.en ?? null);
const labels = (groups: ReturnType<typeof visibleGroups>) =>
  groups.flatMap((group) => group.items.map((item) => item.label.en));

describe('workspace navigation (design.md §5.4)', () => {
  it('groups the admin sidebar into Catalogue, Operations, Finance and System', () => {
    const groups = visibleGroups('admin', user('ADMIN'));
    expect(headings(groups)).toEqual([null, 'Catalogue', 'Operations', 'Finance', 'System']);
    expect(labels(groups)).toEqual([
      'Overview',
      'Destinations',
      'Providers',
      'Listings',
      'Reviews',
      'Bookings',
      'Alerts',
      'Lost & found',
      'Complaints',
      'Payments',
      'Payouts',
      'Users & roles',
      'Settings',
      'Audit log',
    ]);
  });

  it('groups the provider sidebar into Today, Sell, Customers, Money and Lost & found', () => {
    const groups = visibleGroups('provider', user('ADMIN'));
    expect(headings(groups)).toEqual([null, 'Sell', 'Customers', 'Money', null]);
    expect(labels(groups)).toEqual([
      'Today',
      'Listings',
      'Calendar',
      'Kitchen',
      'Photo studio',
      'Ride bids',
      'Bookings',
      'Inbox',
      'Reviews',
      'Earnings',
      'Lost & found',
    ]);
  });

  it('keeps the desk sidebar flat and in its v2 order', () => {
    const groups = visibleGroups('desk', user('DESK'));
    expect(headings(groups)).toEqual([null]);
    expect(labels(groups)).toEqual(['Scan', 'Arrivals', 'Alerts', 'Lost & found', 'Complaints']);
  });

  it('shows a provider only the Sell tools for their service types', () => {
    const sell = visibleGroups('provider', photographer).find((g) => g.id === 'sell');
    expect(sell?.items.map((item) => item.label.en)).toEqual(['Listings', 'Photo studio']);
  });

  it('shows every Sell tool to a provider with no approved types yet', () => {
    const sell = visibleGroups('provider', user('PROVIDER', [])).find((g) => g.id === 'sell');
    expect(sell?.items).toHaveLength(5);
  });

  it('reaches every portal route in design.md §6.3 from the sidebar', () => {
    const hrefs = (Object.keys(WORKSPACE_NAV) as (keyof typeof WORKSPACE_NAV)[]).flatMap((ws) =>
      WORKSPACE_NAV[ws].flatMap((group) => group.items.map((item) => item.href)),
    );
    const routes = [
      ...['', '/listings', '/orders', '/calendar', '/bookings', '/requests', '/rides', '/inbox'],
      ...['/earnings', '/lost-found', '/reviews'],
    ].map((path) => `/provider${path}`);
    routes.push(
      ...['', '/arrivals', '/lost-found', '/complaints', '/alerts'].map((p) => `/desk${p}`),
      ...[
        ...['', '/destinations', '/providers', '/listings', '/bookings', '/payments', '/payouts'],
        ...['/alerts', '/lost-found', '/complaints', '/reviews', '/users', '/settings', '/audit'],
      ].map((p) => `/admin${p}`),
    );
    expect([...hrefs].sort()).toEqual([...routes].sort());
  });

  it('puts the §5.4 items in each compact bottom bar', () => {
    const compact = (ws: keyof typeof WORKSPACE_COMPACT, u: SessionUser) =>
      compactItems(ws, u).map((item) => item.label.en);
    expect(compact('provider', photographer)).toEqual(['Today', 'Bookings', 'Listings', 'Inbox']);
    expect(compact('desk', user('DESK'))).toEqual(['Scan', 'Arrivals', 'Alerts', 'Lost & found']);
    expect(compact('admin', user('ADMIN'))).toEqual(['Overview', 'Approvals', 'Help desk']);
    expect(compactItems('admin', user('ADMIN')).map((item) => item.href)).toEqual([
      '/admin',
      '/admin/providers',
      '/admin/complaints',
    ]);
  });

  it('labels every item and heading in English and Bangla', () => {
    for (const groups of Object.values(WORKSPACE_NAV)) {
      for (const group of groups) {
        if (group.label) expect(group.label.bn).toMatch(/[ঀ-৿]/);
        for (const item of group.items) {
          expect(item.label.bn, item.href).toMatch(/[ঀ-৿]/);
          if (item.compactLabel) expect(item.compactLabel.bn).toMatch(/[ঀ-৿]/);
        }
      }
    }
  });
});
