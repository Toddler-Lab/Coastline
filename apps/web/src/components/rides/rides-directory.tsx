'use client';
import { useSession } from '@/components/patterns/session';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Car, Check, Clock, LockKeyhole, MapPin, Search, Star, Users } from '@/components/ui/icons';
import {
  PRICE_UNIT_LABELS,
  VEHICLE_CLASSES,
  VEHICLE_META_MAP,
  formatBdtMinor,
  type RidePackage,
  type RidePriceUnit,
  type VehicleType,
} from '@/lib/rides-data';
import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback-states';
import { Photo } from '@/components/patterns/spot-hub-sections';
import { RideBookingSheet } from './ride-booking-sheet';
import { RideCustomBids } from './ride-custom-bids';
import { listRidePackages } from '@/lib/rides-api';
import { RideOffers } from './ride-offers';
import { VehicleIcon } from './vehicle-icon';

const DRIVER_FILTERS = [
  { key: 'all', label: 'All driver modes' },
  { key: 'driver', label: 'With driver' },
  { key: 'self', label: 'Self-drive' },
] as const;

const UNIT_FILTERS: Array<{ key: 'all' | RidePriceUnit; label: string }> = [
  { key: 'all', label: 'All fare types' },
  { key: 'PER_TRIP', label: 'Per Trip' },
  { key: 'PER_HOUR', label: 'Per Hour' },
  { key: 'FULL_DAY', label: 'Full Day' },
  { key: 'PER_SEAT', label: 'Per Seat' },
];

type TabMode = 'fixed' | 'custom';

export function RidesDirectory({
  initialPackageSlug,
  initialDestination = 'all',
  destination,
  spotSlug,
  initialRouteCode,
  embeddedInShell = false,
}: {
  initialPackageSlug?: string;
  initialDestination?: 'all' | 'coxs-bazar' | 'sylhet' | 'rangamati';
  destination?: { slug: string; name: string; accent?: string };
  spotSlug?: string;
  initialRouteCode?: string;
  embeddedInShell?: boolean;
} = {}) {
  const bookingCopy = useBookingCopy();
  const { user } = useSession();
  const [packages, setPackages] = useState<RidePackage[]>([]);
  const [packageError, setPackageError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [offerReload, setOfferReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setPackageError(false);
    listRidePackages()
      .then((rows) => {
        if (active) setPackages(rows);
      })
      .catch(() => {
        if (active) setPackageError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload]);
  const DESTINATIONS = [
    { slug: 'all', label: bookingCopy('All destinations') },
    ...new Map(
      packages.map((p) => [
        p.destinationSlug,
        { slug: p.destinationSlug, label: p.destinationName },
      ]),
    ).values(),
  ];
  const scopedDestSlug = destination?.slug;
  const [tab, setTab] = useState<TabMode>(initialRouteCode ? 'custom' : 'fixed');
  const [destFilter, setDestFilter] = useState<string>(scopedDestSlug ?? initialDestination);
  const [vehicleFilter, setVehicleFilter] = useState<'all' | VehicleType>('all');
  const [driverFilter, setDriverFilter] = useState<'all' | 'driver' | 'self'>('all');
  const [unitFilter, setUnitFilter] = useState<'all' | RidePriceUnit>('all');
  const [query, setQuery] = useState('');
  const [selectedPkg, setSelectedPkg] = useState<RidePackage | null>(null);
  useEffect(() => {
    if (initialPackageSlug) {
      const found = packages.find((p) => p.slug === initialPackageSlug);
      if (found) setSelectedPkg(found);
    }
  }, [initialPackageSlug, packages]);

  const destPackages = useMemo(
    () =>
      destFilter === 'all'
        ? packages
        : packages.filter((pkg) => pkg.destinationSlug === destFilter),
    [destFilter, packages],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return packages.filter((pkg) => {
      if (destFilter !== 'all' && pkg.destinationSlug !== destFilter) return false;
      if (vehicleFilter !== 'all' && pkg.vehicleType !== vehicleFilter) return false;
      if (driverFilter === 'driver' && !pkg.withDriver) return false;
      if (driverFilter === 'self' && !pkg.selfDriveAvailable) return false;
      if (unitFilter !== 'all' && pkg.priceUnit !== unitFilter) return false;
      if (!q) return true;
      return (
        pkg.title.toLowerCase().includes(q) ||
        pkg.vehicleModel.toLowerCase().includes(q) ||
        pkg.routeOrigin.toLowerCase().includes(q) ||
        pkg.routeDestination.toLowerCase().includes(q) ||
        pkg.destinationName.toLowerCase().includes(q)
      );
    });
  }, [destFilter, vehicleFilter, driverFilter, unitFilter, query, packages]);

  return (
    <div
      className={embeddedInShell ? 'space-y-6' : 'page py-8 pb-24 space-y-8'}
      data-accent={embeddedInShell ? undefined : destination?.accent}
    >
      {!embeddedInShell ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 text-body-sm text-muted">
          <span className="flex flex-wrap items-center gap-1.5">
            <Car aria-hidden className="size-4 text-primary" />
            <span>{bookingCopy('Coastline rides')}</span>
            <span aria-hidden>/</span>
            {destination ? (
              <>
                <Link href={`/d/${destination.slug}`} className="hover:text-fg transition-colors">
                  {destination.name}
                </Link>
                {spotSlug ? (
                  <>
                    <span aria-hidden>/</span>
                    <Link
                      href={`/d/${destination.slug}/s/${spotSlug}`}
                      className="capitalize hover:text-fg transition-colors"
                    >
                      {spotSlug.replace(/-/g, ' ')}
                    </Link>
                  </>
                ) : null}
                <span aria-hidden>/</span>
                <span className="font-semibold text-fg">{bookingCopy('Rides')}</span>
              </>
            ) : (
              <span className="font-semibold text-fg">{bookingCopy('All destinations')}</span>
            )}
          </span>
          <Badge tone="info">{'SANDBOX'}</Badge>
        </div>
      ) : null}

      {/* Header & Fleet Quick-Fare Strip */}
      <header className="bg-surface shadow-2 ring-1 ring-line rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          {!embeddedInShell ? (
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                <Car className="size-3.5" aria-hidden />
                {bookingCopy('Ride Fares & Vehicle Hire')}
              </span>
              <h1 className="text-3xl font-extrabold tracking-tight text-fg md:text-4xl">
                {bookingCopy('Hire bikes, TomToms, cars, Hiace & jeeps with clear fares')}
              </h1>
              <p className="text-sm leading-relaxed text-muted">
                {bookingCopy(
                  'Book fixed-fare routes and hourly packages upfront, or post a custom trip for verified local operators to bid on.',
                )}
              </p>
            </div>
          ) : (
            <p className="text-body-sm text-muted">
              {bookingCopy('Choose a vehicle class below or search routes and operators.')}
            </p>
          )}

          {/* Search input */}
          <div className="relative w-full md:w-80">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (tab !== 'fixed') setTab('fixed');
              }}
              placeholder={bookingCopy('Search Hiace, bike, Inani...')}
              aria-label={bookingCopy('Search vehicles and routes')}
              className="h-11 w-full rounded-2xl border border-line bg-surface/80 pl-10 pr-4 text-sm text-fg placeholder:text-muted/75 focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {/* Vehicle Class Fare Rail */}
        <div
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
          role="group"
          aria-label={bookingCopy('Vehicle classes')}
        >
          <button
            type="button"
            onClick={() => {
              setVehicleFilter('all');
              setTab('fixed');
            }}
            className={cn(
              'flex flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition-all',
              vehicleFilter === 'all'
                ? 'border-primary bg-primary-soft/70 text-fg shadow-sm'
                : 'border-line bg-surface/60 text-muted hover:border-primary/40 hover:text-fg',
            )}
          >
            <span className="text-xs font-bold text-fg">{bookingCopy('All Vehicles')}</span>
            <span className="mt-2 text-[11px] text-muted">
              {destPackages.length} {bookingCopy('fixed-fare options')}
            </span>
          </button>

          {VEHICLE_CLASSES.map((vc) => {
            const active = vehicleFilter === vc.type;
            const classPkgs = destPackages.filter((p) => p.vehicleType === vc.type);
            const minPkg = classPkgs.reduce<RidePackage | null>(
              (best, p) => (!best || p.fareMinor < best.fareMinor ? p : best),
              null,
            );
            const displayMinor = minPkg ? minPkg.fareMinor : null;
            const displayUnit = minPkg
              ? PRICE_UNIT_LABELS[minPkg.priceUnit].toLowerCase()
              : vc.startingUnitLabel;
            return (
              <button
                key={vc.type}
                type="button"
                onClick={() => {
                  setVehicleFilter(active ? 'all' : vc.type);
                  setTab('fixed');
                }}
                className={cn(
                  'flex flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition-all',
                  active
                    ? 'border-primary bg-primary-soft/70 text-fg shadow-sm'
                    : 'border-line bg-surface/60 text-muted hover:border-primary/40 hover:text-fg',
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <VehicleIcon
                    type={vc.type}
                    className={cn('size-4', active ? 'text-primary' : 'text-muted')}
                  />
                  <span className="text-[11px] font-medium text-muted">{vc.seatsLabel}</span>
                </div>
                <div className="mt-2">
                  <p className="text-xs font-bold text-fg">{bookingCopy(vc.label)}</p>
                  <p className="text-[11px] text-primary font-semibold tabular">
                    {bookingCopy('From')}{' '}
                    {displayMinor === null ? '—' : formatBdtMinor(displayMinor, bookingCopy.lang)}{' '}
                    {displayUnit}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mode Switcher Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line/60 pt-5">
          <div className="inline-flex rounded-2xl border border-line bg-surface-alt/70 p-1">
            <button
              type="button"
              onClick={() => setTab('fixed')}
              className={cn(
                'min-h-11 rounded-xl px-4 text-xs font-bold transition-all',
                tab === 'fixed'
                  ? 'bg-action-bg text-action-fg shadow-sm'
                  : 'text-muted hover:text-fg',
              )}
            >
              {bookingCopy('Fixed-Fare Vehicles (')}
              {filtered.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('custom')}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition-all',
                tab === 'custom'
                  ? 'bg-action-bg text-action-fg shadow-sm'
                  : 'text-muted hover:text-fg',
              )}
            >
              <LockKeyhole className="size-3.5" aria-hidden />
              {bookingCopy('Custom Request & Sealed Bids')}
            </button>
          </div>

          {tab === 'fixed' && !destination && (
            <div className="flex flex-wrap items-center gap-2">
              {DESTINATIONS.map((d) => {
                const active = destFilter === d.slug;
                return (
                  <button
                    key={d.slug}
                    type="button"
                    onClick={() => setDestFilter(d.slug)}
                    className={cn(
                      'min-h-9 rounded-full px-3.5 text-xs font-semibold transition-all',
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
          )}
        </div>
      </header>

      {tab === 'custom' ? (
        <RideCustomBids
          key={`custom-bids:${user?.id ?? 'anonymous'}`}
          initialDestination={
            destFilter === 'sylhet' || destFilter === 'rangamati' ? destFilter : 'coxs-bazar'
          }
          initialRouteCode={initialRouteCode}
        />
      ) : (
        <div className="space-y-6">
          {/* Secondary Filters: Driver mode & Pricing unit */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {DRIVER_FILTERS.map((df) => (
                <button
                  key={df.key}
                  type="button"
                  onClick={() => setDriverFilter(df.key)}
                  className={cn(
                    'min-h-8 rounded-full border px-3 text-xs font-semibold transition-colors',
                    driverFilter === df.key
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-line bg-surface text-muted hover:text-fg',
                  )}
                >
                  {bookingCopy(df.label)}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {UNIT_FILTERS.map((uf) => (
                <button
                  key={uf.key}
                  type="button"
                  onClick={() => setUnitFilter(uf.key)}
                  className={cn(
                    'min-h-8 rounded-full border px-3 text-xs font-semibold transition-colors',
                    unitFilter === uf.key
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-line bg-surface text-muted hover:text-fg',
                  )}
                >
                  {bookingCopy(uf.label)}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 && !loading && !packageError ? (
            <EmptyState
              title={bookingCopy('No matching vehicles')}
              body="Try clearing a filter or post a custom ride request so local operators can send sealed bids."
              action={
                <Button onClick={() => setTab('custom')}>
                  {bookingCopy('Post Custom Ride Request')}
                </Button>
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((pkg) => {
                const vMeta = VEHICLE_META_MAP[pkg.vehicleType];
                return (
                  <article
                    key={pkg.id}
                    className="bg-surface shadow-1 ring-1 ring-line group flex h-full flex-col overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-alt">
                      <Photo
                        src={pkg.image}
                        alt={pkg.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute left-3 top-3 inline-flex h-7 items-center gap-1.5 rounded-full bg-glass-strong px-3 text-xs font-semibold text-ink backdrop-blur-md">
                        <VehicleIcon type={pkg.vehicleType} className="size-3.5 text-primary" />
                        {bookingCopy(vMeta.label)}
                      </span>
                      <span className="absolute right-3 top-3 inline-flex h-7 items-center rounded-full bg-glass-strong px-2.5 text-[11px] font-semibold text-ink backdrop-blur-md">
                        {bookingCopy(PRICE_UNIT_LABELS[pkg.priceUnit])}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col gap-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-primary">
                            {pkg.destinationName} · {pkg.vehicleModel}
                          </p>
                          <h2 className="mt-0.5 text-base font-bold leading-snug text-fg">
                            {pkg.title}
                          </h2>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warn/15 px-2 py-0.5 text-xs font-semibold text-warn">
                          <Star className="size-3 fill-current" aria-hidden />
                          <span className="tabular">
                            {pkg.reviewCount
                              ? pkg.rating.toFixed(1)
                              : bookingCopy.lang === 'bn'
                                ? 'নতুন'
                                : 'New'}
                          </span>
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs text-muted">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="size-3.5 shrink-0 text-primary/80" aria-hidden />
                          <span className="truncate">
                            {pkg.routeOrigin} → {pkg.routeDestination}
                          </span>
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="inline-flex items-center gap-1">
                            <Users className="size-3.5 text-primary/80" aria-hidden />
                            {bookingCopy('Up to')} {pkg.seats} {bookingCopy('seats')}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3.5 text-primary/80" aria-hidden />
                            {pkg.durationLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone="neutral">
                          {pkg.selfDriveAvailable
                            ? bookingCopy('Self-drive / Rider')
                            : bookingCopy('With driver')}
                        </Badge>
                        {pkg.acIncluded && <Badge tone="success">{bookingCopy('AC')}</Badge>}
                      </div>

                      <ul className="space-y-1 text-[11px] text-muted">
                        {pkg.highlights.slice(0, 2).map((h) => (
                          <li key={h} className="flex items-start gap-1.5">
                            <Check className="mt-0.5 size-3 shrink-0 text-ok" aria-hidden />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/60 pt-3">
                        <div>
                          <p className="text-lg font-extrabold text-fg tabular">
                            {formatBdtMinor(pkg.fareMinor, bookingCopy.lang)}
                          </p>
                          <p className="text-[11px] text-muted">
                            {bookingCopy(PRICE_UNIT_LABELS[pkg.priceUnit])} · +
                            {formatBdtMinor(pkg.extraHourRateMinor, bookingCopy.lang)}
                            {bookingCopy('/hr')}
                          </p>
                        </div>
                        <Button size="sm" onClick={() => setSelectedPkg(pkg)}>
                          {bookingCopy('Hire Vehicle')}
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {packageError && (
        <p role="alert" className="text-sm text-danger">
          {bookingCopy.lang === 'bn'
            ? 'গাড়ির প্যাকেজ লোড করা যায়নি।'
            : 'Could not load vehicle packages.'}{' '}
          <button className="underline" onClick={() => setReload((r) => r + 1)}>
            {bookingCopy.lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
          </button>
        </p>
      )}
      {loading && (
        <p role="status">
          {bookingCopy.lang === 'bn' ? 'প্যাকেজ লোড হচ্ছে…' : 'Loading packages…'}
        </p>
      )}
      <RideOffers key={`offers:${user?.id ?? 'anonymous'}`} refreshKey={offerReload} />
      <RideBookingSheet
        key={`booking-sheet:${user?.id ?? 'anonymous'}`}
        onOfferCreated={() => setOfferReload((r) => r + 1)}
        pkg={selectedPkg}
        open={Boolean(selectedPkg)}
        onClose={() => setSelectedPkg(null)}
      />
    </div>
  );
}
