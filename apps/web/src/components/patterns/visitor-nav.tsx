'use client';

import { useEffect, useState } from 'react';
import { NavLink } from '@/components/ui/progress-line';
import { usePathname } from 'next/navigation';
import {
  CalendarDays,
  Compass,
  Inbox,
  Map,
  UserRound,
  WifiOff,
  type LucideIcon,
} from '@/components/ui/icons';
import { motion } from 'motion/react';
import { cn } from '@/lib/cn';
import { TIDAL_SPRING } from '@/components/motion/primitives';
import { useUnreadCount } from '@/lib/messaging';
import { MESSAGES } from '@/lib/i18n';
import { localizeDigits } from '@/lib/format';
import { useLanguage } from './language';
import { useActionBarActive } from '@/components/shell/shell-context';

export interface VisitorArea {
  id: 'explore' | 'plan' | 'trips' | 'inbox' | 'account';
  href: string;
  label: string;
  labelBn: string;
  icon: LucideIcon;
  match: (path: string) => boolean;
}

/**
 * The five visitor areas (design.md §5.1). There is no Saved area. Plan and Account point at
 * today's /planner and /profile until WP-44 adds /plan and /account with redirects.
 */
export const VISITOR_AREAS: readonly VisitorArea[] = [
  {
    id: 'explore',
    href: '/',
    label: MESSAGES['nav.explore'].en,
    labelBn: MESSAGES['nav.explore'].bn,
    icon: Compass,
    match: (path) =>
      path === '/' ||
      [
        '/d/',
        '/l/',
        '/destinations',
        '/search',
        '/stays',
        '/dining',
        '/sunbeds',
        '/rides',
        '/activities',
        '/photographers',
        '/nearby',
      ].some((prefix) => path.startsWith(prefix)),
  },
  {
    id: 'plan',
    href: '/planner',
    label: MESSAGES['nav.plan'].en,
    labelBn: MESSAGES['nav.plan'].bn,
    icon: Map,
    match: (path) =>
      path === '/plan' ||
      path.startsWith('/plan/') ||
      path.startsWith('/planner') ||
      path.startsWith('/routes') ||
      path.startsWith('/guide'),
  },
  {
    id: 'trips',
    href: '/trips',
    label: MESSAGES['nav.trips'].en,
    labelBn: MESSAGES['nav.trips'].bn,
    icon: CalendarDays,
    match: (path) => path.startsWith('/trips') || path.startsWith('/checkout'),
  },
  {
    id: 'inbox',
    href: '/inbox',
    label: MESSAGES['nav.inbox'].en,
    labelBn: MESSAGES['nav.inbox'].bn,
    icon: Inbox,
    match: (path) => path.startsWith('/inbox'),
  },
  {
    id: 'account',
    href: '/profile',
    label: MESSAGES['nav.account'].en,
    labelBn: MESSAGES['nav.account'].bn,
    icon: UserRound,
    match: (path) => path.startsWith('/account') || path.startsWith('/profile'),
  },
];

/** Compact and medium screens: the five areas, glass, floating, with a sliding pill. */
export function BottomBar() {
  const pathname = usePathname();
  const unreadCount = useUnreadCount();
  const { lang, m } = useLanguage();
  if (useActionBarActive()) return null;

  return (
    <nav
      aria-label={m('nav.main')}
      className="no-print glass fixed inset-x-2.5 bottom-[calc(10px+env(safe-area-inset-bottom))] z-50 h-[var(--bottombar-h)] rounded-float p-1.5 lg:hidden"
    >
      <ul className="mx-auto grid h-full max-w-xl grid-cols-5">
        {VISITOR_AREAS.map((item) => {
          const active = item.match(pathname);
          const showBadge = item.id === 'inbox' && unreadCount > 0;
          return (
            <li key={item.id} className="h-full">
              <NavLink
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-full flex-col items-center justify-center gap-0.5 rounded-[18px] text-[12px] font-semibold transition-[color,transform] duration-[var(--t-fast)] active:scale-[0.92]',
                  active ? 'text-primary' : 'text-muted hover:text-ink',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="bottombar-active-pill"
                    transition={TIDAL_SPRING}
                    aria-hidden
                    className="absolute inset-0 rounded-[18px] bg-primary-soft"
                  />
                ) : null}
                <span className="relative">
                  <item.icon aria-hidden className="size-5" strokeWidth={active ? 2.2 : 1.9} />
                  {showBadge ? (
                    <span
                      aria-label={m('nav.unread', { count: unreadCount })}
                      className="absolute -right-3 -top-1.5 min-w-5 rounded-full bg-action-bg px-1.5 text-center text-[11px] font-bold leading-5 text-action-fg tabular"
                    >
                      {localizeDigits(unreadCount > 99 ? '99+' : unreadCount, lang)}
                    </span>
                  ) : null}
                </span>
                <span className="relative leading-tight">
                  {lang === 'bn' ? item.labelBn : item.label}
                </span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Bar at the top while offline; tickets keep working, booking is disabled. */
export function OfflineBar() {
  const { m } = useLanguage();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);
  if (!offline) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-[60] flex items-center justify-center gap-2 bg-fg px-4 py-2 text-body-sm text-bg"
    >
      <WifiOff aria-hidden className="size-4" />
      {m('nav.offline')}
    </div>
  );
}

/** True while the browser reports no connection. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);
  return online;
}
