'use client';

import { useState } from 'react';
import { Search } from '@/components/ui/icons';
import { Sheet } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { NavLink, useNavigate } from '@/components/ui/progress-line';
import { useLanguage } from '@/components/patterns/language';
import { getLiveServices } from '@/lib/services';

/** The top bar's search (design.md §5.1): a query field plus service-type suggestions. */
export function SearchSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, m, t } = useLanguage();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    if (!q) return;
    navigate.push(`/search?q=${encodeURIComponent(q)}`);
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={m('nav.search')}>
      <form role="search" onSubmit={submit} className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">
            {t('Search places and listings', 'স্থান ও তালিকা খুঁজুন')}
          </span>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Places, stays, food…', 'স্থান, থাকা, খাবার…')}
            className="h-12 w-full rounded-button bg-surface pl-12 pr-4 text-body text-ink ring-1 ring-line outline-none focus:ring-2 focus:ring-primary"
          />
        </label>
        <Button type="submit" pending={navigate.pending}>
          {m('nav.search')}
        </Button>
      </form>
      <p className="mb-2 mt-5 text-caption text-muted">
        {t('Browse by service', 'সেবা অনুযায়ী দেখুন')}
      </p>
      <ul className="flex flex-wrap gap-2">
        {getLiveServices().map((service) => (
          <li key={service.key}>
            <NavLink
              href={`/search?q=${encodeURIComponent(service.label)}`}
              onClick={onClose}
              className="inline-flex h-11 items-center rounded-full bg-surface px-4 text-label text-ink ring-1 ring-line transition-colors hover:bg-surface-alt"
            >
              {lang === 'bn' ? service.labelBn : service.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
