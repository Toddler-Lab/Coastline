'use client';

import { useId, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Ellipsis, ExternalLink } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { localizeDigits } from '@/lib/format';
import { useUnreadCount } from '@/lib/messaging';
import { Sheet } from '@/components/ui/sheet';
import { NavLink, NavigationResetObserver, ProgressLine } from '@/components/ui/progress-line';
import { Logo } from '@/components/patterns/logo';
import { useLanguage } from '@/components/patterns/language';
import { AccountMenuButton } from '@/components/patterns/workspace-switcher';
import { useSession } from '@/components/patterns/session';
import { providerVerticalSummary } from './provider-service-gate';
import {
  compactItems,
  isNavActive,
  visibleGroups,
  type NavGroup,
  type NavItem,
  type NavText,
  type StaffWorkspace,
} from './workspace-nav';

const WORKSPACE_NAME: Record<StaffWorkspace, NavText> = {
  provider: { en: 'Provider', bn: 'প্রোভাইডার' },
  desk: { en: 'Desk', bn: 'ডেস্ক' },
  admin: { en: 'Admin', bn: 'অ্যাডমিন' },
};

const INBOX_HREF = '/provider/inbox';

/**
 * Provider, desk and admin portals (design.md §5.4): a grouped sidebar on expanded screens, a
 * compact bottom bar plus More on phones, and a header with the progress line and a persistent
 * "View site" link. Portal motion is calmer than the visitor site: colour changes only, no tilt,
 * no morphs and no WebGL (`.portal` in globals.css caps the slow duration).
 */
export function WorkspaceShell({
  workspace,
  children,
}: {
  workspace: StaffWorkspace;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useSession();
  const { lang } = useLanguage();
  const unreadCount = useUnreadCount();
  const [moreOpen, setMoreOpen] = useState(false);

  const text = (value: NavText) => (lang === 'bn' ? value.bn : value.en);
  const name = text(WORKSPACE_NAME[workspace]);
  const groups = visibleGroups(workspace, user);
  const compact = compactItems(workspace, user);
  const compactHrefs = new Set(compact.map((item) => item.href));
  const moreActive = groups.some((group) =>
    group.items.some(
      (item) => !compactHrefs.has(item.href) && isNavActive(pathname, item.href, workspace),
    ),
  );
  const badgeFor = (item: NavItem) =>
    workspace === 'provider' && item.href === INBOX_HREF && unreadCount > 0 ? (
      <UnreadBadge count={unreadCount} />
    ) : null;

  const verticalLabel = providerVerticalSummary(user?.providers);
  const roleBadge =
    workspace === 'provider' && user?.providers?.[0]
      ? verticalLabel
        ? `${verticalLabel} · ${user.providers[0].role}`
        : `${user.providers[0].role}`
      : workspace === 'desk' && user?.deskDestinations?.length
        ? lang === 'bn'
          ? `${localizeDigits(user.deskDestinations.length, lang)}টি গন্তব্য`
          : `${user.deskDestinations.length} dest`
        : name;

  const viewSite = text({ en: 'View site', bn: 'সাইট দেখুন' });

  return (
    <div data-workspace={workspace} className="portal min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-14 shrink-0 items-center gap-2 px-4">
          <Logo href={`/${workspace}`} />
          <span className="truncate rounded-full bg-primary-soft px-2 py-0.5 text-caption font-semibold text-primary">
            {roleBadge}
          </span>
        </div>
        <nav
          aria-label={lang === 'bn' ? `${name} সাইডবার` : `${name} sidebar`}
          className="flex-1 overflow-y-auto px-3 pb-4 pt-1"
        >
          {groups.map((group) => (
            <SidebarGroup
              key={group.id}
              group={group}
              text={text}
              isActive={(href) => isNavActive(pathname, href, workspace)}
              badgeFor={badgeFor}
            />
          ))}
        </nav>
        <div className="flex items-center gap-2 border-t border-line p-3">
          <AccountMenuButton current={workspace} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-label text-fg">{user?.name ?? 'Account'}</p>
            <p className="truncate text-caption text-muted">
              {text({ en: 'Switch role or workspace', bn: 'ভূমিকা বা ওয়ার্কস্পেস বদলান' })}
            </p>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-line bg-surface px-4 lg:justify-end lg:px-8">
          <div className="flex min-w-0 items-center gap-2 lg:hidden">
            <Logo href={`/${workspace}`} label="Coastline" />
            <span className="truncate rounded-full bg-primary-soft px-2 py-0.5 text-caption text-primary">
              {roleBadge}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <NavLink
              href="/"
              aria-label={viewSite}
              className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-control px-2 text-label text-muted transition-colors duration-[var(--t-fast)] hover:bg-surface-alt hover:text-fg sm:px-3"
            >
              <ExternalLink aria-hidden className="size-5" />
              <span className="max-sm:sr-only">{viewSite}</span>
            </NavLink>
            <div className="lg:hidden">
              <AccountMenuButton current={workspace} />
            </div>
          </div>
          <NavigationResetObserver />
          <ProgressLine className="inset-x-0 rounded-none" />
        </header>
        <main
          id="main"
          className="pb-[calc(var(--bottombar-h)+env(safe-area-inset-bottom)+24px)] lg:pb-10"
        >
          {children}
        </main>
      </div>

      <nav
        aria-label={lang === 'bn' ? `${name} বটম বার` : `${name} bottom bar`}
        className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul
          className="grid h-[var(--bottombar-h)]"
          style={{ gridTemplateColumns: `repeat(${compact.length + 1}, minmax(0, 1fr))` }}
        >
          {compact.map((item) => {
            const active = isNavActive(pathname, item.href, workspace);
            return (
              <li key={item.href}>
                <NavLink
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex h-full flex-col items-center justify-center gap-0.5 text-caption transition-colors duration-[var(--t-fast)]',
                    active ? 'text-primary' : 'text-muted',
                  )}
                >
                  <span
                    className={cn(
                      'relative grid h-8 w-14 place-items-center rounded-full',
                      active && 'bg-primary-soft',
                    )}
                  >
                    <item.icon aria-hidden className="size-6" />
                    {badgeFor(item) ? (
                      <span className="absolute -right-1 -top-1">{badgeFor(item)}</span>
                    ) : null}
                  </span>
                  {text(item.label)}
                </NavLink>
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
              {text({ en: 'More', bn: 'আরও' })}
            </button>
          </li>
        </ul>
      </nav>
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title={name}>
        <div className="-mx-2">
          {groups.map((group) => (
            <SidebarGroup
              key={group.id}
              group={group}
              text={text}
              isActive={(href) => isNavActive(pathname, href, workspace)}
              badgeFor={badgeFor}
              onNavigate={() => setMoreOpen(false)}
            />
          ))}
        </div>
      </Sheet>
    </div>
  );
}

function SidebarGroup({
  group,
  text,
  isActive,
  badgeFor,
  onNavigate,
}: {
  group: NavGroup;
  text: (value: NavText) => string;
  isActive: (href: string) => boolean;
  badgeFor: (item: NavItem) => React.ReactNode;
  onNavigate?: () => void;
}) {
  const headingId = useId();
  const list = (
    <ul className="space-y-0.5">
      {group.items.map((item) => {
        const active = isActive(item.href);
        return (
          <li key={item.href}>
            <NavLink
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-sm px-3 text-label transition-colors duration-[var(--t-fast)]',
                active
                  ? 'bg-primary-soft text-primary'
                  : 'text-muted hover:bg-surface-alt hover:text-fg',
              )}
            >
              <item.icon aria-hidden className="size-5 shrink-0" />
              <span className="min-w-0 truncate">{text(item.label)}</span>
              {badgeFor(item) ? <span className="ml-auto">{badgeFor(item)}</span> : null}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );

  if (!group.label) return <div className="py-1">{list}</div>;
  return (
    <div role="group" aria-labelledby={headingId} className="pt-3">
      <h2 id={headingId} className="px-3 pb-1 text-caption font-semibold text-muted">
        {text(group.label)}
      </h2>
      {list}
    </div>
  );
}

function UnreadBadge({ count }: { count: number }) {
  const { lang, m } = useLanguage();
  return (
    <span
      aria-label={m('nav.unread', { count })}
      className="grid h-5 min-w-5 place-items-center rounded-full bg-action-bg px-1.5 text-[12px] font-bold text-action-fg tabular"
    >
      {localizeDigits(count > 99 ? '99+' : count, lang)}
    </span>
  );
}
