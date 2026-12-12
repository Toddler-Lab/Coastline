'use client';

import { usePathname } from 'next/navigation';
import { ChevronLeft } from '@/components/ui/icons';
import { NavLink } from '@/components/ui/progress-line';
import { useLanguage } from '@/components/patterns/language';
import { cn } from '@/lib/cn';

interface PlaceRef {
  slug: string;
  name: string;
  nameBn?: string | null;
}

export interface PlaceBarDestination extends PlaceRef {
  spots: PlaceRef[];
}

export interface PlaceTab {
  id: 'overview' | 'spots' | 'book' | 'nearby' | 'know' | 'help';
  label: string;
  href: string;
  active: boolean;
}

const LABELS = {
  overview: { en: 'Overview', bn: 'পরিচিতি' },
  spots: { en: 'Spots', bn: 'স্পট' },
  book: { en: 'Book', bn: 'বুক করুন' },
  nearby: { en: 'Nearby', bn: 'আশেপাশে' },
  know: { en: 'Know', bn: 'জানুন' },
  help: { en: 'Help', bn: 'সহায়তা' },
} as const;

/** Info-layer segments; any other segment under a place is a service list, which is Book. */
const INFO_SEGMENTS = new Set(['spots', 'know', 'help', 'nearby']);

/**
 * The place bar's back link and tabs (design.md §5.2). Every href stays at its own scope: a
 * spot's tabs never send the visitor up to the destination.
 */
export function placeTabs(
  destination: PlaceBarDestination,
  pathname: string,
  lang: 'en' | 'bn',
): { back: { href: string; label: string }; tabs: PlaceTab[] } {
  const name = (p: PlaceRef) => (lang === 'bn' && p.nameBn ? p.nameBn : p.name);
  const label = (id: PlaceTab['id']) => LABELS[id][lang];
  const destBase = `/d/${destination.slug}`;
  const spotMatch = pathname.match(/^\/d\/[^/]+\/s\/([^/]+)(?:\/([^/]+))?/);
  const spot = spotMatch ? destination.spots.find((s) => s.slug === spotMatch[1]) : undefined;

  if (spotMatch && spot) {
    const base = `${destBase}/s/${spot.slug}`;
    const segment = spotMatch[2];
    const current = !segment ? 'overview' : INFO_SEGMENTS.has(segment) ? segment : 'book';
    const ids: PlaceTab['id'][] = ['overview', 'book', 'nearby', 'know', 'help'];
    return {
      back: { href: destBase, label: name(destination) },
      tabs: ids.map((id) => ({
        id,
        label: label(id),
        href: id === 'overview' ? base : `${base}/${id}`,
        active: current === id,
      })),
    };
  }

  const segment = pathname.match(/^\/d\/[^/]+\/([^/]+)/)?.[1];
  const current = !segment ? 'overview' : INFO_SEGMENTS.has(segment) ? segment : 'book';
  const hrefs: Record<string, string> = {
    overview: destBase,
    spots: `${destBase}/spots`,
    book: `${destBase}/book`,
    know: `${destBase}/know`,
    help: `${destBase}/help`,
  };
  const ids: PlaceTab['id'][] = ['overview', 'spots', 'book', 'know', 'help'];
  return {
    back: { href: '/', label: lang === 'bn' ? 'বাংলাদেশ' : 'Bangladesh' },
    tabs: ids.map((id) => ({ id, label: label(id), href: hrefs[id]!, active: current === id })),
  };
}

/**
 * In-page non-glass tab strip for `/d/…` pages (design.md §5.2): shrink-wrapped `surface-sunk`
 * pill row aligned to the 1200 px content column that scrolls naturally with the page. It scrolls
 * sideways on phones with the next tab partly visible.
 */
export function PlaceBar({
  destination,
  className,
}: {
  destination: PlaceBarDestination;
  className?: string;
}) {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const { back, tabs } = placeTabs(destination, pathname, lang);
  const placeName = lang === 'bn' && destination.nameBn ? destination.nameBn : destination.name;

  return (
    <div className={cn('no-print mx-auto max-w-[1200px]', className)}>
      <nav
        aria-label={placeName}
        data-testid="place-bar"
        className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-button bg-surface-sunk p-1.5 shadow-1 ring-1 ring-line scrollbar-none"
      >
        <NavLink
          href={back.href}
          className="flex h-11 shrink-0 items-center gap-1 rounded-control pl-1.5 pr-3 text-label text-muted transition-colors hover:bg-ink/5 hover:text-ink"
        >
          <ChevronLeft aria-hidden className="size-5" />
          {back.label}
        </NavLink>
        <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line" />
        {tabs.map((tab) => (
          <NavLink
            key={tab.id}
            href={tab.href}
            aria-current={tab.active ? 'page' : undefined}
            className={cn(
              'flex h-11 shrink-0 items-center rounded-control px-4 text-label transition-colors duration-[var(--t-fast)]',
              tab.active ? 'bg-action-bg text-action-fg' : 'text-muted hover:bg-ink/5 hover:text-ink',
            )}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
