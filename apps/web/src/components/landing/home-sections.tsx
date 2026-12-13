'use client';

import { useState } from 'react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { ArrowRight, CalendarDays, Map, MapPin, Navigation } from '@/components/ui/icons';
import { Sheet } from '@/components/ui/sheet';
import { NavLink } from '@/components/ui/progress-line';
import { buttonClass } from '@/components/ui/button';
import { SERVICE_KEYS, SERVICES, serviceHref, type ServiceKey } from '@/lib/services';
import { placeHero } from '@/lib/place-media';
import { cn } from '@/lib/cn';

type Lang = 'en' | 'bn';

const SECTION_TITLE =
  'text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em] text-ink';

export interface NextTrip {
  ref: string;
  title: string;
  when: string;
}

/** Returning visitors: their next ticket (design.md §7.1 Continue row). */
export function ContinueRow({ trip, lang }: { trip: NextTrip; lang: Lang }) {
  return (
    <section aria-labelledby="continue-title" className="mx-auto max-w-[1440px]">
      <h2 id="continue-title" className="mb-3 text-title text-ink">
        {lang === 'bn' ? 'চালিয়ে যান' : 'Continue'}
      </h2>
      <NavLink
        href={`/trips/${trip.ref}`}
        veil
        className="relative flex items-center gap-4 overflow-hidden rounded-lg bg-surface p-4 shadow-1 ring-1 ring-line transition-shadow hover:shadow-2"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
          <CalendarDays aria-hidden className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-label text-ink">{trip.title}</span>
          <span className="block text-body-sm text-muted">
            {lang === 'bn' ? 'পরের টিকিট' : 'Next ticket'} · {trip.when}
          </span>
        </span>
        <ArrowRight aria-hidden className="size-5 text-muted" />
      </NavLink>
    </section>
  );
}

/**
 * "What do you need?" (design.md §7.1): service chips that always lead to a list. With no
 * destination chosen, a chip opens a destination picker sheet first.
 */
export function ServiceChips({
  destinations,
  lang,
}: {
  destinations: DestinationSummaryDto[];
  lang: Lang;
}) {
  const [picking, setPicking] = useState<ServiceKey | null>(null);
  const title = lang === 'bn' ? 'আপনার কী দরকার?' : 'What do you need?';
  const label = (key: ServiceKey) => (lang === 'bn' ? SERVICES[key].labelBn : SERVICES[key].label);

  return (
    <section aria-label={title} className="mx-auto max-w-[1440px]">
      <h2 className={cn(SECTION_TITLE, 'mb-4')}>{title}</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {SERVICE_KEYS.map((key) => {
          const Icon = SERVICES[key].icon;
          return (
            <li key={key}>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setPicking(key)}
                className="inline-flex h-14 w-full items-center justify-start gap-3 rounded-[20px] bg-surface py-2 pl-2 pr-4 text-label text-ink shadow-1 ring-1 ring-line transition-[transform,box-shadow] duration-[var(--t-fast)] hover:-translate-y-0.5 hover:shadow-2 active:scale-95"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-primary-soft text-primary">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="truncate">{label(key)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <Sheet
        open={picking !== null}
        onClose={() => setPicking(null)}
        title={
          picking
            ? lang === 'bn'
              ? `${label(picking)} — কোথায়?`
              : `${label(picking)} — where?`
            : ''
        }
      >
        {picking ? (
          <ul className="space-y-2">
            {destinations.map((destination) => (
              <li key={destination.slug}>
                <NavLink
                  href={serviceHref(picking, destination.slug)}
                  onClick={() => setPicking(null)}
                  className="relative flex min-h-14 items-center gap-3 overflow-hidden rounded-md px-2 hover:bg-surface-alt"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={placeHero(destination)}
                    alt=""
                    className="size-10 rounded-full object-cover"
                  />
                  <span className="text-label text-ink">
                    {lang === 'bn' && destination.nameBn ? destination.nameBn : destination.name}
                  </span>
                </NavLink>
              </li>
            ))}
            <li>
              <NavLink
                href={serviceHref(picking)}
                onClick={() => setPicking(null)}
                className="relative flex min-h-14 items-center gap-3 rounded-md px-2 text-label text-primary hover:bg-surface-alt"
              >
                <span className="grid size-10 place-items-center rounded-full bg-primary-soft">
                  <MapPin aria-hidden className="size-5" />
                </span>
                {lang === 'bn' ? 'সব গন্তব্য' : 'All destinations'}
              </NavLink>
            </li>
          </ul>
        ) : null}
      </Sheet>
    </section>
  );
}

/** "Plan the day as a route" band (design.md §7.1). */
export function PlanBand({ lang }: { lang: Lang }) {
  const stops = [
    {
      icon: MapPin,
      tag: lang === 'bn' ? 'শুরু' : 'Start',
      label: lang === 'bn' ? 'হোটেল বা সৈকত পয়েন্ট' : 'Hotel or beach point',
    },
    {
      icon: Map,
      tag: lang === 'bn' ? 'স্টপ' : 'Stop',
      label: lang === 'bn' ? 'হিমছড়ি · ইনানী · খাবার' : 'Himchari · Inani · Dining',
    },
    {
      icon: Navigation,
      tag: lang === 'bn' ? 'শেয়ার' : 'Share',
      label: lang === 'bn' ? 'ভাড়া করা গাড়ির সাথে রুট' : 'Send route to hired ride',
    },
  ];

  return (
    <section className="mx-auto grid max-w-[1440px] gap-6 rounded-lg bg-primary-soft p-6 sm:p-8 lg:grid-cols-[1.2fr_1fr] lg:items-center">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-start">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-md bg-surface text-primary">
            <Map aria-hidden className="size-6" />
          </span>
          <div>
            <h2 className="text-title text-ink">
              {lang === 'bn' ? 'দিনটা একটি রুটে সাজান' : 'Plan the day as a route'}
            </h2>
            <p className="mt-1 max-w-xl text-body-sm text-muted">
              {lang === 'bn'
                ? 'স্টপ বেছে নিন, রাস্তার রুট দেখুন এবং ভাড়া করা গাড়ির সাথে শেয়ার করুন।'
                : 'Pick your stops, see the road route and share it with a hired ride.'}
            </p>
          </div>
        </div>
        <NavLink pendingStyle="button" href="/plan" className={cn(buttonClass('primary'), 'shrink-0')}>
          {lang === 'bn' ? 'প্ল্যানার খুলুন' : 'Open planner'}
          <ArrowRight aria-hidden className="size-4" />
        </NavLink>
      </div>

      <ol
        aria-label={lang === 'bn' ? 'রুটের ধাপ' : 'Route preview'}
        className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3"
      >
        {stops.map((stop) => {
          const Icon = stop.icon;
          return (
            <li
              key={stop.tag}
              className="flex items-start gap-3 rounded-md bg-surface p-3.5 shadow-1 ring-1 ring-line"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-primary-soft text-primary">
                <Icon aria-hidden className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-caption text-muted">{stop.tag}</span>
                <span className="block text-body-sm font-semibold text-ink">{stop.label}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
