'use client';
import { NavLink } from '@/components/ui/progress-line';

import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import { placeHero } from '@/lib/place-media';
import { spotKindLabel } from '@/lib/places';
import { EmptyState } from '@/components/ui/feedback-states';
import { DiscoveryMap } from '@/components/map/discovery-map';
import { useState } from 'react';

export function DestinationSpotHub({
  destination,
  selectedSpotIdx,
  onSelectSpot,
  onJumpToListings,
  lang,
}: {
  destination: DestinationDetailDto;
  selectedSpotIdx: number;
  onSelectSpot: (idx: number, slug: string) => void;
  onJumpToListings: (slug: string) => void;
  lang: 'en' | 'bn';
}) {
  const [map, setMap] = useState(false);
  const spot = destination.spots[selectedSpotIdx] ?? destination.spots[0];
  const name = (p: { name: string; nameBn?: string | null }) =>
    lang === 'bn' ? p.nameBn || p.name : p.name;
  return (
    <section className="py-6 sm:py-8" id="spots">
      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em]">
            {name(destination)} · {lang === 'bn' ? 'স্পট' : 'Spots'}
          </h2>
          <div className="flex gap-2" aria-label={lang === 'bn' ? 'দেখার ধরন' : 'View'}>
            <button
              className={buttonClass('secondary')}
              aria-pressed={!map}
              onClick={() => setMap(false)}
            >
              {lang === 'bn' ? 'তালিকা' : 'List'}
            </button>
            <button
              className={buttonClass('secondary')}
              aria-pressed={map}
              onClick={() => setMap(true)}
            >
              {lang === 'bn' ? 'ম্যাপ' : 'Map'}
            </button>
          </div>
        </div>
        {!spot ? (
          <EmptyState title={lang === 'bn' ? 'এখনও কোনো স্পট নেই' : 'No spots listed yet'} />
        ) : map ? (
          <DiscoveryMap
            items={destination.spots.map((s) => ({
              id: s.slug,
              title: name(s),
              latitude: s.latitude,
              longitude: s.longitude,
              href: `/d/${destination.slug}/s/${s.slug}`,
            }))}
            label={name(destination)}
          />
        ) : (
          <>
            <div
              className="bleed-row mb-4 flex gap-3 overflow-x-auto pb-1 scrollbar-none"
              aria-label={lang === 'bn' ? 'স্পট বাছুন' : 'Choose a spot'}
            >
              {destination.spots.map((s, idx) => (
                <button
                  key={s.slug}
                  className={cn(
                    'flex min-h-14 shrink-0 items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-4 text-label ring-1 transition-colors duration-[var(--t-fast)]',
                    s.slug === spot.slug
                      ? 'bg-action-bg text-action-fg ring-transparent'
                      : 'bg-surface text-ink ring-line hover:bg-surface-alt',
                  )}
                  aria-pressed={s.slug === spot.slug}
                  onClick={() => onSelectSpot(idx, s.slug)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={placeHero(s)} alt="" className="size-10 rounded-full object-cover" />
                  <span>{name(s)}</span>
                </button>
              ))}
            </div>
            <div className="bg-surface shadow-1 ring-1 ring-line overflow-hidden rounded-3xl md:grid md:grid-cols-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={placeHero(spot)} alt={name(spot)} className="h-72 w-full object-cover" />
              <div className="space-y-4 p-6">
                <p className="text-sm text-muted">{spotKindLabel(spot.kind, lang)}</p>
                <h3 className="text-3xl font-bold">{name(spot)}</h3>
                <p>{spot.description}</p>
                <p className="text-sm text-muted">{spot.entryInfo}</p>
                <div className="flex flex-wrap gap-3">
                  <NavLink pendingStyle="button" className={buttonClass()} href={`/d/${destination.slug}/s/${spot.slug}`}>
                    {lang === 'bn' ? 'স্পট গাইড' : 'Spot guide'}
                  </NavLink>
                  <button
                    className={buttonClass('secondary')}
                    onClick={() => onJumpToListings(spot.slug)}
                  >
                    {lang === 'bn' ? 'বুকিং ও সেবা' : 'Bookings and services'}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
