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
      className={`dl-nav ${isHome ? 'dl-nav-home' : ''} ${isSolid ? 'solid' : ''} ${isHub ? 'dl-nav-hub' : ''}`}
      id="nav"
    >
      <Link className="dl-logo" href="/" aria-label="Coastline home">
        <LogoMark />
        <span
          className={`font-extrabold tracking-tight ${isHub ? 'hidden min-[440px]:inline' : ''}`}
        >
          Coastline
        </span>
      </Link>

      {/* The home hero provides discovery; other pages keep visitor navigation. */}
      {isHub ? (
        <div ref={hubNavigation?.setTarget} className="dl-hub-navigation min-w-0 flex-1" />
      ) : !isHome ? (
        <nav className="dl-nav-links" aria-label="Main">
          {VISITOR_NAV.map((item) => {
            const active = item.match(pathname);
            const showBadge = item.href === '/inbox' && unreadCount > 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={active ? 'active' : ''}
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
              pathname.startsWith('/planner') || pathname.startsWith('/routes')
                ? 'page'
                : undefined
            }
            className={
              pathname.startsWith('/planner') || pathname.startsWith('/routes') ? 'active' : ''
            }
          >
            <span className="flex items-center gap-1">
              <MapPinned className="size-3.5" aria-hidden />
              {lang === 'bn' ? 'প্ল্যানার' : 'Planner'}
            </span>
          </Link>
          <Link
            href="/search"
            aria-current={pathname.startsWith('/search') ? 'page' : undefined}
            className={pathname.startsWith('/search') ? 'active' : ''}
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
              className="dl-nav-icon grid size-11 shrink-0 place-items-center rounded-full transition-colors lg:hidden"
            >
              <MapPinned className="size-4" aria-hidden />
            </Link>
            <Link
              href="/search"
              aria-label={lang === 'bn' ? 'অনুসন্ধান' : 'Search'}
              className="dl-nav-icon grid size-11 shrink-0 place-items-center rounded-full transition-colors lg:hidden"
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
            className={`dl-help-btn h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-line px-0 text-label transition-colors hover:bg-surface-alt sm:w-auto sm:px-4 ${
              hidesBottomBar(pathname)
                ? `inline-flex ${!isHub ? 'lg:hidden' : ''}`
                : 'hidden sm:inline-flex'
            }`}
          >
            <CalendarDays aria-hidden className="size-4 text-primary" />
            <span className="hidden sm:inline">{lang === 'bn' ? 'ট্রিপ' : 'Trips'}</span>
          </Link>
        ) : null}

        <VirtualGuideTopButton compactOnMobile className="dl-help-btn" />
        <HelpTopButton compactOnMobile className="dl-help-btn" />

        <div className="dl-lang flex" role="group" aria-label="Language">
          <button type="button" aria-pressed={lang === 'bn'} onClick={() => setLang('bn')}>
            বাং
          </button>
          <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
            EN
          </button>
        </div>

        <AccountMenuButton current="visitor" />
      </div>
      {isSolid ? <ScrollProgressBar /> : null}
    </header>
  );
}
