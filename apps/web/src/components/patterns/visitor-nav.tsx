'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarDays,
  Compass,
  Heart,
  Inbox,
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

export const VISITOR_NAV: Array<{
  href: string;
  label: string;
  labelBn: string;
  icon: LucideIcon;
  match: (path: string) => boolean;
}> = [
  {
    href: '/',
    label: 'Explore',
    labelBn: MESSAGES['nav.explore'].bn,
    icon: Compass,
    match: (path) =>
      path === '/' ||
      path.startsWith('/d/') ||
      path.startsWith('/destinations') ||
      path.startsWith('/search') ||
      path.startsWith('/l/') ||
      path.startsWith('/stays') ||
      path.startsWith('/dining') ||
      path.startsWith('/sunbeds') ||
      path.startsWith('/rides') ||
      path.startsWith('/activities') ||
      path.startsWith('/photographers') ||
      path.startsWith('/planner') ||
      path.startsWith('/routes'),
  },
  {
    href: '/saved',
    label: 'Saved',
    labelBn: MESSAGES['nav.saved'].bn,
    icon: Heart,
    match: (path) => path.startsWith('/saved'),
  },
  {
    href: '/trips',
    label: 'Trips',
    labelBn: MESSAGES['nav.trips'].bn,
    icon: CalendarDays,
    match: (path) => path.startsWith('/trips'),
  },
  {
    href: '/inbox',
    label: 'Inbox',
    labelBn: MESSAGES['nav.inbox'].bn,
    icon: Inbox,
    match: (path) => path.startsWith('/inbox'),
  },
  {
    href: '/profile',
    label: 'Profile',
    labelBn: MESSAGES['nav.profile'].bn,
    icon: UserRound,
    match: (path) => path.startsWith('/profile'),
  },
];

/** Detail and flow screens carry their own sticky action bar instead. */
export function hidesBottomBar(pathname: string): boolean {
  return (
    /^\/l\/[^/]+/.test(pathname) ||
    pathname.startsWith('/sunbeds') ||
    /^\/d\/[^/]+\/sunbeds(?:\/|$)/.test(pathname) ||
    /^\/d\/[^/]+\/s\/[^/]+\/sunbeds(?:\/|$)/.test(pathname) ||
    pathname.startsWith('/checkout')
  );
}

export function BottomBar() {
  const pathname = usePathname();
  const unreadCount = useUnreadCount();
  const { lang, m } = useLanguage();
  if (hidesBottomBar(pathname)) return null;

  return (
    <nav
      aria-label={m('nav.main')}
      className="no-print fixed inset-x-0 bottom-0 z-50 border-t border-[var(--glass-edge)] bg-[var(--glass-chrome-scrolled)] backdrop-blur-2xl backdrop-saturate-180 pb-[env(safe-area-inset-bottom)] shadow-[inset_0_1px_0_var(--glass-rim),0_-8px_28px_rgba(6,20,19,0.12)] lg:hidden"
    >
      <ul className="mx-auto grid h-[var(--bottombar-h)] max-w-xl grid-cols-5">
        {VISITOR_NAV.map((item) => {
          const active = item.match(pathname);
          const showBadge = item.href === '/inbox' && unreadCount > 0;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-full flex-col items-center justify-center gap-0.5 text-caption font-medium transition-all',
                  active ? 'text-primary font-bold' : 'text-muted hover:text-fg',
                )}
              >
                <span className="relative grid h-8 w-14 place-items-center rounded-full">
                  {active ? (
                    <motion.span
                      layoutId="bottombar-active-pill"
                      transition={TIDAL_SPRING}
                      className="absolute inset-0 rounded-full bg-primary-soft shadow-sm"
                    />
                  ) : null}
                  <item.icon
                    aria-hidden
                    className={cn('relative z-10 size-5', active && 'text-primary')}
                    strokeWidth={active ? 2.2 : 1.75}
                  />
                  {showBadge ? (
                    <span
                      aria-label={m('nav.unread', { count: unreadCount })}
                      className="absolute right-2 top-0.5 z-20 min-w-4 rounded-full bg-action-bg px-1 text-center text-[10px] font-bold leading-4 text-action-fg tabular"
                    >
                      {localizeDigits(unreadCount > 99 ? '99+' : unreadCount, lang)}
                    </span>
                  ) : null}
                </span>
                <span className="text-[11px] leading-tight">
                  {lang === 'bn' ? item.labelBn : item.label}
                </span>
              </Link>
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
