'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, MapPinned, Search } from '@/components/ui/icons';
import { AccountMenuButton } from '@/components/patterns/workspace-switcher';
import { HelpTopButton } from '@/components/patterns/help-drawer';
import { VirtualGuideTopButton } from '@/components/guide/virtual-guide-drawer';
import { useLanguage } from '@/components/patterns/language';
import { LogoMark } from '@/components/patterns/logo';
import { VISITOR_NAV, hidesBottomBar } from '@/components/patterns/visitor-nav';
import { useHubNavigation } from '@/components/patterns/hub-navigation';
import { useUnreadCount } from '@/lib/messaging';
import { ScrollProgressBar } from '@/components/motion/primitives';
import { cn } from '@/lib/cn';

const NAV_LINK =
  'inline-flex h-11 items-center rounded-control px-3.5 text-label transition-colors duration-[var(--t-fast)]';
const NAV_ICON =
  'grid size-11 shrink-0 place-items-center rounded-control text-ink transition-colors hover:bg-ink/5';

interface LandingNavProps {
  lang?: 'en' | 'bn';
  onLangChange?: (lang: 'en' | 'bn') => void;
}

export function LandingNav({ lang: propLang, onLangChange: propOnLangChange }: LandingNavProps) {
  const { lang: contextLang, setLang: setContextLang } = useLanguage();
  const lang = propLang ?? contextLang;
  const setLang = propOnLangChange ?? setContextLang;

  const pathname = usePathname();
  const unreadCount = useUnreadCount();
  const hubNavigation = useHubNavigation();
  const isHub = pathname.startsWith('/d/');
  const isHome = pathname === '/';
  const hasFullHero =
    isHome || /^\/d\/[^/]+$/.test(pathname) || /^\/d\/[^/]+\/s\/[^/]+$/.test(pathname);

  const [isSolid, setIsSolid] = useState(!hasFullHero);

  useEffect(() => {
    if (!hasFullHero) {
      setIsSolid(true);
      return;
    }
    function handleScroll() {
      setIsSolid(window.scrollY > window.innerHeight * 0.4);
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasFullHero]);

  return (
    <header
      className="no-print glass fixed inset-x-3 top-3 z-50 flex h-[68px] items-center gap-1 rounded-float pl-2.5 pr-2 sm:gap-2 sm:pl-4 sm:pr-3"
      id="nav"
    >
      <Link
        className="flex items-center gap-2.5 rounded-sm sm:me-3 text-[19px] tracking-[-0.02em] text-ink"
        href="/"
        aria-label="Coastline home"
      >
        <LogoMark />
        <span className="hidden font-extrabold tracking-tight min-[440px]:inline">Coastline</span>
      </Link>

      {/* The home hero provides discovery; other pages keep visitor navigation. */}
      {isHub ? (
        <div ref={hubNavigation?.setTarget} className="min-w-0 flex-1" />
      ) : !isHome ? (
        <nav className="hidden gap-0.5 lg:flex" aria-label="Main">
          {VISITOR_NAV.map((item) => {
            const active = item.match(pathname);
            const showBadge = item.href === '/inbox' && unreadCount > 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  NAV_LINK,
                  active ? 'bg-surface text-ink shadow-1' : 'text-muted hover:text-ink',
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span>{lang === 'bn' ? item.labelBn : item.label}</span>
                  {showBadge ? (
                    <span
                      aria-label={`${unreadCount} unread`}
                      className="rounded-full bg-action-bg px-1.5 py-0.5 text-[10px] font-bold leading-none text-action-fg tabular"
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  ) : null}
                </span>
              </Link>
            );
          })}
          <Link
            href="/planner"
            aria-current={
              pathname.startsWith('/planner') || pathname.startsWith('/routes') ? 'page' : undefined
            }
            className={cn(
              NAV_LINK,
              pathname.startsWith('/planner') || pathname.startsWith('/routes')
                ? 'bg-surface text-ink shadow-1'
                : 'text-muted hover:text-ink',
            )}
          >
            <span className="flex items-center gap-1">
              <MapPinned className="size-3.5" aria-hidden />
              {lang === 'bn' ? 'প্ল্যানার' : 'Planner'}
            </span>
          </Link>
          <Link
            href="/search"
            aria-current={pathname.startsWith('/search') ? 'page' : undefined}
            className={cn(
              NAV_LINK,
              pathname.startsWith('/search')
                ? 'bg-surface text-ink shadow-1'
                : 'text-muted hover:text-ink',
            )}
          >
            <span className="flex items-center gap-1">
              <Search className="size-3.5" aria-hidden />
              {lang === 'bn' ? 'অনুসন্ধান' : 'Search'}
            </span>
          </Link>
        </nav>
      ) : null}

      <div className="ms-auto flex shrink-0 items-center gap-1 sm:gap-2">
        {/* Home has search in the hero; other pages retain the mobile shortcuts. */}
        {!isHome ? (
          <>
            <Link
              href="/planner"
              aria-label={lang === 'bn' ? 'ট্যুর প্ল্যানার' : 'Tour Planner'}
              className={cn(NAV_ICON, 'lg:hidden')}
            >
              <MapPinned className="size-4" aria-hidden />
            </Link>
            <Link
              href="/search"
              aria-label={lang === 'bn' ? 'অনুসন্ধান' : 'Search'}
              className={cn(NAV_ICON, 'lg:hidden')}
            >
              <Search className="size-4" aria-hidden />
            </Link>
          </>
        ) : null}

        {/* Trips shortcut on hub pages (where global VISITOR_NAV is replaced) and mobile dock pages */}
        {isHub || hidesBottomBar(pathname) ? (
          <Link
            href="/trips"
            aria-label={lang === 'bn' ? 'ট্রিপ' : 'Trips'}
            title={lang === 'bn' ? 'ট্রিপ' : 'Trips'}
            className={`h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-control px-0 text-label text-ink transition-colors hover:bg-ink/5 sm:w-auto sm:px-3.5 ${
              hidesBottomBar(pathname)
                ? `inline-flex ${!isHub ? 'lg:hidden' : ''}`
                : 'hidden sm:inline-flex'
            }`}
          >
            <CalendarDays aria-hidden className="size-4 text-primary" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'ট্রিপ' : 'Trips'}</span>
          </Link>
        ) : null}

        <VirtualGuideTopButton compactOnMobile className="max-sm:hidden" />
        <HelpTopButton compactOnMobile />

        <div className="flex rounded-control bg-ink/5 p-1" role="group" aria-label="Language">
          <button
            type="button"
            aria-pressed={lang === 'bn'}
            onClick={() => setLang('bn')}
            className={cn(
              'h-11 min-w-11 rounded-[10px] px-2.5 text-body-sm font-bold transition-colors',
              lang === 'bn' ? 'bg-surface text-ink shadow-1' : 'text-muted',
            )}
          >
            বাং
          </button>
          <button
            type="button"
            aria-pressed={lang === 'en'}
            onClick={() => setLang('en')}
            className={cn(
              'h-11 min-w-11 rounded-[10px] px-2.5 text-body-sm font-bold transition-colors',
              lang === 'en' ? 'bg-surface text-ink shadow-1' : 'text-muted',
            )}
          >
            EN
          </button>
        </div>

        <AccountMenuButton current="visitor" />
      </div>
      {isSolid ? <ScrollProgressBar /> : null}
    </header>
  );
}
