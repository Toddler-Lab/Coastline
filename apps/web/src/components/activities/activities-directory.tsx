'use client';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Search, X } from '@/components/ui/icons';
import type { ListingDetailDto, ListingSummaryDto, ListingType } from '@coastline/api-contracts';
import {
  ACTIVITY_CATEGORY_META,
  listingSummaryToActivityItem,
  type ActivityCategory,
  type ActivityItem,
} from '@/lib/activities-data';
import { clientApi } from '@/lib/api';
import { SERVICES } from '@/lib/services';
import { cn } from '@/lib/cn';
import { ActivityCard } from './activity-card';
import { ActivityBookingPanel } from './activity-booking-sheet';

const CATEGORIES: Array<{ key: 'all' | ActivityCategory; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'tours', label: ACTIVITY_CATEGORY_META.tours.label },
  { key: 'rides', label: ACTIVITY_CATEGORY_META.rides.label },
  { key: 'boats', label: ACTIVITY_CATEGORY_META.boats.label },
  { key: 'tickets', label: ACTIVITY_CATEGORY_META.tickets.label },
];

const OFFERING_TYPES = new Set<ListingType>(['ACTIVITY', 'BOAT', 'TOUR', 'TICKET', 'RIDE']);

export function ActivitiesDirectory() {
  const bookingCopy = useBookingCopy();
  const [liveItems, setLiveItems] = useState<ActivityItem[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const DESTINATIONS = [
    { slug: 'all', label: bookingCopy('All destinations') },
    ...Array.from(
      new Map(
        (liveItems ?? []).map((i) => [
          i.destinationSlug,
          { slug: i.destinationSlug, label: i.destinationName },
        ]),
      ).values(),
    ),
  ];
  const [destFilter, setDestFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<'all' | ActivityCategory>('all');
  const [query, setQuery] = useState('');
  const [quickBookItem, setQuickBookItem] = useState<ActivityItem | null>(null);
  const [quickBookDetail, setQuickBookDetail] = useState<ListingDetailDto | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let cancelled = false;
    clientApi<ListingSummaryDto[]>('/listings?limit=100')
      .then((rows) => {
        if (cancelled) return;
        const mapped = rows
          .filter((r) => OFFERING_TYPES.has(r.type) && r.attributes.ridePackage !== true)
          .map(listingSummaryToActivityItem);
        setLiveItems(mapped);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
          setLiveItems([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (quickBookItem) {
      if (!dialog.open) dialog.showModal();
      let cancelled = false;
      setQuickBookDetail(null);
      clientApi<ListingDetailDto>(`/listings/${encodeURIComponent(quickBookItem.slug)}`)
        .then((detail) => {
          if (!cancelled) setQuickBookDetail(detail);
        })
        .catch(() => {
          if (!cancelled) setQuickBookDetail(null);
        });
      return () => {
        cancelled = true;
      };
    } else if (dialog.open) {
      dialog.close();
      setQuickBookDetail(null);
    }
  }, [quickBookItem]);

  const filtered = useMemo(() => {
    const source = liveItems ?? [];
    const q = query.trim().toLowerCase();
    return source.filter((item) => {
      if (destFilter !== 'all' && item.destinationSlug !== destFilter) return false;
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.spotName.toLowerCase().includes(q) ||
        item.destinationName.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [liveItems, destFilter, catFilter, query]);

  return (
    <div className="page py-8 pb-24 space-y-8">
      {loadError && (
        <p role="alert" className="text-danger">
          {bookingCopy('Could not load activities. Please refresh to try again.')}
        </p>
      )}
      {liveItems === null && (
        <p role="status" className="text-muted">
          {bookingCopy('Loading activities…')}
        </p>
      )}
      {/* Header */}
      <header className="bg-surface shadow-2 ring-1 ring-line rounded-3xl p-6 md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
              <Compass className="size-3.5" />
              {bookingCopy('Spot Activities & Experiences')}
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-fg md:text-4xl">
              {bookingCopy('Parasailing, Marine Drive rides, boats & entry passes')}
            </h1>
            <p className="text-sm leading-relaxed text-muted">
              {bookingCopy(
                'Pick a destination and spot, choose your time slot or departure, and reserve in seconds.',
              )}
            </p>
          </div>

          {/* Search input */}
          <div className="relative w-full md:w-80">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={bookingCopy('Search parasailing, jeep, boat...')}
              aria-label={bookingCopy('Search activities')}
              className="h-11 w-full rounded-2xl border border-line bg-surface/80 pl-10 pr-4 text-sm text-fg placeholder:text-muted/75 focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {/* Filter Bars */}
        <div className="mt-6 flex flex-col gap-3 border-t border-line/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={bookingCopy('Filter by destination')}
          >
            {DESTINATIONS.map((d) => {
              const active = destFilter === d.slug;
              return (
                <button
                  key={d.slug}
                  type="button"
                  onClick={() => setDestFilter(d.slug)}
                  className={cn(
                    'min-h-9 rounded-full px-3.5 text-xs font-semibold transition-all duration-200 active:scale-95',
                    active
                      ? 'bg-action-bg text-action-fg shadow-sm'
                      : 'bg-surface-alt text-muted hover:border-primary/40 hover:text-fg',
                  )}
                >
                  {bookingCopy(d.label)}
                </button>
              );
            })}
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={bookingCopy('Filter by category')}
          >
            {CATEGORIES.map((c) => {
              const active = catFilter === c.key;
              const Icon =
                c.key === 'all'
                  ? null
                  : SERVICES[c.key === 'rides' ? 'rides' : 'things-to-do'].icon;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCatFilter(c.key)}
                  className={cn(
                    'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all duration-200 active:scale-95',
                    active
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-line bg-surface/50 text-muted hover:border-primary/40 hover:text-fg',
                  )}
                >
                  {Icon ? <Icon aria-hidden className="size-3.5" /> : null}
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Results count */}
      <div className="flex items-center justify-between px-1">
        <p className="text-xs font-medium text-muted">
          {bookingCopy('Showing')}{' '}
          <span className="tabular font-bold text-fg">{filtered.length}</span>{' '}
          {filtered.length === 1 ? 'activity' : 'activities'}
        </p>
        {(destFilter !== 'all' || catFilter !== 'all' || query) && (
          <button
            type="button"
            onClick={() => {
              setDestFilter('all');
              setCatFilter('all');
              setQuery('');
            }}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {bookingCopy('Reset filters')}
          </button>
        )}
      </div>

      {/* Grid */}
      {filtered.length > 0 ? (
        <ul
          key={`${destFilter}-${catFilter}-${query}`}
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {filtered.map((item, idx) => (
            <li key={item.slug}>
              <ActivityCard
                activity={item}
                index={idx}
                onQuickBook={(act) => setQuickBookItem(act)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="bg-surface shadow-1 ring-1 ring-line rounded-3xl p-10 text-center">
          <p className="text-base font-bold text-fg">{bookingCopy('No matching activities')}</p>
          <p className="mt-1 text-xs text-muted">
            {bookingCopy('Try switching destination or clearing your search.')}
          </p>
        </div>
      )}

      {/* Quick-Book Native Modal Dialog */}
      <dialog
        ref={dialogRef}
        onClose={() => setQuickBookItem(null)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setQuickBookItem(null);
        }}
        className="m-auto w-[min(94vw,480px)] rounded-3xl border border-line bg-surface p-0 text-fg shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        {quickBookItem ? (
          <div className="p-5 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <p className="text-xs font-semibold text-primary">
                  {quickBookItem.destinationName} · {quickBookItem.spotName}
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-fg">{quickBookItem.title}</h2>
              </div>
              <button
                type="button"
                aria-label={bookingCopy('Close booking dialog')}
                onClick={() => setQuickBookItem(null)}
                className="grid size-9 flex-none place-items-center rounded-full border border-line bg-surface-alt text-muted transition-colors hover:text-fg"
              >
                <X className="size-4" />
              </button>
            </div>
            <ActivityBookingPanel
              activity={quickBookItem}
              liveListing={quickBookDetail}
              onDone={() => setQuickBookItem(null)}
            />
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
