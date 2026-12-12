'use client';

import { useMemo, useRef, useState, type MouseEvent } from 'react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import {
  AlertTriangle,
  Anchor,
  ArrowRight,
  Building2,
  CalendarDays,
  Compass,
  MapPin,
  Mountain,
  Search,
  Sun,
  Waves,
  X,
} from '@/components/ui/icons';
import { NavLink, useNavigate } from '@/components/ui/progress-line';
import { buttonClass } from '@/components/ui/button';
import districtData from '@/lib/bangladesh-districts.json';
import {
  MAP_VIEWBOX,
  mergeMapDestinations,
  type DestinationCategory,
  type MapDestination,
} from '@/lib/bangladesh-destinations';
import { placeHero } from '@/lib/place-media';
import { cn } from '@/lib/cn';

type Lang = 'en' | 'bn';
type StatusFilter = 'all' | 'live';

const VIEWBOX_W = 448;
const VIEWBOX_H = 632;
const VIEWBOX_MIN_X = -10;
const VIEWBOX_MIN_Y = -10;

function CategoryIcon({
  category,
  className = 'size-5',
}: {
  category: DestinationCategory;
  className?: string;
}) {
  switch (category) {
    case 'coast':
      return <Sun aria-hidden className={className} />;
    case 'hills':
    case 'tea':
      return <Mountain aria-hidden className={className} />;
    case 'river':
      return <Waves aria-hidden className={className} />;
    case 'forest':
      return <Compass aria-hidden className={className} />;
    case 'heritage':
    case 'city':
      return <Building2 aria-hidden className={className} />;
    default:
      return <Anchor aria-hidden className={className} />;
  }
}

function isPlainLeftClick(event: MouseEvent<Element>): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

function serviceSummary(item: MapDestination, lang: Lang): string[] {
  if (!item.live) return [];
  const out: string[] = [];
  if (item.live.services.stay > 0) {
    out.push(
      lang === 'bn' ? `${item.live.services.stay}টি থাকা` : `${item.live.services.stay} stays`,
    );
  }
  if (item.live.services.food > 0) {
    out.push(
      lang === 'bn' ? `${item.live.services.food}টি খাবার` : `${item.live.services.food} dining`,
    );
  }
  if (item.live.services.sunbeds > 0) {
    out.push(
      lang === 'bn'
        ? `${item.live.services.sunbeds}টি সানবেড`
        : `${item.live.services.sunbeds} beach points`,
    );
  }
  return out;
}

function MapPreviewCard({
  item,
  lang,
  onResetFilters,
}: {
  item: MapDestination | null;
  lang: Lang;
  onResetFilters: () => void;
}) {
  if (!item) {
    return (
      <div
        data-testid="map-destination-preview"
        className="flex flex-col items-start justify-center gap-3 rounded-lg bg-surface p-6 text-left shadow-1 ring-1 ring-line"
      >
        <span className="grid size-11 place-items-center rounded-md bg-surface-alt text-muted">
          <MapPin aria-hidden className="size-5" />
        </span>
        <div>
          <h3 className="text-title text-ink">
            {lang === 'bn' ? 'কোনো গন্তব্য পাওয়া যায়নি' : 'No destinations match'}
          </h3>
          <p className="mt-1 text-body-sm text-muted">
            {lang === 'bn'
              ? 'অন্য বিভাগ বা অনুসন্ধান শব্দ দিয়ে চেষ্টা করুন।'
              : 'Try another search term or switch back to all divisions.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onResetFilters}
          className={cn(buttonClass('secondary'), 'min-h-11')}
        >
          {lang === 'bn' ? 'ফিল্টার রিসেট করুন' : 'Reset filters'}
        </button>
      </div>
    );
  }

  const isLive = item.status === 'live';
  const division = districtData.divisions.find((d) => d.id === item.divisionId);
  const primaryName = lang === 'bn' ? item.nameBn : item.name;
  const secondaryName = lang === 'bn' ? item.name : item.nameBn;
  const districtLabel = lang === 'bn' ? item.districtBn : item.district;
  const divisionLabel = lang === 'bn' ? division?.bn : division?.name;
  const tagline = lang === 'bn' ? item.taglineBn : item.tagline;
  const highlights = lang === 'bn' ? item.highlightsBn : item.highlights;
  const season = lang === 'bn' ? item.bestSeasonBn : item.bestSeason;
  const photoSrc = item.live ? placeHero(item.live) : item.photo;
  const services = serviceSummary(item, lang);

  return (
    <aside
      data-testid="map-destination-preview"
      className="overflow-hidden rounded-lg bg-surface shadow-1 ring-1 ring-line"
    >
      {photoSrc ? (
        <div className="relative aspect-[16/10] overflow-hidden bg-surface-alt">
          {/* eslint-disable-next-line @next/next/no-img-element -- local or API destination photo */}
          <img
            src={photoSrc}
            alt={primaryName}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/50 to-transparent"
          />
          <span
            className={cn(
              'absolute left-3 top-3 inline-flex items-center rounded-full px-3 py-1 text-caption font-semibold',
              isLive ? 'bg-ok-soft text-ok' : 'bg-surface text-muted ring-1 ring-line',
            )}
          >
            {isLive
              ? lang === 'bn'
                ? 'এখনই বুক করা যাবে'
                : 'Bookable now'
              : lang === 'bn'
                ? 'শীঘ্রই কোস্টলাইনে আসছে'
                : 'Coming soon to Coastline'}
          </span>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 border-b border-line bg-primary-soft/50 px-5 py-4">
          <span className="inline-flex items-center gap-2 text-caption font-semibold text-primary">
            <CategoryIcon category={item.category} className="size-5" />
            {divisionLabel ?? districtLabel}
          </span>
          <span
            className={cn(
              'inline-flex items-center rounded-full px-3 py-1 text-caption font-semibold',
              isLive ? 'bg-ok-soft text-ok' : 'bg-surface text-muted ring-1 ring-line',
            )}
          >
            {isLive
              ? lang === 'bn'
                ? 'এখনই বুক করা যাবে'
                : 'Bookable now'
              : lang === 'bn'
                ? 'শীঘ্রই কোস্টলাইনে আসছে'
                : 'Coming soon to Coastline'}
          </span>
        </div>
      )}

      <div className="space-y-4 p-5">
        <div>
          <p className="text-caption font-semibold text-muted">
            {districtLabel}
            {divisionLabel && divisionLabel !== districtLabel ? ` · ${divisionLabel}` : ''}
          </p>
          <h3 className="mt-1 text-xl font-bold leading-snug text-ink">{primaryName}</h3>
          {secondaryName && secondaryName !== primaryName ? (
            <p className="text-body-sm text-muted">{secondaryName}</p>
          ) : null}
          <p className="mt-2 text-body-sm leading-relaxed text-ink/90">{tagline}</p>
        </div>

        <ul
          className="flex flex-wrap gap-1.5"
          aria-label={lang === 'bn' ? 'প্রধান আকর্ষণ' : 'Highlights'}
        >
          {highlights.slice(0, 3).map((spot) => (
            <li
              key={spot}
              className="rounded-full bg-surface-alt px-2.5 py-1 text-caption font-medium text-ink ring-1 ring-line"
            >
              {spot}
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-body-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays aria-hidden className="size-4 text-primary" />
            <span>
              {lang === 'bn' ? 'সেরা সময়:' : 'Best:'}{' '}
              <strong className="font-semibold text-ink">{season}</strong>
            </span>
          </span>
          {isLive && item.live ? (
            <span>
              {item.live.spotCount}{' '}
              {lang === 'bn' ? 'টি স্পট' : item.live.spotCount === 1 ? 'spot' : 'spots'}
              {services.length ? ` · ${services.join(', ')}` : ''}
            </span>
          ) : null}
        </div>

        {isLive && item.live?.topAlert ? (
          <div className="flex items-start gap-2 rounded-md bg-warn-soft px-3 py-2 text-caption text-warn">
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{item.live.topAlert.title}</span>
          </div>
        ) : null}

        {isLive ? (
          <NavLink
            href={`/d/${item.slug}`}
            veil
            className={cn(buttonClass('primary'), 'min-h-11 w-full justify-between')}
          >
            <span>{lang === 'bn' ? `${primaryName} ঘুরে দেখুন` : `Explore ${primaryName}`}</span>
            <ArrowRight aria-hidden className="size-4" />
          </NavLink>
        ) : (
          <div className="space-y-2.5">
            <p className="text-caption text-muted">
              {lang === 'bn'
                ? 'এই গন্তব্যের বুকিং সেবা এখনো কোস্টলাইনে যুক্ত হয়নি।'
                : 'Bookings for this destination are not live on Coastline yet.'}
            </p>
            <NavLink
              href="/plan"
              className={cn(buttonClass('secondary'), 'min-h-11 w-full justify-between')}
            >
              <span>{lang === 'bn' ? 'এখানে রুট প্ল্যান করুন' : 'Plan a route here'}</span>
              <ArrowRight aria-hidden className="size-4" />
            </NavLink>
          </div>
        )}
      </div>
    </aside>
  );
}

/**
 * Interactive Bangladesh tourist destination map (v3 light tokens).
 * Combines the 64-district SVG map with a curated 22-destination catalog and live backend
 * destinations so visitors can filter, hover/tap to preview, and jump straight to any live hub.
 */
export function BangladeshDestinationMap({
  destinations,
  lang,
}: {
  destinations: DestinationSummaryDto[];
  lang: Lang;
}) {
  const navigate = useNavigate();
  const lastPointerTypeRef = useRef<string>('mouse');

  const allItems = useMemo(() => mergeMapDestinations(destinations), [destinations]);
  const liveCount = useMemo(
    () => allItems.filter((item) => item.status === 'live').length,
    [allItems],
  );

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [divisionFilter, setDivisionFilter] = useState<string>('all');
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(() => {
    const firstLive = allItems.find((item) => item.status === 'live');
    return firstLive?.slug ?? allItems[0]?.slug ?? null;
  });

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      if (statusFilter === 'live' && item.status !== 'live') return false;
      if (divisionFilter !== 'all' && item.divisionId !== divisionFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.nameBn.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.districtBn.toLowerCase().includes(q) ||
        item.highlights.some((h) => h.toLowerCase().includes(q)) ||
        item.highlightsBn.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [allItems, statusFilter, divisionFilter, query]);

  const itemsByDistrict = new Map<string, MapDestination[]>();
  for (const item of filteredItems) {
    const items = itemsByDistrict.get(item.districtSlug);
    if (items) items.push(item);
    else itemsByDistrict.set(item.districtSlug, [item]);
  }

  const hoveredItem = useMemo(
    () => (hoveredSlug ? (filteredItems.find((d) => d.slug === hoveredSlug) ?? null) : null),
    [filteredItems, hoveredSlug],
  );

  const activePreview = useMemo(() => {
    if (hoveredItem) return hoveredItem;
    if (selectedSlug) {
      const found = filteredItems.find((d) => d.slug === selectedSlug);
      if (found) return found;
    }
    return filteredItems.find((d) => d.status === 'live') ?? filteredItems[0] ?? null;
  }, [hoveredItem, selectedSlug, filteredItems]);

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('all');
    setDivisionFilter('all');
  };

  const hoveredDistrict = districtData.districts.find((d) => d.slug === hoveredItem?.districtSlug);
  const previewDistrictItems = activePreview
    ? itemsByDistrict.get(activePreview.districtSlug)
    : undefined;
  const tooltipLeftPct = hoveredDistrict
    ? Math.max(18, Math.min(82, ((hoveredDistrict.cx - VIEWBOX_MIN_X) / VIEWBOX_W) * 100))
    : 50;
  const tooltipTopPct = hoveredDistrict
    ? Math.max(10, ((hoveredDistrict.cy - VIEWBOX_MIN_Y) / VIEWBOX_H) * 100)
    : 50;
  const hoveredDivision = hoveredItem
    ? districtData.divisions.find((d) => d.id === hoveredItem.divisionId)
    : null;

  return (
    <div className="space-y-5">
      {/* Compact filter bar */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <label htmlFor="bd-map-search" className="sr-only">
              {lang === 'bn' ? 'গন্তব্য খুঁজুন' : 'Search destinations'}
            </label>
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              id="bd-map-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'গন্তব্য বা জেলা খুঁজুন…' : 'Search spot or district…'}
              className="min-h-11 w-full rounded-control bg-surface-alt pl-10 pr-9 text-body-sm text-ink ring-1 ring-line transition-colors placeholder:text-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={lang === 'bn' ? 'অনুসন্ধান মুছুন' : 'Clear search'}
                className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"
              >
                <X aria-hidden className="size-4" />
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label={lang === 'bn' ? 'গন্তব্যের অবস্থা' : 'Destination availability'}
            className="inline-flex w-fit rounded-control bg-surface-alt p-1 ring-1 ring-line"
          >
            <button
              type="button"
              aria-pressed={statusFilter === 'all'}
              onClick={() => setStatusFilter('all')}
              className={cn(
                'min-h-11 rounded-[10px] px-3.5 text-body-sm font-semibold transition-colors',
                statusFilter === 'all'
                  ? 'bg-action-bg text-action-fg shadow-1'
                  : 'text-muted hover:text-ink',
              )}
            >
              {lang === 'bn' ? `সব (${allItems.length})` : `All (${allItems.length})`}
            </button>
            <button
              type="button"
              aria-pressed={statusFilter === 'live'}
              onClick={() => setStatusFilter('live')}
              className={cn(
                'min-h-11 rounded-[10px] px-3.5 text-body-sm font-semibold transition-colors',
                statusFilter === 'live'
                  ? 'bg-action-bg text-action-fg shadow-1'
                  : 'text-muted hover:text-ink',
              )}
            >
              {lang === 'bn' ? `এখনই বুক করা যাবে (${liveCount})` : `Bookable now (${liveCount})`}
            </button>
          </div>
        </div>

        {/* Division pills */}
        <div
          role="group"
          aria-label={lang === 'bn' ? 'বিভাগ অনুযায়ী ফিল্টার' : 'Filter by division'}
          className="-mx-2 flex gap-3 overflow-x-auto scroll-px-2 p-2 scrollbar-none"
          onFocus={(event) => {
            if (event.target.matches(':focus-visible')) {
              event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
          }}
        >
          <button
            type="button"
            aria-pressed={divisionFilter === 'all'}
            onClick={() => setDivisionFilter('all')}
            className={cn(
              'min-h-11 shrink-0 rounded-full px-3.5 text-caption font-semibold ring-1 transition-colors',
              divisionFilter === 'all'
                ? 'bg-primary-soft text-primary ring-primary/40'
                : 'bg-surface text-muted ring-line hover:text-ink',
            )}
          >
            {lang === 'bn' ? 'সব বিভাগ' : 'All divisions'}
          </button>
          {districtData.divisions.map((div) => (
            <button
              key={div.id}
              type="button"
              aria-pressed={divisionFilter === div.id}
              onClick={() => setDivisionFilter(div.id)}
              className={cn(
                'min-h-11 shrink-0 rounded-full px-3.5 text-caption font-semibold ring-1 transition-colors',
                divisionFilter === div.id
                  ? 'bg-primary-soft text-primary ring-primary/40'
                  : 'bg-surface text-muted ring-line hover:text-ink',
              )}
            >
              {lang === 'bn' ? div.bn : div.name}
            </button>
          ))}
        </div>
      </div>

      {/* 2-column map + preview card */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_360px]">
        <div className="rounded-lg bg-surface-alt/70 p-3 ring-1 ring-line sm:p-5">
          <div className="relative mx-auto w-full max-w-[440px]">
            <svg
              viewBox={MAP_VIEWBOX}
              className="block h-auto w-full select-none"
              role="group"
              aria-label={
                lang === 'bn'
                  ? 'বাংলাদেশের পর্যটন গন্তব্যের ম্যাপ'
                  : 'Tourist destinations map of Bangladesh'
              }
            >
              {districtData.districts.map((district) => {
                const items = itemsByDistrict.get(district.slug);
                const bookable = items?.find((item) => item.status === 'live');
                const item =
                  items?.find((item) => item.slug === selectedSlug) ?? bookable ?? items?.[0];
                const isActive = activePreview?.districtSlug === district.slug;
                const inSelectedDivision = divisionFilter === district.div;
                const path = (
                  <path
                    d={district.d}
                    className={cn(
                      'transition-colors motion-reduce:transition-none',
                      bookable && (isActive ? 'fill-primary-press' : 'fill-primary'),
                      item &&
                        !bookable &&
                        (isActive ? 'fill-primary-soft' : 'fill-primary-soft/75'),
                      !item && (inSelectedDivision ? 'fill-surface-alt' : 'fill-surface'),
                    )}
                    stroke={item && !bookable ? 'var(--primary)' : 'var(--line)'}
                    strokeWidth={item && isActive ? 1.8 : 0.9}
                    strokeLinejoin="round"
                  />
                );
                if (!item) return <g key={district.id}>{path}</g>;

                const shared = (items?.length ?? 0) > 1;
                const displayName = lang === 'bn' ? item.nameBn : item.name;
                const label = shared ? (lang === 'bn' ? district.bn : district.name) : displayName;
                const handlers = {
                  className:
                    'cursor-pointer outline-none focus-visible:[&>path]:stroke-[3] focus-visible:[&>path]:stroke-ink',
                  onMouseEnter: () => setHoveredSlug(item.slug),
                  onMouseLeave: () => setHoveredSlug(null),
                  onFocus: () => setHoveredSlug(item.slug),
                  onBlur: () => setHoveredSlug(null),
                };

                if (item.status === 'live' && !shared) {
                  const href = '/d/' + item.slug;
                  return (
                    <a
                      key={district.id}
                      href={href}
                      aria-label={lang === 'bn' ? displayName + ' দেখুন' : 'Explore ' + displayName}
                      {...handlers}
                      onPointerDown={(event) => {
                        lastPointerTypeRef.current = event.pointerType || 'mouse';
                      }}
                      onTouchStart={() => {
                        lastPointerTypeRef.current = 'touch';
                      }}
                      onClick={(event) => {
                        if (!isPlainLeftClick(event)) return;
                        event.preventDefault();
                        setSelectedSlug(item.slug);
                        if (lastPointerTypeRef.current !== 'touch') navigate.push(href);
                        lastPointerTypeRef.current = 'mouse';
                      }}
                    >
                      <title>{displayName}</title>
                      {path}
                    </a>
                  );
                }

                return (
                  <g
                    key={district.id}
                    role="button"
                    tabIndex={0}
                    aria-label={lang === 'bn' ? label + ' দেখুন' : 'Preview ' + label}
                    {...handlers}
                    onClick={() => setSelectedSlug(item.slug)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSelectedSlug(item.slug);
                      }
                    }}
                  >
                    <title>{label}</title>
                    {path}
                  </g>
                );
              })}

              {/* 8 division borders */}
              {districtData.divisions.map((div) => {
                const isDivActive =
                  divisionFilter === div.id || activePreview?.divisionId === div.id;
                return (
                  <path
                    key={div.id}
                    d={div.d}
                    fill="none"
                    stroke={isDivActive ? 'var(--primary)' : 'var(--muted)'}
                    strokeOpacity={isDivActive ? 0.75 : 0.3}
                    strokeWidth={isDivActive ? 2.2 : 1.2}
                    strokeLinejoin="round"
                    className="pointer-events-none transition-colors motion-reduce:transition-none"
                  />
                );
              })}
            </svg>

            {/* Floating glass tooltip (glass only on floating layers) */}
            {hoveredItem ? (
              <div
                data-map-tooltip
                className="glass pointer-events-none absolute z-10 min-w-[168px] max-w-[220px] -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-md px-3 py-2 text-left shadow-2 ring-1 ring-line"
                style={{
                  left: `${tooltipLeftPct}%`,
                  top: `${tooltipTopPct}%`,
                }}
              >
                <strong className="block truncate text-body-sm font-bold text-ink">
                  {lang === 'bn' ? hoveredItem.nameBn : hoveredItem.name}
                </strong>
                <span className="block truncate text-caption text-muted">
                  {lang === 'bn' ? hoveredItem.districtBn : hoveredItem.district}
                  {hoveredDivision
                    ? ` · ${lang === 'bn' ? hoveredDivision.bn : hoveredDivision.name}`
                    : ''}
                </span>
                <span
                  className={cn(
                    'mt-0.5 block text-caption font-semibold',
                    hoveredItem.status === 'live' ? 'text-primary' : 'text-muted',
                  )}
                >
                  {previewDistrictItems && previewDistrictItems.length > 1
                    ? lang === 'bn'
                      ? 'গন্তব্য বেছে নিন →'
                      : 'Choose a destination →'
                    : hoveredItem.status === 'live'
                      ? lang === 'bn'
                        ? 'ক্লিক করে দেখুন →'
                        : 'Click to explore →'
                      : lang === 'bn'
                        ? 'শীঘ্রই আসছে'
                        : 'Coming soon'}
                </span>
              </div>
            ) : null}
          </div>

          {/* Map legend */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-3 text-caption text-muted">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-3 rounded-xs bg-primary" />
                {lang === 'bn' ? 'এখনই বুক করা যাবে' : 'Bookable now'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-3 rounded-xs border border-primary bg-primary-soft"
                />
                {lang === 'bn' ? 'শীঘ্রই আসছে' : 'Coming soon'}
              </span>
            </div>
            <span>
              {lang === 'bn'
                ? `${filteredItems.length}টি গন্তব্য দেখানো হচ্ছে`
                : `Showing ${filteredItems.length} destinations`}
            </span>
          </div>
        </div>

        <div>
          <MapPreviewCard item={activePreview} lang={lang} onResetFilters={resetFilters} />
          {previewDistrictItems && previewDistrictItems.length > 1 ? (
            <div
              role="group"
              aria-label={lang === 'bn' ? 'এই জেলার গন্তব্য' : 'Destinations in this district'}
              className="mt-3 flex flex-wrap gap-2"
            >
              {previewDistrictItems.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  aria-pressed={activePreview?.slug === item.slug}
                  onClick={() => {
                    setHoveredSlug(null);
                    setSelectedSlug(item.slug);
                  }}
                  className={cn(
                    'min-h-11 rounded-control px-3 text-label ring-1 ring-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                    activePreview?.slug === item.slug
                      ? 'bg-primary text-action-fg'
                      : 'bg-surface text-ink hover:bg-primary-soft',
                  )}
                >
                  {lang === 'bn' ? item.nameBn : item.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
