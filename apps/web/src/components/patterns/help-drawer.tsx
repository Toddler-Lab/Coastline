'use client';

import { useState } from 'react';
import Link from 'next/link';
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

const HELP_ITEMS: Array<{
  href: string;
  icon: LucideIcon;
  title: string;
  body: string;
  danger?: boolean;
}> = [
  {
    href: '/help/emergency',
    icon: Siren,
    title: 'Emergency',
    body: 'Call 999, nearest hospital',
    danger: true,
  },
  {
    href: '/help/lost-found',
    icon: PackageSearch,
    title: 'Lost something or found something',
    body: 'Report an item or check the board',
  },
  {
    href: '/help/report',
    icon: Flag,
    title: 'Report a problem',
    body: 'Overcharging, safety, a listing',
  },
  {
    href: '/help',
    icon: CircleHelp,
    title: 'Help centre',
    body: 'Bookings, payments, cancellations',
  },
];

export function HelpMenu({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <ul className="-mx-2 space-y-1">
      {HELP_ITEMS.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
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
              <span className="block text-title-sm">{item.title}</span>
              <span className="block text-body-sm text-muted">{item.body}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Help is docked in the top navigation bar on all screen sizes so a floating
 * mobile FAB never overlaps cards, primary CTAs, or footer links.
 */
export function HelpButton() {
  return null;
}

export function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="How can we help?">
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
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label="Help"
        title="Help"
        className={cn(
          'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line text-label transition-colors hover:bg-surface-alt',
          compactOnMobile ? 'w-11 px-0 sm:w-auto sm:px-4' : 'px-4',
          className,
        )}
      >
        <LifeBuoy aria-hidden className="size-5 text-danger" />
        <span className={compactOnMobile ? 'hidden sm:inline' : undefined}>Help</span>
      </button>
      <HelpSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
