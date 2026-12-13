'use client';
import { NavLink } from '@/components/ui/progress-line';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  ChevronRight,
  CircleHelp,
  Flag,
  LifeBuoy,
  PackageSearch,
  Siren,
  type LucideIcon,
} from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { Sheet } from '@/components/ui/sheet';
import type { MessageKey } from '@/lib/i18n';
import { useLanguage } from './language';

const HELP_ITEMS: Array<{
  href: string;
  icon: LucideIcon;
  title: MessageKey;
  body: MessageKey;
  danger?: boolean;
}> = [
  {
    href: '/help/emergency',
    icon: Siren,
    title: 'help.emergency',
    body: 'help.emergencyMenuBody',
    danger: true,
  },
  {
    href: '/help/lost-found',
    icon: PackageSearch,
    title: 'help.lostFoundMenu',
    body: 'help.lostFoundMenuBody',
  },
  {
    href: '/help/complaints/new',
    icon: Flag,
    title: 'help.report',
    body: 'help.reportBody',
  },
  {
    href: '/help',
    icon: CircleHelp,
    title: 'help.centre',
    body: 'help.centreBody',
  },
];

/** The place a help flow starts from; its forms open pre-filled for that destination or spot. */
export interface HelpScope {
  destination: string;
  spot?: string;
}

function scopedHref(href: string, scope?: HelpScope): string {
  if (!scope || href === '/help') return href;
  const params = new URLSearchParams({ destination: scope.destination });
  if (scope.spot) params.set('spot', scope.spot);
  return `${href}?${params.toString()}`;
}

export function HelpMenu({ onNavigate, scope }: { onNavigate?: () => void; scope?: HelpScope }) {
  const { m, t } = useLanguage();
  return (
    <ul className="-mx-2 space-y-1" aria-label={t('Help options', 'সহায়তার বিকল্প')}>
      {HELP_ITEMS.map((item) => (
        <li key={item.href}>
          <NavLink
            href={scopedHref(item.href, scope)}
            onClick={onNavigate}
            className="flex min-h-16 items-center gap-4 rounded-md px-2 py-2 hover:bg-surface-alt"
          >
            <span
              className={cn(
                'grid size-11 flex-none place-items-center rounded-full',
                item.danger ? 'bg-danger/12 text-danger' : 'bg-primary-soft text-primary',
              )}
            >
              <item.icon aria-hidden className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-title-sm">{m(item.title)}</span>
              <span className="block text-body-sm text-muted">{m(item.body)}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 text-muted" />
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { m } = useLanguage();
  return (
    <Sheet open={open} onClose={onClose} title={m('help.sheetTitle')}>
      <HelpMenu onNavigate={onClose} />
    </Sheet>
  );
}

/** Top-bar Help item across all screen sizes (compact icon on <600px, pill on >=600px). */
export function HelpTopButton({
  className,
  compactOnMobile = false,
}: {
  className?: string;
  compactOnMobile?: boolean;
} = {}) {
  const [open, setOpen] = useState(false);
  const { m } = useLanguage();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={m('nav.help')}
        title={m('nav.help')}
        className={cn(
          'relative inline-flex h-11 items-center justify-center gap-2 rounded-control text-label text-ink transition-[background-color,transform] duration-[var(--t-fast)] hover:bg-ink/5 active:scale-95',
          compactOnMobile ? 'w-11 px-0 sm:w-auto sm:px-4' : 'px-4',
          className,
        )}
      >
        <span className="relative">
          <LifeBuoy aria-hidden className="size-5" />
          {/* The red-sun dot marks Help (DESIGN.md Sun Dot Rule). */}
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-sun ring-2 ring-surface"
          />
        </span>
        <span className={compactOnMobile ? 'hidden sm:inline' : undefined}>{m('nav.help')}</span>
      </button>
      <HelpSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
