'use client';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import {
  Clock,
  Info,
  List,
  MapPin,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Umbrella,
} from '@/components/ui/icons';
import type { BeachPointDetail, BeachPointSummary } from '@coastline/api-contracts';
import {
  CANCEL_CUTOFF_MINUTES,
  MAX_ADVANCE_DAYS,
  MAX_BEDS_PER_ORDER,
  MAX_HOURS_PER_ITEM,
} from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import {
  bedWindowState,
  bedsTotalMinor,
  isBedSelectable,
  shortPointName,
  windowIsComplete,
  windowSlotStarts,
  type BedWindowState,
} from '@/lib/booking';
import { saveDraft } from '@/lib/checkout';
import { cn } from '@/lib/cn';
import {
  formatDateKey,
  formatIsoTime,
  formatMoney,
  formatTimeRange,
  hoursRange,
} from '@/lib/format';
import { layoutBeds } from '@/lib/map-layout';
import { findDroneSpot } from '@/lib/scenic-places-data';
import MapCanvas from '@/components/map/map-canvas';
import type { MapBedData, MapPointData } from '@/components/map/coast-map';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChoiceGroup } from '@/components/ui/display';
import { Field, Select } from '@/components/ui/field';
import { ErrorState, Notice, Skeleton } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';
import { useLanguage } from '@/components/patterns/language';
import { useSession } from '@/components/patterns/session';
import { BookingAccessNotice } from './booking-access-notice';
import { ShellActionBar } from '@/components/shell/shell-context';
import { DateStrip } from '@/components/patterns/booking-flow-shell';

export type SunbedRouteMode = 'destination' | 'spot' | 'standalone';

export interface SunbedPickerProps {
  points: BeachPointSummary[];
  code: string;
  initialDate: string;
  today: string;
  destination?: { slug: string; name: string; accent?: string };
  spot?: { slug: string; name: string };
  routeMode?: SunbedRouteMode;
  embeddedInShell?: boolean;
}

const STATE_LABEL_EN: Record<BedWindowState | 'selected', string> = {
  free: 'Free',
  booked: 'Booked',
  mine: 'Yours',
  off: 'Out of service',
  selected: 'Selected',
};

const STATE_LABEL_BN: Record<BedWindowState | 'selected', string> = {
  free: 'খালি',
  booked: 'বুকড',
  mine: 'আপনার',
  off: 'বন্ধ',
  selected: 'নির্বাচিত',
};

const fetcher = <T,>(path: string) => clientApi<T>(path);

export function SunbedPicker({
  points,
  code,
  initialDate,
  today,
  destination,
  spot,
  routeMode = 'standalone',
  embeddedInShell = false,
}: SunbedPickerProps) {
  const bookingCopy = useBookingCopy();
  const router = useRouter();
  const toast = useToast();
  const { user } = useSession();
  const { lang } = useLanguage();
  const bn = lang === 'bn';
  const stateLabel = bn ? STATE_LABEL_BN : STATE_LABEL_EN;

  const canBook = user?.role === 'TOURIST';
  const [activeCode, setActiveCode] = useState(code);
  const [date, setDate] = useState(initialDate);
  const [startIso, setStartIso] = useState<string | null>(null);
  const [hours, setHours] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    setActiveCode(code);
  }, [code]);

  const point = points.find((item) => item.code === activeCode) ?? points[0];

  useEffect(() => {
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  function buildRouteHref(nextCode: string, nextDate: string): string {
    if (routeMode === 'destination' && destination) {
      const params = new URLSearchParams({ point: nextCode.toLowerCase(), date: nextDate });
      return `/d/${destination.slug}/sunbeds?${params.toString()}`;
    }
    if (routeMode === 'spot' && destination) {
      const targetPoint = points.find((item) => item.code === nextCode);
      const targetSpotSlug = targetPoint?.spotSlug ?? spot?.slug;
      if (targetSpotSlug) {
        return `/d/${destination.slug}/sunbeds?spot=${encodeURIComponent(targetSpotSlug)}&date=${nextDate}`;
      }
      const params = new URLSearchParams({ point: nextCode.toLowerCase(), date: nextDate });
      return `/d/${destination.slug}/sunbeds?${params.toString()}`;
    }
    return `/sunbeds/${nextCode.toLowerCase()}?date=${nextDate}`;
  }

  const { data, error, isLoading, mutate } = useSWR<BeachPointDetail>(
    `/beach-points/${encodeURIComponent(activeCode)}?date=${date}`,
    fetcher,
    { revalidateOnFocus: true, keepPreviousData: false, shouldRetryOnError: false },
  );
  const detail = data && data.code === activeCode && data.date === date ? data : null;

  // First bookable start once availability and the real clock are known.
  useEffect(() => {
    if (!detail || nowMs === 0) return;
    setStartIso((current) => {
      if (
        current &&
        detail.slots.some((slot) => slot.startsAt === current) &&
        Date.parse(current) > nowMs
      )
        return current;
      const future = detail.slots.filter((slot) => Date.parse(slot.startsAt) > nowMs);
      const withFree = future.find((slot) =>
        detail.sunbeds.some(
          (bed) => bed.status === 'AVAILABLE' && !bed.bookedSlots.includes(slot.startsAt),
        ),
      );
      return (withFree ?? future[0])?.startsAt ?? null;
    });
  }, [detail, nowMs]);

  const windowStarts = useMemo(
    () => (detail && startIso ? windowSlotStarts(detail.slots, startIso, hours) : []),
    [detail, startIso, hours],
  );
  const windowReady = Boolean(
    detail && startIso && windowIsComplete(detail.slots, startIso, hours),
  );
  const selectedBeds = useMemo(
    () => (detail ? detail.sunbeds.filter((bed) => selectedIds.includes(bed.id)) : []),
    [detail, selectedIds],
  );
  const totalMinor = bedsTotalMinor(selectedBeds, hours);

  // Drop beds that stopped being free for the window, and say why.
  useEffect(() => {
    if (!detail || !windowReady) return;
    const removed = selectedBeds.filter((bed) => bedWindowState(bed, windowStarts) !== 'free');
    if (removed.length === 0) return;
    setSelectedIds((current) => current.filter((id) => !removed.some((bed) => bed.id === id)));
    setNotice(
      `${removed.map((bed) => bed.code).join(', ')} ${removed.length === 1 ? 'is' : 'are'} not free for this time and ${removed.length === 1 ? 'was' : 'were'} removed.`,
    );
  }, [detail, windowReady, windowStarts, selectedBeds]);

  function selectBeachPoint(nextCode: string) {
    if (nextCode === activeCode) return;
    setSelectedIds([]);
    setStartIso(null);
    setNotice(null);
    if (routeMode === 'destination') {
      setActiveCode(nextCode);
      router.replace(buildRouteHref(nextCode, date), { scroll: false });
    } else {
      router.push(buildRouteHref(nextCode, date));
    }
  }

  function changeDate(next: string) {
    setDate(next);
    setStartIso(null);
    if (selectedIds.length) {
      setNotice(
        bn
          ? 'তারিখ পরিবর্তন হওয়ায় আপনার নির্বাচিত সানবেডগুলো মুছে ফেলা হয়েছে।'
          : 'Date changed, so your bed selection was cleared.',
      );
    }
    setSelectedIds([]);
    router.replace(buildRouteHref(activeCode, next), { scroll: false });
  }

  function toggleBed(id: string) {
    if (!detail) return;
    setNotice(null);
    if (selectedIds.includes(id)) {
      setSelectedIds((current) => current.filter((item) => item !== id));
      return;
    }
    const bed = detail.sunbeds.find((item) => item.id === id);
    if (!bed || !isBedSelectable(bed, windowStarts, windowReady)) return;
    if (selectedIds.length >= MAX_BEDS_PER_ORDER) {
      toast.push(
        bn
          ? `একবারে সর্বোচ্চ ${MAX_BEDS_PER_ORDER}টি সানবেড বুক করা যাবে।`
          : `You can book up to ${MAX_BEDS_PER_ORDER} beds at once.`,
      );
      return;
    }
    setSelectedIds((current) => [...current, id]);
  }

  function continueToCheckout() {
    if (!detail || !startIso || !windowReady || selectedBeds.length === 0) return;
    const end = new Date(Date.parse(startIso) + hours * 3_600_000).toISOString();
    const when = `${formatDateKey(date)} · ${formatTimeRange(startIso, end)}`;
    const id = saveDraft({
      service: 'sunbeds',
      title: `Sunbeds at ${detail.name}`,
      subtitle: selectedBeds.map((bed) => bed.code).join(', '),
      when,
      lines: selectedBeds.map((bed) => ({
        label: `Sunbed ${bed.code}`,
        detail: `${formatMoney(bed.hourlyPriceMinor, bed.currency)} × ${hours} ${hours === 1 ? 'hour' : 'hours'}`,
        amountMinor: bed.hourlyPriceMinor * hours,
      })),
      totalMinor,
      currency: detail.currency,
      cancellation: `Free cancellation until ${CANCEL_CUTOFF_MINUTES} minutes before ${formatIsoTime(startIso)}.`,
      backHref: buildRouteHref(activeCode, date),
      request: {
        kind: 'sunbed',
        body: {
          items: selectedBeds.map((bed) => ({ sunbedId: bed.id, startsAt: startIso, hours })),
        },
      },
    });
    router.push(`/checkout/${id}`);
  }

  const mapPoints = useMemo<MapPointData[]>(
    () =>
      points.map((item) => ({
        code: item.code,
        name: item.name,
        latitude: item.latitude,
        longitude: item.longitude,
        freeBeds: item.freeBeds,
        totalBeds: item.totalBeds,
      })),
    [points],
  );
  const mapBeds = useMemo<MapBedData[]>(() => {
    if (!detail) return [];
    return layoutBeds(detail).map((bed) => ({
      id: bed.id,
      code: bed.code,
      latitude: bed.latitude,
      longitude: bed.longitude,
      state: selectedIds.includes(bed.id)
        ? 'selected'
        : windowReady
          ? bedWindowState(bed.sunbed, windowStarts)
          : bed.sunbed.status === 'AVAILABLE'
            ? 'free'
            : 'off',
    }));
  }, [detail, selectedIds, windowReady, windowStarts]);

  const startOptions = (detail?.slots ?? []).map((slot) => {
    const past = nowMs > 0 && Date.parse(slot.startsAt) <= nowMs;
    const fits = detail ? windowIsComplete(detail.slots, slot.startsAt, hours) : false;
    return {
      slot,
      disabled: past || !fits,
      why: past
        ? bn
          ? 'অতীত'
          : bookingCopy('past')
        : !fits
          ? bn
            ? 'বন্ধের পরে'
            : bookingCopy('after closing')
          : null,
    };
  });
  const freeCount =
    detail && windowReady
      ? detail.sunbeds.filter((bed) => bedWindowState(bed, windowStarts) === 'free').length
      : null;

  const reserveSummary = (
    <div className="min-w-0 flex-1" aria-live="polite">
      {selectedBeds.length > 0 && startIso ? (
        <>
          <p className="tabular text-base font-extrabold text-fg">
            {selectedBeds.length}{' '}
            {bn
              ? 'টি বেড'
              : selectedBeds.length === 1
                ? bookingCopy('bed')
                : bookingCopy('beds')}{' '}
            · {hours} {bn ? 'ঘণ্টা' : hours === 1 ? bookingCopy('hr') : bookingCopy('hrs')} ·{' '}
            <span className="text-primary">
              {formatMoney(totalMinor, undefined, bookingCopy.lang)}
            </span>
          </p>
          <p className="truncate text-xs text-muted">
            {formatDateKey(date, bookingCopy.lang)}, {formatIsoTime(startIso, bookingCopy.lang)} ·{' '}
            {selectedBeds.map((bed) => bed.code).join(', ')}
          </p>
        </>
      ) : (
        <p className="text-xs text-muted">
          {bn
            ? 'বুক করতে ম্যাপ বা গ্রিড থেকে খালি সানবেড বেছে নিন।'
            : bookingCopy('Select open sunbeds on the map or grid to reserve.')}
        </p>
      )}
    </div>
  );

  const reserveButton = (
    <Button
      size="lg"
      className="shrink-0 rounded-xl px-6 font-bold shadow-lg shadow-primary/20 transition-all hover:scale-105"
      disabled={!canBook || selectedBeds.length === 0 || !windowReady}
      onClick={continueToCheckout}
    >
      {bn ? 'নিশ্চিত ও বুক করুন →' : bookingCopy('Confirm & Reserve →')}
    </Button>
  );

  return (
    <div
      className={embeddedInShell ? 'pb-28 lg:pb-12 space-y-6' : 'page py-8 pb-36 lg:pb-12 space-y-6'}
      data-accent={embeddedInShell ? undefined : destination?.accent}
    >
      {/* Scoped Context Bar (hidden when inside DestinationServiceShell) */}
      {!embeddedInShell ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 text-body-sm text-muted">
          <span className="flex flex-wrap items-center gap-1.5">
            <Umbrella aria-hidden className="size-4 text-primary" />
            <span>{bn ? 'কোস্টলাইন সানবেড' : bookingCopy('Coastline sunbeds')}</span>
            {destination ? (
              <>
                <span aria-hidden>/</span>
                <Link href={`/d/${destination.slug}`} className="hover:text-fg transition-colors">
                  {destination.name}
                </Link>
              </>
            ) : null}
            {destination && spot ? (
              <>
                <span aria-hidden>/</span>
                <Link
                  href={`/d/${destination.slug}/s/${spot.slug}`}
                  className="hover:text-fg transition-colors"
                >
                  {spot.name}
                </Link>
              </>
            ) : null}
            <span aria-hidden>/</span>
            <span className="font-semibold text-fg">{point.name}</span>
          </span>
          <Badge tone="success">
            {freeCount !== null
              ? bn
                ? `${freeCount}টি খালি`
                : `${freeCount} free for slot`
              : bn
                ? `${point.freeBeds}টি এখন খালি`
                : `${point.freeBeds} free now`}
          </Badge>
        </div>
      ) : null}

      {/* Beach Point Selector & Live Slot Bar */}
      <header className="bg-surface shadow-2 ring-1 ring-line rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-1">
            {!embeddedInShell ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                <Umbrella className="size-3.5" aria-hidden />
                {bn ? 'বিচ সানবেড ও ছাতা বুকিং' : bookingCopy('Beach Sunbeds & Umbrellas')}
              </span>
            ) : null}
            <h2 className="text-xl font-bold tracking-tight text-fg sm:text-2xl">{point.name}</h2>
            <p className="text-sm leading-relaxed text-muted">
              {bn
                ? `ঘণ্টাপ্রতি ${formatMoney(point.defaultHourlyPriceMinor, point.currency, bookingCopy.lang)} থেকে ফ্রন্ট-রো সানবেড বেছে নিন। শুরুর ${CANCEL_CUTOFF_MINUTES} মিনিট আগে পর্যন্ত বিনামূল্যে বাতিল করা যাবে।`
                : `Pick exact front-row loungers from ${formatMoney(point.defaultHourlyPriceMinor, point.currency, bookingCopy.lang)} / hour. Free cancellation up to ${CANCEL_CUTOFF_MINUTES} minutes before start.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="bg-surface-alt inline-flex items-center gap-2 rounded-2xl px-3.5 py-2.5">
              <Clock className="size-4 text-primary" aria-hidden />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">
                  {bn ? 'সময়' : bookingCopy('Hours')}
                </p>
                <p className="font-semibold text-fg">
                  {hoursRange(point.openHour, point.closeHour, bookingCopy.lang)}
                </p>
              </div>
            </div>
            <div className="bg-surface-alt inline-flex items-center gap-2 rounded-2xl px-3.5 py-2.5">
              <Sparkles className="size-4 text-primary" aria-hidden />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">
                  {bn ? 'রেট' : bookingCopy('Rate')}
                </p>
                <p className="font-semibold text-fg tabular">
                  {formatMoney(point.defaultHourlyPriceMinor, point.currency, bookingCopy.lang)}
                  <span className="font-normal text-muted">
                    /{bn ? 'ঘণ্টা' : bookingCopy('hr')}
                  </span>
                </p>
              </div>
            </div>
            <div className="bg-surface-alt inline-flex items-center gap-2 rounded-2xl px-3.5 py-2.5">
              <ShieldCheck className="size-4 text-primary" aria-hidden />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">
                  {bn ? 'ডিজিটাল পাস' : bookingCopy('Digital Pass')}
                </p>
                <p className="font-semibold text-fg">
                  {bn ? 'কিউআর চেক-ইন' : bookingCopy('Instant QR')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Beach Point Selector Strip */}
        {points.length > 1 ? (
          <div className="space-y-2.5 border-t border-line/60 pt-5">
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="inline-flex items-center gap-1.5 font-semibold text-fg">
                <MapPin className="size-3.5 text-primary" aria-hidden />
                {bn ? 'বিচ পয়েন্ট নির্বাচন করুন' : bookingCopy('Select a beach point')}
              </span>
              <span>
                {points.length} {bn ? 'টি বিচ' : bookingCopy('beaches')}
              </span>
            </div>
            <div
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
              role="group"
              aria-label={bn ? 'বিচ পয়েন্টসমূহ' : bookingCopy('Beach points')}
            >
              {points.map((item) => {
                const active = item.code === activeCode;
                const droneSpot = findDroneSpot(item.destinationSlug, item.spotSlug);
                const thumb = droneSpot?.img ? `/media/places/${droneSpot.img}.webp` : null;
                return (
                  <button
                    key={item.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectBeachPoint(item.code)}
                    className={cn(
                      'group flex flex-col overflow-hidden rounded-2xl border text-left transition-all',
                      active
                        ? 'border-primary bg-primary-soft/75 shadow-sm ring-1 ring-primary/30'
                        : 'border-line bg-surface/65 hover:border-primary/40 hover:bg-surface',
                    )}
                  >
                    <div className="relative h-16 w-full overflow-hidden bg-surface-alt">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-muted">
                          <Umbrella className="size-5" aria-hidden />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                      <span className="absolute right-2 top-2 rounded-full bg-photo-shade/80 px-2 py-0.5 text-[10px] font-bold text-emerald-300 backdrop-blur-sm tabular">
                        {item.freeBeds} {bn ? 'খালি' : bookingCopy('free')}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-2.5">
                      <p
                        className={cn(
                          'truncate text-xs font-bold',
                          active ? 'text-primary' : 'text-fg',
                        )}
                      >
                        {shortPointName(item.name)}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-muted tabular">
                        {formatMoney(item.defaultHourlyPriceMinor, item.currency, bookingCopy.lang)}
                        /{bn ? 'ঘণ্টা' : bookingCopy('hr')}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </header>

      {/* 2-Column Desktop Booking Workspace: Sticky Map Left + Controls & Grid Right */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Interactive 2D MapLibre Shoreline Map */}
        <section
          aria-label={bn ? 'বিচ ম্যাপ' : bookingCopy('Shoreline map')}
          className="bg-surface shadow-1 ring-1 ring-line overflow-hidden rounded-3xl lg:sticky lg:top-[calc(var(--topbar-h)+24px)] lg:col-span-7"
        >
          <div className="h-[54dvh] min-h-[340px] lg:h-[620px]">
            <MapCanvas
              points={mapPoints}
              beds={mapBeds}
              selectedPointCode={activeCode}
              onSelectPoint={(next) => selectBeachPoint(next)}
              onToggleBed={toggleBed}
            />
          </div>
          <ul
            aria-label={bookingCopy('Map key')}
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line bg-surface/85 px-5 py-3 text-xs backdrop-blur-md"
          >
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-emerald-500 shadow-sm" />{' '}
              <span className="font-medium text-fg">{stateLabel.free}</span>
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-primary shadow-sm" />{' '}
              <span className="font-medium text-fg">{stateLabel.selected}</span>
            </li>
            <li className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full border border-primary bg-primary/30"
              />{' '}
              <span className="font-medium text-fg">{stateLabel.mine}</span>
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-rose-500/80" />{' '}
              <span className="font-medium text-fg">{stateLabel.booked}</span>
            </li>
            {freeCount !== null ? (
              <li className="ml-auto font-medium text-muted">
                <span className="tabular font-bold text-primary">{freeCount}</span>{' '}
                {bn ? 'টি সানবেড এই সময়ে খালি আছে' : bookingCopy('beds available for this time')}
              </li>
            ) : null}
          </ul>
        </section>

        <div className="space-y-5 lg:col-span-5">
          {/* Date, Start Time & Duration Controls */}
          <section
            aria-label={bn ? 'তারিখ ও সময় নির্বাচন' : bookingCopy('Date and time selection')}
            className="bg-surface shadow-2 ring-1 ring-line rounded-3xl p-4 sm:p-5 space-y-4"
          >
            <DateStrip
              today={today}
              days={MAX_ADVANCE_DAYS + 1}
              value={date}
              onChange={changeDate}
              label={bn ? 'তারিখ' : bookingCopy('Date')}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:items-end">
              <Field label={bn ? 'শুরুর সময়' : bookingCopy('Start Time')} htmlFor="start">
                <Select
                  id="start"
                  value={startIso ?? ''}
                  disabled={!detail}
                  onChange={(event) => {
                    setStartIso(event.target.value || null);
                    setNotice(null);
                  }}
                >
                  {startIso ? null : (
                    <option value="">{bn ? 'কোনো সময় নেই' : bookingCopy('No start time')}</option>
                  )}
                  {startOptions.map(({ slot, disabled, why }) => (
                    <option key={slot.startsAt} value={slot.startsAt} disabled={disabled}>
                      {formatIsoTime(slot.startsAt, bookingCopy.lang)}
                      {why ? ` (${why})` : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              <ChoiceGroup
                name="hours"
                legend={bn ? 'সময়কাল' : bookingCopy('Duration')}
                value={hours}
                onChange={setHours}
                columns={4}
                options={Array.from({ length: MAX_HOURS_PER_ITEM }, (_, index) => ({
                  value: index + 1,
                  label: bn ? `${index + 1} ঘঃ` : `${index + 1} h`,
                  disabled: Boolean(
                    detail && startIso && !windowIsComplete(detail.slots, startIso, index + 1),
                  ),
                }))}
              />
            </div>
          </section>

          {notice ? (
            <Notice tone="info" icon={Info}>
              {notice}
            </Notice>
          ) : null}
          <BookingAccessNotice
            staffTitle="Switch to a visitor account to book"
            staffBody="You can browse availability. Open the account menu to switch accounts."
          />
          {detail && startOptions.every((option) => option.disabled) ? (
            <Notice
              tone="warn"
              icon={TriangleAlert}
              title={
                bn
                  ? 'এই তারিখে আর কোনো স্লট বাকি নেই'
                  : bookingCopy('No bookable hours left on this date')
              }
            >
              {bn ? 'উপর থেকে অন্য একটি দিন নির্বাচন করুন।' : bookingCopy('Pick another day above.')}
            </Notice>
          ) : null}

          {/* Accessible Bed Grid List */}
          <details className="bg-surface shadow-1 ring-1 ring-line group rounded-3xl" open>
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-5 text-sm font-semibold text-fg">
              <List aria-hidden className="size-5 text-primary" />
              {bn ? 'সানবেড গ্রিড তালিকা' : bookingCopy('Sunbed Grid List')}
              <span className="text-xs font-normal text-muted">
                ·{' '}
                {bn
                  ? 'ম্যাপ ছাড়াই সরাসরি সানবেড বেছে নিন'
                  : bookingCopy('choose beds directly without map')}
              </span>
            </summary>
            <div className="border-t border-line p-5">
              {isLoading && !detail ? (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4" aria-busy>
                  {Array.from({ length: 12 }, (_, index) => (
                    <Skeleton key={index} className="h-14 rounded-xl" />
                  ))}
                </div>
              ) : error ? (
                <ErrorState
                  message={
                    error instanceof ApiError
                      ? error.message
                      : bn
                        ? 'প্রাপ্যতা লোড করা যায়নি।'
                        : bookingCopy('Availability could not be loaded.')
                  }
                  onRetry={() => void mutate()}
                />
              ) : detail ? (
                <fieldset>
                  <legend className="sr-only">{bookingCopy('Sunbeds')}</legend>
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                    {detail.sunbeds.map((bed) => {
                      const selected = selectedIds.includes(bed.id);
                      const state: BedWindowState | 'selected' = selected
                        ? 'selected'
                        : windowReady
                          ? bedWindowState(bed, windowStarts)
                          : bed.status === 'AVAILABLE'
                            ? 'free'
                            : 'off';
                      const disabled = !selected && !isBedSelectable(bed, windowStarts, windowReady);
                      return (
                        <label
                          key={bed.id}
                          className={cn(
                            'relative flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-xl border text-center transition-all duration-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
                            state === 'selected' &&
                              'border-primary bg-action-bg text-action-fg shadow-md scale-105',
                            state === 'free' &&
                              'border-emerald-500/30 bg-surface hover:bg-emerald-500/5 hover:border-emerald-500',
                            state === 'mine' && 'border-dashed border-primary bg-primary/10',
                            (state === 'booked' || state === 'off') &&
                              'border-line/60 bg-surface-alt/60 text-muted opacity-60',
                            disabled && 'cursor-not-allowed opacity-40',
                          )}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={selected}
                            disabled={disabled}
                            onChange={() => toggleBed(bed.id)}
                          />
                          <span className="tabular text-sm font-bold">{bed.code}</span>
                          <span className="text-[10px] uppercase tracking-wider">
                            {stateLabel[state]}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ) : null}
            </div>
          </details>

          {/* Mobile Floating Dock / Desktop Inline Reserve Summary */}
          <ShellActionBar className="bg-glass-strong px-0 pb-[max(14px,env(safe-area-inset-bottom))] pt-3.5 backdrop-blur-xl lg:static lg:z-auto lg:rounded-3xl lg:border-t-0 lg:bg-surface lg:p-5 lg:backdrop-blur-none lg:ring-1 lg:ring-line">
            <div className="page flex items-center gap-4 lg:max-w-none lg:px-0">
              {reserveSummary}
              {reserveButton}
            </div>
          </ShellActionBar>
        </div>
      </div>
    </div>
  );
}
