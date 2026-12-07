'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CalendarDays,
  Compass,
  LogIn,
  MapPin,
  Sparkles,
  Zap,
} from '@/components/ui/icons';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import type { SearchEntry } from '@/lib/search';
import { DRONE_DESTINATIONS } from '@/lib/scenic-places-data';
import { useSession } from '@/components/patterns/session';
import { AmbientAudioControl } from './ambient-audio-control';

const DEFAULT_SEEDED = new Set(['coxs-bazar', 'sylhet', 'rangamati', 'bandarban', 'sundarbans']);

const LAUNCHER_SERVICES = [
  { key: 'all', en: 'Explore all', bn: 'সবকিছু দেখুন' },
  { key: 'stay', en: 'Stays', bn: 'থাকা' },
  { key: 'food', en: 'Dining', bn: 'খাবার' },
  { key: 'sunbeds', en: 'Sunbeds', bn: 'সানবেড' },
  { key: 'activities', en: 'Activities', bn: 'অ্যাক্টিভিটি' },
  { key: 'rides', en: 'Rides & Hire', bn: 'রাইড ও গাড়ি' },
  { key: 'photographers', en: 'Photographers', bn: 'ফটোগ্রাফার' },
] as const;

export function DroneStage({
  lang = 'en',
  destinations = [],
  searchIndex: _searchIndex = [],
  liteMode = false,
  onToggleLite,
}: {
  lang?: 'en' | 'bn';
  destinations?: DestinationSummaryDto[];
  searchIndex?: SearchEntry[];
  liteMode?: boolean;
  onToggleLite?: () => void;
}) {
  const router = useRouter();
  const { user } = useSession();

  const seededSlugs =
    destinations.length > 0 ? new Set(destinations.map((d) => d.slug)) : DEFAULT_SEEDED;

  const destOptions =
    destinations && destinations.length > 0
      ? destinations.map((d) => ({
          id: d.slug,
          name: d.name,
          bn: d.nameBn,
        }))
      : DRONE_DESTINATIONS.filter((d) => seededSlugs.has(d.id)).map((d) => ({
          id: d.id,
          name: d.name,
          bn: d.bn,
        }));

  const handleLaunchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const where =
      (form.elements.namedItem('where') as HTMLSelectElement)?.value ||
      destOptions[0]?.id ||
      'coxs-bazar';
    const service = (form.elements.namedItem('service') as HTMLSelectElement)?.value || 'all';
    router.push(service === 'all' ? `/d/${where}` : `/d/${where}/${service}`);
  };

  return (
    <section
      id="hero"
      className="dl-stage dl-stage-transparent"
      aria-label="Scenic views of Bangladesh"
    >
      {/* Hero headline + Destination/Service launcher */}
      <div className="dl-hero-copy">
        <div className="dl-kicker">
          {lang === 'bn' ? 'কোস্টলাইন · বাংলাদেশ' : 'Coastline · Bangladesh'}
        </div>
        <h1 className="dl-hero-title">
          <span>{lang === 'bn' ? 'বাংলাদেশ,' : 'Bangladesh,'}</span>
          <br />
          <span className="serif">{lang === 'bn' ? 'নতুন চোখে।' : 'from above.'}</span>
        </h1>

        <p className="dl-hero-sub">
          {lang === 'bn'
            ? 'গন্তব্য বেছে নিন এবং থাকা, খাবার, সানবেড, নৌকা, রাইড ও ফটোগ্রাফার বুক করুন এক জায়গায়।'
            : 'Pick a destination and book stays, dining, beach sunbeds, boats, rides & local photographers in one place.'}
        </p>

        <form
          className="dl-search"
          id="search"
          role="search"
          aria-label={lang === 'bn' ? 'গন্তব্য ও সেবা খুঁজুন' : 'Launch destination and service'}
          onSubmit={handleLaunchSubmit}
        >
          <div className="dl-field">
            <label htmlFor="q-where">{lang === 'bn' ? 'গন্তব্য' : 'Destination'}</label>
            <select id="q-where" name="where" defaultValue={destOptions[0]?.id || 'coxs-bazar'}>
              {destOptions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} {d.bn ? `(${d.bn})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="dl-field">
            <label htmlFor="q-service">{lang === 'bn' ? 'সেবা' : 'Service'}</label>
            <select id="q-service" name="service" defaultValue="all">
              {LAUNCHER_SERVICES.map((svc) => (
                <option key={svc.key} value={svc.key}>
                  {lang === 'bn' ? svc.bn : svc.en}
                </option>
              ))}
            </select>
          </div>
          <button className="dl-btn dl-btn-primary" type="submit">
            <span>{lang === 'bn' ? 'ঘুরে দেখুন' : 'Explore'}</span>
            <ArrowRight aria-hidden className="size-4" />
          </button>
        </form>

        {/* 1-click destination chips (seeded only) */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {destOptions.map((d) => (
            <Link
              key={d.id}
              href={`/d/${d.id}`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/20 bg-black/25 px-3.5 py-1.5 text-caption font-semibold text-white/90 backdrop-blur-md transition-colors hover:border-white/40 hover:bg-black/45 hover:text-white"
            >
              <MapPin aria-hidden className="size-3.5 text-primary" />
              <span>{lang === 'bn' && d.bn ? d.bn : d.name}</span>
            </Link>
          ))}
        </div>

        {/* Subtle secondary action bar: Sign in / Trips + Tour Planner */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-body-sm text-white/85">
          {user ? (
            <Link
              href="/trips"
              className="inline-flex items-center gap-1.5 font-semibold text-white underline-offset-4 hover:underline"
            >
              <CalendarDays aria-hidden className="size-4 text-primary" />
              <span>{lang === 'bn' ? 'আমার ট্রিপসমূহ' : 'My Trips'}</span>
            </Link>
          ) : (
            <a
              href="#account"
              className="inline-flex items-center gap-1.5 font-semibold text-white underline-offset-4 hover:underline"
            >
              <LogIn aria-hidden className="size-4 text-primary" />
              <span>
                {lang === 'bn'
                  ? 'সাইন ইন বা নতুন অ্যাকাউন্ট তৈরি করুন'
                  : 'Sign in or create an account'}
              </span>
            </a>
          )}
          <span aria-hidden className="text-white/35">
            ·
          </span>
          <Link
            href="/planner"
            className="inline-flex items-center gap-1.5 font-semibold text-white/90 underline-offset-4 hover:text-white hover:underline"
          >
            <Compass aria-hidden className="size-4 text-primary" />
            <span>{lang === 'bn' ? 'ইন্টারেক্টিভ ট্যুর প্ল্যানার' : 'Interactive Tour Planner'}</span>
          </Link>
        </div>
      </div>

      {/* Ambient Sound + High-Res / Lite Mode Switcher */}
      <div className="dl-hero-controls">
        <AmbientAudioControl lang={lang} liteMode={liteMode} />
        {onToggleLite ? (
          <button
            type="button"
            className="dl-hero-pause"
            aria-pressed={liteMode}
            aria-label={
              liteMode
                ? 'Switch to High-Res mode with video and animations'
                : 'Switch to Lite mode to save data and disable video'
            }
            onClick={onToggleLite}
          >
            {liteMode ? (
              <Sparkles aria-hidden className="size-4 text-sun" />
            ) : (
              <Zap aria-hidden className="size-4 text-sun" />
            )}
            <span>
              {liteMode
                ? lang === 'bn'
                  ? 'হাই-রেস মোড'
                  : 'HD Video'
                : lang === 'bn'
                  ? 'লাইট মোড'
                  : 'Lite Mode'}
            </span>
          </button>
        ) : null}
      </div>

      {/* Scroll cue */}
      <a href="#destinations" className="dl-scroll-cue">
        {lang === 'bn' ? 'নিচে দেখুন' : 'Scroll'}
      </a>
    </section>
  );
}
