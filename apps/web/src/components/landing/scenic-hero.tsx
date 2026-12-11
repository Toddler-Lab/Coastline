'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, CalendarDays, Compass, LogIn, X } from '@/components/ui/icons';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import type { SearchEntry } from '@/lib/search';
import { cn } from '@/lib/cn';
import { SERVICES, SERVICE_KEYS } from '@/lib/services';
import { useNavigate } from '@/components/ui/progress-line';
import { Button, buttonClass } from '@/components/ui/button';
import { useSession } from '@/components/patterns/session';
import { TIDAL_EASE } from '@/components/motion/primitives';
import { PHOTO_SHADE } from './destination-hero';
import { placeHero } from '@/lib/place-media';
import { UNDER_HEADER } from '@/components/patterns/visitor-main-shell';
import { MapHero3D } from '@/components/scenes/map-hero-3d';

const LAUNCHER_SERVICES = [
  { key: 'all', en: 'Explore all', bn: 'সবকিছু দেখুন' },
  ...SERVICE_KEYS.map((key) => ({ key, en: SERVICES[key].label, bn: SERVICES[key].labelBn })),
];

const heroContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

const heroItem = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.52, ease: TIDAL_EASE } },
};

const FIELD =
  'flex min-h-16 flex-col justify-center rounded-[20px] px-[18px] py-2.5 transition-colors focus-within:bg-surface focus-within:shadow-2';
const SELECT =
  'mt-0.5 w-full appearance-none bg-transparent text-body font-semibold text-ink outline-none';
const HERO_CHIP =
  'inline-flex min-h-[52px] shrink-0 items-center gap-2.5 rounded-full bg-field-pill py-1.5 pl-1.5 pr-[18px] text-label text-ink transition-transform duration-[var(--t-fast)] hover:-translate-y-0.5 active:scale-95';

/**
 * Home hero (design.md §7.1): the 3D Bangladesh map (WP-46) over a photo poster, with Photo
 * Shade, the destination and service launcher, and destination chips. The poster is the LCP
 * element and stays the backdrop in `lite` mode or until WebGL is ready. Choosing a pin flies the
 * camera there, fills the Destination field and opens a preview card; the chip list is the
 * keyboard alternative to the pins.
 */
export function DroneStage({
  lang = 'en',
  destinations = [],
}: {
  lang?: 'en' | 'bn';
  destinations?: DestinationSummaryDto[];
  searchIndex?: SearchEntry[];
}) {
  const navigate = useNavigate();
  const { user } = useSession();

  const destOptions = destinations.map((d) => ({
    id: d.slug,
    name: d.name,
    bn: d.nameBn,
    photo: placeHero(d),
    spots: d.spotCount,
  }));
  const [where, setWhere] = useState(destOptions[0]?.id ?? '');
  const [picked, setPicked] = useState<string | null>(null);
  const pickedDest = destOptions.find((d) => d.id === picked) ?? null;
  const choose = (slug: string) => {
    setWhere(slug);
    setPicked(slug);
  };

  const handleLaunchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!where) return;
    const service = (form.elements.namedItem('service') as HTMLSelectElement)?.value || 'all';
    navigate.push(service === 'all' ? `/d/${where}` : `/d/${where}/${service}`);
  };

  return (
    <section
      id="hero"
      className={cn(
        'relative isolate mx-3 flex min-h-[min(86dvh,820px)] items-end overflow-hidden rounded-xl',
        UNDER_HEADER,
      )}
      aria-label="Scenic views of Bangladesh"
    >
      {/* Shown until the 3D map paints and when WebGL is off. Not the drone-video poster: that
          frame carries the source channel's burned-in watermark. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- local photo, sized by CSS */}
      <img
        src="/media/places/bd_river_delta.webp"
        alt=""
        className="absolute inset-0 -z-20 size-full object-cover"
      />
      <MapHero3D
        className="absolute inset-0 -z-[15]"
        destinations={destinations}
        lang={lang}
        selected={picked}
        onSelect={choose}
      />
      <div aria-hidden className={cn('pointer-events-none absolute inset-0 -z-10', PHOTO_SHADE)} />

      {pickedDest ? (
        <div
          role="group"
          data-hero-preview
          aria-label={lang === 'bn' && pickedDest.bn ? pickedDest.bn : pickedDest.name}
          className="glass absolute right-3 top-[calc(var(--topbar-h)+36px)] z-10 w-[min(18rem,calc(100%-1.5rem))] overflow-hidden rounded-float text-ink sm:right-6"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- preview photo */}
          <img src={pickedDest.photo} alt="" className="h-28 w-full object-cover" />
          <button
            type="button"
            onClick={() => setPicked(null)}
            aria-label={lang === 'bn' ? 'প্রিভিউ বন্ধ করুন' : 'Close preview'}
            className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-surface text-ink shadow-1"
          >
            <X aria-hidden className="size-4" />
          </button>
          <div className="space-y-1 p-4">
            <p className="text-title">
              {lang === 'bn' && pickedDest.bn ? pickedDest.bn : pickedDest.name}
            </p>
            {pickedDest.bn ? (
              <p className="text-body-sm text-muted">
                {lang === 'bn' ? pickedDest.name : pickedDest.bn}
              </p>
            ) : null}
            <p className="text-body-sm text-muted">
              {lang === 'bn'
                ? `${pickedDest.spots}টি স্পট`
                : `${pickedDest.spots} ${pickedDest.spots === 1 ? 'spot' : 'spots'}`}
            </p>
            <Link href={`/d/${pickedDest.id}`} className={cn(buttonClass(), 'mt-2 w-full')}>
              {lang === 'bn' ? 'খুলুন' : 'Open'}
            </Link>
          </div>
        </div>
      ) : null}

      {/* Clicks pass through to the map pins except on the controls (pointer-events-auto). */}
      <motion.div
        data-hero-content
        className="pointer-events-none w-full px-5 pb-8 text-on-media sm:px-10 sm:pb-12"
        variants={heroContainer}
        // Server-rendered visible: the headline and search must not wait for hydration (LCP).
        initial={false}
        animate="visible"
      >
        <motion.p variants={heroItem} className="text-caption">
          {lang === 'bn' ? 'কোস্টলাইন · বাংলাদেশ' : 'Coastline · Bangladesh'}
        </motion.p>

        <motion.h1
          variants={heroItem}
          className="mt-2 max-w-[16ch] text-[clamp(40px,5.4vw,76px)] font-extrabold leading-[0.98] tracking-[-0.035em]"
        >
          {lang === 'bn' ? 'বাংলাদেশ, নতুন চোখে।' : 'Bangladesh, up close.'}
        </motion.h1>

        <motion.p variants={heroItem} className="mt-3 max-w-[46ch] text-body">
          {lang === 'bn'
            ? 'গন্তব্য বেছে নিন এবং থাকা, খাবার, সানবেড, নৌকা, রাইড ও ফটোগ্রাফার বুক করুন এক জায়গায়।'
            : 'Pick a destination and book stays, dining, beach sunbeds, boats, rides & local photographers in one place.'}
        </motion.p>

        <motion.form
          variants={heroItem}
          className="pointer-events-auto mt-6 grid max-w-[940px] gap-1 rounded-float bg-field-pill p-2 text-ink shadow-3 sm:grid-cols-[1.2fr_1fr_auto]"
          id="search"
          role="search"
          aria-label={lang === 'bn' ? 'গন্তব্য ও সেবা খুঁজুন' : 'Launch destination and service'}
          onSubmit={handleLaunchSubmit}
        >
          <div className={FIELD}>
            <label htmlFor="q-where" className="text-caption text-muted">
              {lang === 'bn' ? 'গন্তব্য' : 'Destination'}
            </label>
            <select
              id="q-where"
              name="where"
              className={SELECT}
              value={where}
              onChange={(e) => choose(e.target.value)}
              disabled={!destOptions.length}
            >
              {destOptions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} {d.bn ? `(${d.bn})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className={FIELD}>
            <label htmlFor="q-service" className="text-caption text-muted">
              {lang === 'bn' ? 'সেবা' : 'Service'}
            </label>
            <select id="q-service" name="service" className={SELECT} defaultValue="all">
              {LAUNCHER_SERVICES.map((svc) => (
                <option key={svc.key} value={svc.key}>
                  {lang === 'bn' ? svc.bn : svc.en}
                </option>
              ))}
            </select>
          </div>
          <Button
            size="lg"
            type="submit"
            className="min-h-16"
            pending={navigate.pending}
            disabled={!destOptions.length}
          >
            <span>{lang === 'bn' ? 'ঘুরে দেখুন' : 'Explore'}</span>
            <ArrowRight aria-hidden className="size-5" />
          </Button>
        </motion.form>

        <motion.ul
          variants={heroItem}
          aria-label={lang === 'bn' ? 'গন্তব্যসমূহ' : 'Destinations'}
          className="pointer-events-auto mt-4 flex max-w-[940px] gap-2.5 overflow-x-auto pb-1 scrollbar-none"
        >
          {destOptions.map((d) => (
            <li key={d.id} className="shrink-0">
              <Link href={`/d/${d.id}`} className={HERO_CHIP}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 40 px destination photo chip */}
                <img src={d.photo} alt="" className="size-10 rounded-full object-cover" />
                <span>{lang === 'bn' && d.bn ? d.bn : d.name}</span>
              </Link>
            </li>
          ))}
        </motion.ul>

        <motion.div
          variants={heroItem}
          className="pointer-events-auto mt-4 flex w-fit flex-wrap items-center gap-x-4 gap-y-2 text-body-sm"
        >
          {user ? (
            <Link
              href="/trips"
              className="inline-flex min-h-11 items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
            >
              <CalendarDays aria-hidden className="size-4" />
              <span>{lang === 'bn' ? 'আমার ট্রিপসমূহ' : 'My Trips'}</span>
            </Link>
          ) : (
            <Link
              href="/sign-in"
              className="inline-flex min-h-11 items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
            >
              <LogIn aria-hidden className="size-4" />
              <span>
                {lang === 'bn'
                  ? 'সাইন ইন বা নতুন অ্যাকাউন্ট তৈরি করুন'
                  : 'Sign in or create an account'}
              </span>
            </Link>
          )}
          <span aria-hidden>·</span>
          <Link
            href="/plan"
            className="inline-flex min-h-11 items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
          >
            <Compass aria-hidden className="size-4" />
            <span>
              {lang === 'bn' ? 'ইন্টারেক্টিভ ট্যুর প্ল্যানার' : 'Interactive Tour Planner'}
            </span>
          </Link>
        </motion.div>
      </motion.div>
    </section>
  );
}
