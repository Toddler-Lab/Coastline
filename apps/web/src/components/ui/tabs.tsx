'use client';

import { useEffect, useId, useRef } from 'react';
import { motion } from 'motion/react';
import { TIDAL_SPRING } from '@/components/motion/primitives';
import { cn } from '@/lib/cn';
import { NavLink } from './progress-line';
import { useLanguage } from '@/components/patterns/language';
import { localizeDigits } from '@/lib/format';

export interface TabItem<T extends string = string> {
  id: T;
  label: React.ReactNode;
  /** Optional count shown after the label, for example bids on a request. */
  count?: number;
}

export interface TabsProps<T extends string> {
  /** Accessible name of the tab list. */
  label: string;
  items: readonly TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  /** `pill`: green active pill (DESIGN.md tab-active). `soft`: white pill on a sunk track. */
  tone?: 'pill' | 'soft';
  className?: string;
}

/**
 * The one tab control (design.md §3.7, §8): the active pill slides to its new position on a
 * spring, arrows/Home/End move between tabs, and only the active tab is a tab stop.
 */
export function Tabs<T extends string>({
  label,
  items,
  value,
  onChange,
  tone = 'pill',
  className,
}: TabsProps<T>) {
  const pillId = useId();
  const { lang } = useLanguage();
  const refs = useRef(new Map<T, HTMLButtonElement>());
  const focusOnChange = useRef(false);

  useEffect(() => {
    if (!focusOnChange.current) return;
    focusOnChange.current = false;
    refs.current.get(value)?.focus();
  }, [value]);

  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    const index = items.findIndex((item) => item.id === value);
    const last = items.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft'
          ? index <= 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    focusOnChange.current = true;
    onChange(items[next]!.id);
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        'relative flex max-w-full gap-1 overflow-x-auto scrollbar-none',
        tone === 'soft' && 'rounded-control bg-ink/5 p-1',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(node) => {
              if (node) refs.current.set(item.id, node);
              else refs.current.delete(item.id);
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={onKeyDown}
            className={cn(
              'relative inline-flex h-11 shrink-0 items-center gap-2 rounded-control px-4 text-label transition-colors duration-[var(--t-fast)]',
              active
                ? tone === 'pill'
                  ? 'text-on-primary'
                  : 'text-ink'
                : 'text-muted hover:text-ink',
            )}
          >
            {active ? (
              <motion.span
                data-pill
                layoutId={pillId}
                transition={TIDAL_SPRING}
                aria-hidden="true"
                className={cn(
                  'absolute inset-0 -z-0 rounded-control',
                  tone === 'pill' ? 'bg-action-bg' : 'bg-surface shadow-1',
                )}
              />
            ) : null}
            <span className="relative">{item.label}</span>
            {typeof item.count === 'number' ? (
              <span
                className={cn(
                  'relative min-w-5 rounded-full px-1.5 text-center text-caption tabular',
                  active && tone === 'pill'
                    ? 'bg-primary-press text-on-primary'
                    : 'bg-primary-soft text-primary',
                )}
              >
                {localizeDigits(item.count, lang)}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export interface TabLinkItem<T extends string = string> extends TabItem<T> {
  href: string;
}

/**
 * The same control for URL-driven views (for example `/trips?tab=`): links with the current one
 * marked, the pill sliding between them, and the progress line while the next view loads.
 */
export function TabLinks<T extends string>({
  label,
  items,
  value,
  className,
}: {
  label: string;
  items: readonly TabLinkItem<T>[];
  value: T;
  className?: string;
}) {
  const pillId = useId();
  const { lang } = useLanguage();
  return (
    <nav
      aria-label={label}
      className={cn('flex max-w-full gap-1 overflow-x-auto scrollbar-none', className)}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <NavLink
            key={item.id}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative inline-flex h-11 shrink-0 items-center gap-2 rounded-control px-4 text-label transition-colors duration-[var(--t-fast)]',
              active ? 'text-on-primary' : 'text-muted hover:text-ink',
            )}
          >
            {active ? (
              <motion.span
                data-pill
                layoutId={pillId}
                transition={TIDAL_SPRING}
                aria-hidden="true"
                className="absolute inset-0 rounded-control bg-action-bg"
              />
            ) : null}
            <span className="relative">{item.label}</span>
            {typeof item.count === 'number' && item.count > 0 ? (
              <span
                className={cn(
                  'relative min-w-5 rounded-full px-1.5 text-center text-caption tabular',
                  active ? 'bg-primary-press text-on-primary' : 'bg-primary-soft text-primary',
                )}
              >
                {localizeDigits(item.count, lang)}
              </span>
            ) : null}
          </NavLink>
        );
      })}
    </nav>
  );
}
