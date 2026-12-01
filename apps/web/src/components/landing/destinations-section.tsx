'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { DRONE_DESTINATIONS } from '@/lib/scenic-places-data';

const DEFAULT_SEEDED = new Set([
  'coxs-bazar',
  'sylhet',
  'rangamati',
  'bandarban',
  'sundarbans',
]);

const KIND_BADGES: Record<string, { en: string; bn: string; color: string }> = {
  SEA: { en: 'Coast & Sea', bn: 'সমুদ্র ও উপকূল', color: '#0B7A8F' },
  FOREST: { en: 'Swamp & Tea Hills', bn: 'জলাবন ও চা-বাগান', color: '#2F7D32' },
  LAKE: { en: 'Lakes & Islands', bn: 'হ্রদ ও দ্বীপ', color: '#2457A6' },
  HILL: { en: 'Cloud & Highlands', bn: 'পাহাড় ও মেঘ', color: '#8A5A1F' },
  MANGROVE: { en: 'Mangrove & Delta', bn: 'ম্যানগ্রোভ ও ব-দ্বীপ', color: '#3E6B4A' },
};

export function DestinationsSection({
  lang = 'en',
  destinations = [],
}: {
  lang?: 'en' | 'bn';
  destinations?: DestinationSummaryDto[];
}) {
  const seededBySlug = new Map(destinations.map((d) => [d.slug, d]));
  const droneBySlug = new Map(DRONE_DESTINATIONS.map((d) => [d.id, d]));
  const hasLiveDestinations = destinations.length > 0;
  const items = hasLiveDestinations
    ? destinations.map((live) => {
        const visual = droneBySlug.get(live.slug);
        return {
          id: live.slug,
          name: live.name,
          bn: live.nameBn ?? live.name,
          tag: live.tagline,
          tagBn: visual?.tagBn ?? live.tagline,
          kind: live.accent,
          accent: visual?.accent ?? '#0B7A8F',
          hero: visual?.hero ?? 'bd_cinematic_poster',
          best: visual?.best ?? 'Nov – Mar',
          getThere: visual?.getThere ?? 'Bus, train, or domestic flight',
          spots: visual?.spots ?? [],
          live,
        };
      })
    : DRONE_DESTINATIONS.map((dest) => ({
        ...dest,
        live: seededBySlug.get(dest.id),
      }));

  return (
    <section className="dl-sec py-16 md:py-24" id="destinations">
      <div className="dl-wrap">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-line/60">
          <div>
            <div className="dl-eyebrow">
              {lang === 'bn' ? 'বাংলাদেশের গন্তব্য অঞ্চল' : 'Destinations of Bangladesh'}
            </div>
            <h2 className="dl-h2 mb-0">
              <span>{lang === 'bn' ? 'বাংলাদেশের গন্তব্যগুলো,' : 'Destinations across Bangladesh,'}</span>{' '}
              <span className="serif">{lang === 'bn' ? 'আপনার গন্তব্য বেছে নিন।' : 'choose where you land.'}</span>
            </h2>
          </div>
          <p className="dl-lead max-w-md text-sm text-muted mb-0">
            {lang === 'bn'
              ? 'নিচের যেকোনো অঞ্চলে ক্লিক করে সেখানকার সৈকত, হ্রদ, পাহাড় ও স্পটগুলো অন্বেষণ করুন এবং সরাসরি বুকিংয়ে প্রবেশ করুন।'
              : 'Select a regional territory to drop into its local spots, stays, beach sunbeds, dining, and scenic viewpoints.'}
          </p>
        </div>

        {/* Destination Showcase Grid */}
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          {items.map((dest, idx) => {
            const badge =
              (dest.id === 'sundarbans' ? KIND_BADGES.MANGROVE : KIND_BADGES[dest.kind]) || {
                en: dest.kind,
                bn: dest.kind,
                color: dest.accent,
              };
            const isFullWidth = items.length % 2 === 1 && idx === items.length - 1;
            const live = dest.live;
            const isSeeded = hasLiveDestinations ? Boolean(live) : DEFAULT_SEEDED.has(dest.id);

            return (
              <div
                key={dest.id}
                className={`group relative flex flex-col overflow-hidden rounded-3xl glass-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-2xl ${
                  isFullWidth ? 'lg:col-span-2' : ''
                }`}
              >
                {/* Visual Media Header */}
                <div
                  className={`relative w-full overflow-hidden bg-surface-alt ${
                    isFullWidth ? 'aspect-[16/9] lg:aspect-[21/9] min-h-[240px]' : 'aspect-[16/9]'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/media/places/${dest.hero}.webp`}
                    alt={dest.name}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/10" />

                  {/* Status pill */}
                  <div className="absolute left-4 top-4 flex items-center gap-2">
                    {!isSeeded ? (
                      <span className="rounded-full border border-white/22 bg-[#071316]/78 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md shadow-sm">
                        {lang === 'bn' ? 'শীঘ্রই আসছে' : 'Coming soon'}
                      </span>
                    ) : live ? (
                      <span className="rounded-full border border-white/22 bg-[#071316]/78 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md shadow-sm">
                        {live.spotCount} {lang === 'bn' ? 'স্পট' : 'spots'}
                      </span>
                    ) : null}
                  </div>

                  {/* Territory kind badge */}
                  <div className="absolute right-4 top-4">
                    <span
                      className="rounded-full border border-white/20 px-3 py-1 text-xs font-bold text-white shadow-md backdrop-blur-md"
                      style={{ backgroundColor: badge.color }}
                    >
                      {lang === 'bn' ? badge.bn : badge.en}
                    </span>
                  </div>

                  {/* Title & Tagline overlay */}
                  <div className="absolute inset-x-0 bottom-0 p-6 md:p-8 text-white">
                    <div className="flex items-center gap-2">
                      <span className="font-bn text-sm text-white/90">{dest.bn}</span>
                    </div>
                    <h3 className="mt-1 text-2xl font-extrabold md:text-3xl tracking-tight">
                      {dest.name}
                    </h3>
                    <p className="mt-1 text-xs text-white/85 line-clamp-1 max-w-xl">
                      {lang === 'bn' ? dest.tagBn : dest.tag}
                    </p>
                  </div>
                </div>

                {/* Destination Spots & Quick Actions */}
                <div className="flex flex-1 flex-col p-6 md:p-8">
                  <div className="grid grid-cols-1 gap-3 pb-4 border-b border-line text-xs sm:grid-cols-2 sm:gap-4">
                    <div>
                      <span className="text-muted block font-medium">Best Season</span>
                      <span className="font-bold text-fg mt-0.5 block">{dest.best}</span>
                    </div>
                    <div>
                      <span className="text-muted block font-medium">Getting There</span>
                      <span className="font-bold text-fg mt-0.5 block">{dest.getThere}</span>
                    </div>
                  </div>

                  {/* Spot pills inside this destination */}
                  <div className="mt-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-2.5">
                      Key Spots ({dest.spots.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {dest.spots.map((spot) =>
                        isSeeded ? (
                          <Link
                            key={spot.id}
                            href={`/d/${dest.id}/s/${spot.id}`}
                            className="glass-tile inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-fg transition-colors hover:bg-action-bg hover:text-action-fg"
                          >
                            <MapPin className="size-3 text-primary group-hover:text-current" />
                            {lang === 'bn' ? spot.bn : spot.name}
                          </Link>
                        ) : (
                          <span
                            key={spot.id}
                            className="glass-tile inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-muted"
                          >
                            <MapPin className="size-3" />
                            {lang === 'bn' ? spot.bn : spot.name}
                          </span>
                        ),
                      )}
                    </div>
                  </div>

                  {/* Primary CTA */}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4 mt-6 border-t border-line">
                    <span className="text-xs text-muted">
                      {isSeeded
                        ? 'Full territory guide, stays & activities'
                        : lang === 'bn'
                          ? 'এই অঞ্চলটি শীঘ্রই যুক্ত হচ্ছে'
                          : 'Destination onboarding in progress'}
                    </span>
                    {isSeeded ? (
                      <Link
                        href={`/d/${dest.id}`}
                        data-fly
                        data-flyimg={`/media/places/${dest.hero}.webp`}
                        className="inline-flex items-center gap-2 rounded-xl bg-action-bg px-5 py-2.5 text-xs font-bold text-action-fg shadow-md transition-all hover:bg-[#148f85]"
                      >
                        Explore {dest.name} <ArrowRight className="size-3.5" />
                      </Link>
                    ) : (
                      <span className="glass-tile inline-flex cursor-not-allowed items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-muted">
                        {lang === 'bn' ? 'শীঘ্রই আসছে' : 'Coming soon'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
