'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ListingType } from '@coastline/api-contracts';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  Car,
  ChefHat,
  ChevronDown,
  ClipboardList,
  Ellipsis,
  Flag,
  Inbox,
  LayoutDashboard,
  ListChecks,
  MapPinned,
  PackageSearch,
  Receipt,
  ScanLine,
  ScrollText,
  Settings,
  Star,
  Store,
  Users,
  Wallet,
  type LucideIcon,
} from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { useUnreadCount } from '@/lib/messaging';
import { Sheet } from '@/components/ui/sheet';
import { Logo } from '@/components/patterns/logo';
import { AccountMenuButton } from '@/components/patterns/workspace-switcher';
import { WORKSPACE_LABEL, useSession, type Workspace } from '@/components/patterns/session';
import { SLOT_SERVICE_TYPES, providerVerticalSummary } from './provider-service-gate';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown in the compact bottom bar (max four). */
  primary?: boolean;
  /** Not built yet; links to a page that says so. */
  soon?: boolean;
  /** For provider sidebar adaptation: only show when provider holds one of these types (always shown for ADMIN). */
  serviceTypes?: ListingType[];
}

type StaffWorkspace = Exclude<Workspace, 'visitor'>;

/** Navigation per workspace (design.md 5.3). */
export const WORKSPACE_NAV: Record<StaffWorkspace, NavItem[]> = {
  provider: [
    { href: '/provider', label: 'Today', icon: LayoutDashboard, primary: true },
    { href: '/provider/bookings', label: 'Bookings', icon: ClipboardList, primary: true },
    { href: '/provider/listings', label: 'Listings', icon: Store, primary: true },
    {
      href: '/provider/calendar',
      label: 'Calendar',
      icon: CalendarDays,
      primary: true,
      serviceTypes: SLOT_SERVICE_TYPES,
    },
    {
      href: '/provider/orders',
      label: 'Kitchen',
      icon: ChefHat,
      serviceTypes: ['DINING'],
    },
    {
      href: '/provider/requests',
      label: 'Photo Studio',
      icon: Camera,
      serviceTypes: ['PHOTOGRAPHER'],
    },
    {
      href: '/provider/rides',
      label: 'Ride Bids',
      icon: Car,
      serviceTypes: ['RIDE'],
    },
    { href: '/provider/lost-found', label: 'Lost & found', icon: PackageSearch },
    { href: '/provider/inbox', label: 'Inbox', icon: Inbox },
    { href: '/provider/earnings', label: 'Earnings', icon: Wallet, soon: true },
    { href: '/provider/reviews', label: 'Reviews', icon: Star },
  ],
  desk: [
    { href: '/desk', label: 'Scan', icon: ScanLine, primary: true },
    { href: '/desk/arrivals', label: 'Arrivals', icon: ListChecks, primary: true },
    { href: '/desk/alerts', label: 'Alerts', icon: Bell, primary: true },
    { href: '/desk/lost-found', label: 'Lost & found', icon: PackageSearch, primary: true },
    { href: '/desk/complaints', label: 'Complaints', icon: Flag },
  ],
  admin: [
    { href: '/admin', label: 'Overview', icon: LayoutDashboard, primary: true },
    { href: '/admin/destinations', label: 'Destinations', icon: MapPinned, primary: true },
    { href: '/admin/providers', label: 'Providers', icon: Store, primary: true },
    { href: '/admin/listings', label: 'Listings', icon: ListChecks, primary: true },
    { href: '/admin/bookings', label: 'Bookings', icon: BookOpen },
    { href: '/admin/alerts', label: 'Alerts', icon: Bell },
    { href: '/admin/users', label: 'Users & Roles', icon: Users },
    { href: '/admin/settings', label: 'Settings', icon: Settings },
    { href: '/admin/audit', label: 'Audit Log', icon: ScrollText },
    { href: '/admin/payments', label: 'Payments', icon: Receipt },
    { href: '/admin/payouts', label: 'Payouts', icon: Wallet, soon: true },
    { href: '/admin/lost-found', label: 'Lost & found', icon: PackageSearch },
    { href: '/admin/complaints', label: 'Complaints', icon: Flag },
    { href: '/admin/reviews', label: 'Reviews', icon: Star },
  ],
};

function isActive(pathname: string, href: string, root: string): boolean {
  return href === root ? pathname === root : pathname === href || pathname.startsWith(`${href}/`);
}

function SoonTag() {
  return (
    <span className="ml-auto rounded-full bg-surface-alt px-2 text-caption text-muted">Soon</span>
  );
}

export function WorkspaceShell({
  workspace,
  children,
}: {
  workspace: StaffWorkspace;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useSession();
  const unreadCount = useUnreadCount();
  const [moreOpen, setMoreOpen] = useState(false);

  const ownedServiceTypes = new Set<ListingType>(
    (user?.providers ?? []).flatMap((p) => p.serviceTypes ?? []),
  );

  const items = WORKSPACE_NAV[workspace].filter((item) => {
    if (workspace !== 'provider' || !item.serviceTypes || user?.role === 'ADMIN') return true;
    if (ownedServiceTypes.size === 0) return true;
    return item.serviceTypes.some((t) => ownedServiceTypes.has(t));
  });

  const root = `/${workspace}`;
  const activeItems = items.filter((item) => !item.soon);
  const soonItems = items.filter((item) => item.soon);
  const [soonOpen, setSoonOpen] = useState(() =>
    soonItems.some((item) => isActive(pathname, item.href, root)),
  );
  const primary = activeItems.filter((item) => item.primary).slice(0, 4);
  const moreActive = items.some(
    (item) => !primary.includes(item) && isActive(pathname, item.href, root),
  );

  const verticalLabel = providerVerticalSummary(user?.providers);
  const roleBadge =
    workspace === 'provider' && user?.providers?.[0]
      ? verticalLabel
        ? `${verticalLabel} · ${user.providers[0].role}`
        : `${user.providers[0].role}`
      : workspace === 'desk' && user?.deskDestinations?.length
        ? `${user.deskDestinations.length} dest`
        : WORKSPACE_LABEL[workspace];

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-[var(--topbar-h)] items-center gap-2 px-4">
          <Logo href={root} />
          <span className="rounded-full bg-primary-soft px-2 py-0.5 text-caption font-semibold text-primary">
            {roleBadge}
          </span>
        </div>
        <nav
          aria-label={`${WORKSPACE_LABEL[workspace]} navigation`}
          className="flex-1 overflow-y-auto px-3 py-2"
        >
          <ul className="space-y-0.5">
            {activeItems.map((item) => {
              const active = isActive(pathname, item.href, root);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex h-11 items-center gap-3 rounded-sm px-3 text-label transition-colors',
                      active
                        ? 'bg-primary-soft text-primary'
                        : 'text-muted hover:bg-surface-alt hover:text-fg',
                    )}
                  >
                    <item.icon aria-hidden className="size-5" />
                    <span>{item.label}</span>
                    {workspace === 'provider' &&
                    item.href === '/provider/inbox' &&
                    unreadCount > 0 ? (
                      <span
                        aria-label={`${unreadCount} unread`}
                        className="ml-auto rounded-full bg-action-bg px-2 py-0.5 text-caption font-semibold text-action-fg tabular"
                      >
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
          {soonItems.length > 0 ? (
            <div className="mt-4 border-t border-line pt-3">
              <button
                type="button"
                aria-expanded={soonOpen}
                onClick={() => setSoonOpen((prev) => !prev)}
                className="flex h-10 w-full items-center justify-between rounded-sm px-3 text-caption font-semibold uppercase tracking-wider text-muted hover:bg-surface-alt hover:text-fg"
              >
                <span>Next phases ({soonItems.length})</span>
                <ChevronDown
                  aria-hidden
                  className={cn('size-4 transition-transform', soonOpen && 'rotate-180')}
                />
              </button>
              {soonOpen ? (
                <ul className="mt-1 space-y-0.5">
                  {soonItems.map((item) => {
                    const active = isActive(pathname, item.href, root);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'flex h-10 items-center gap-3 rounded-sm px-3 text-body-sm transition-colors',
                            active
                              ? 'bg-primary-soft text-primary'
                              : 'text-muted hover:bg-surface-alt hover:text-fg',
                          )}
                        >
                          <item.icon aria-hidden className="size-4" />
                          {item.label}
                          <SoonTag />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          ) : null}
        </nav>
        <div className="flex items-center gap-2 border-t border-line p-3">
          <AccountMenuButton current={workspace} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-label text-fg">{user?.name ?? 'Account'}</p>
            <p className="truncate text-caption text-muted">Switch role or workspace</p>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-line bg-surface px-4 lg:hidden">
          <div className="flex items-center gap-2">
            <Logo href={root} label="Coastline" />
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-caption text-primary">
              {roleBadge}
            </span>
          </div>
          <AccountMenuButton current={workspace} />
        </header>
        <main
          id="main"
          className="pb-[calc(var(--bottombar-h)+env(safe-area-inset-bottom)+24px)] lg:pb-10"
        >
          {children}
        </main>
      </div>

      <nav
        aria-label={`${WORKSPACE_LABEL[workspace]} navigation`}
        className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid h-[var(--bottombar-h)] grid-cols-5">
          {primary.map((item) => {
            const active = isActive(pathname, item.href, root);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-full flex-col items-center justify-center gap-0.5 text-caption',
                    active ? 'text-primary' : 'text-muted',
                  )}
                >
                  <span
                    className={cn(
                      'grid h-8 w-14 place-items-center rounded-full',
                      active && 'bg-primary-soft',
                    )}
                  >
                    <item.icon aria-hidden className="size-6" />
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              className={cn(
                'flex h-full w-full flex-col items-center justify-center gap-0.5 text-caption',
                moreActive ? 'text-primary' : 'text-muted',
              )}
            >
              <span
                className={cn(
                  'grid h-8 w-14 place-items-center rounded-full',
                  moreActive && 'bg-primary-soft',
                )}
              >
                <Ellipsis aria-hidden className="size-6" />
              </span>
              More
            </button>
          </li>
        </ul>
      </nav>
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title={WORKSPACE_LABEL[workspace]}>
        <ul className="-mx-2">
          {activeItems.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className="flex min-h-12 items-center gap-3 rounded-sm px-2 text-label hover:bg-surface-alt"
              >
                <item.icon aria-hidden className="size-5 text-muted" />
                <span>{item.label}</span>
                {workspace === 'provider' && item.href === '/provider/inbox' && unreadCount > 0 ? (
                  <span
                    aria-label={`${unreadCount} unread`}
                    className="ml-auto rounded-full bg-action-bg px-2 py-0.5 text-caption font-semibold text-action-fg tabular"
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
        {soonItems.length > 0 ? (
          <div className="mt-3 border-t border-line pt-3">
            <button
              type="button"
              aria-expanded={soonOpen}
              onClick={() => setSoonOpen((prev) => !prev)}
              className="flex min-h-11 w-full items-center justify-between rounded-sm px-2 text-caption font-semibold uppercase tracking-wider text-muted hover:bg-surface-alt hover:text-fg"
            >
              <span>Next phases ({soonItems.length})</span>
              <ChevronDown
                aria-hidden
                className={cn('size-4 transition-transform', soonOpen && 'rotate-180')}
              />
            </button>
            {soonOpen ? (
              <ul className="-mx-2 mt-1">
                {soonItems.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className="flex min-h-11 items-center gap-3 rounded-sm px-2 text-body-sm text-muted hover:bg-surface-alt hover:text-fg"
                    >
                      <item.icon aria-hidden className="size-4" />
                      {item.label}
                      <SoonTag />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
