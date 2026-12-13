'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { Search } from '@/components/ui/icons';
import { NavLink, NavigationResetObserver, ProgressLine } from '@/components/ui/progress-line';
import { useLanguage } from '@/components/patterns/language';
import { LogoMark } from '@/components/patterns/logo';
import { AccountMenuButton } from '@/components/patterns/workspace-switcher';
import { HelpTopButton } from '@/components/patterns/help-drawer';
import { VISITOR_AREAS } from '@/components/patterns/visitor-nav';
import { TIDAL_SPRING } from '@/components/motion/primitives';
import { useUnreadCount } from '@/lib/messaging';
import { localizeDigits } from '@/lib/format';
import { cn } from '@/lib/cn';
import { SearchSheet } from './search-sheet';

const ICON_BUTTON =
  'grid size-11 shrink-0 place-items-center rounded-control text-ink transition-[background-color,transform] duration-[var(--t-fast)] hover:bg-ink/5 active:scale-95';

/**
 * The one visitor top bar (design.md §5.1): glass, floating 12 px from the edges, 68 px tall,
 * with identical contents on every visitor page. Phones show logo, search, Help and language;
 * the areas and account live in the bottom bar there.
 */
export function AppHeader() {
  const pathname = usePathname();
  const unreadCount = useUnreadCount();
  const { lang, setLang, m } = useLanguage();
  const [searchOpen, setSearchOpen] = useState(false);
  const areas = VISITOR_AREAS.filter((area) => area.id !== 'account');

  return (
    <header
      id="nav"
      className="no-print glass fixed inset-x-3 top-3 z-50 flex h-[var(--topbar-h)] items-center gap-1 rounded-float pl-2.5 pr-2 sm:gap-2 sm:pl-4 sm:pr-3"
    >
      <NavLink
        href="/"
        aria-label="Coastline home"
        className="flex min-h-11 min-w-11 items-center gap-2.5 rounded-sm text-[19px] font-extrabold tracking-[-0.02em] text-ink sm:me-3"
      >
        <LogoMark />
        <span aria-hidden className="hidden min-[440px]:inline">
          Coastline
        </span>
      </NavLink>

      <nav aria-label={m('nav.main')} className="hidden gap-0.5 lg:flex">
        {areas.map((area) => {
          const active = area.match(pathname);
          const badge = area.id === 'inbox' && unreadCount > 0;
          return (
            <NavLink
              key={area.id}
              href={area.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative inline-flex h-11 items-center gap-2 rounded-control px-3.5 text-label transition-colors duration-[var(--t-fast)]',
                active ? 'text-ink' : 'text-muted hover:text-ink',
              )}
            >
              {active ? (
                <motion.span
                  layoutId="app-header-area-pill"
                  transition={TIDAL_SPRING}
                  aria-hidden
                  className="absolute inset-0 rounded-control bg-surface shadow-1"
                />
              ) : null}
              <span className="relative">{lang === 'bn' ? area.labelBn : area.label}</span>
              {badge ? (
                <span
                  aria-label={m('nav.unread', { count: unreadCount })}
                  className="relative grid h-5 min-w-5 place-items-center rounded-full bg-action-bg px-1.5 text-[12px] font-bold text-action-fg tabular"
                >
                  {localizeDigits(unreadCount > 99 ? '99+' : unreadCount, lang)}
                </span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>

      <div className="ms-auto flex shrink-0 items-center gap-1 sm:gap-2">
        <button
          type="button"
          aria-label={m('nav.search')}
          aria-haspopup="dialog"
          onClick={() => setSearchOpen(true)}
          className={ICON_BUTTON}
        >
          <Search aria-hidden className="size-5" />
        </button>

        <HelpTopButton compactOnMobile />

        <div className="flex rounded-control bg-ink/5 p-1" role="group" aria-label="Language">
          {(['bn', 'en'] as const).map((code) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={lang === code}
              onClick={() => setLang(code)}
              className={cn(
                'h-11 min-w-11 rounded-[10px] px-2.5 text-body-sm font-bold transition-colors',
                lang === code ? 'bg-surface text-ink shadow-1' : 'text-muted',
              )}
            >
              {code === 'bn' ? 'বাং' : 'EN'}
            </button>
          ))}
        </div>

        <div className="hidden lg:block">
          <AccountMenuButton current="visitor" />
        </div>
      </div>

      <NavigationResetObserver />
      <ProgressLine />
      <SearchSheet open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
