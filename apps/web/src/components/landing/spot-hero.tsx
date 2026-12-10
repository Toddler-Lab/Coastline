'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/components/patterns/language';
import { cn } from '@/lib/cn';
import { PHOTO_SHADE } from './destination-hero';

export interface SpotHeroSpot {
  slug: string;
  name: string;
  nameBn?: string | null;
  kind: string;
  img: string;
}

export interface SpotHeroProps {
  destinationSlug: string;
  destinationName: string;
  destinationNameBn?: string | null;
  spots: SpotHeroSpot[];
  currentSlug: string;
  nameBn?: string | null;
  kindLabel: string;
  description?: string | null;
  coords: string;
  alt?: string;
  bestTime?: string | null;
  headerAction?: React.ReactNode;
}

/**
 * Spot hero, interim v3 (WP-41): each spot photo is a layer that cross-fades on hover or focus of
 * its chip, under Photo Shade. WP-47 replaces it with PhotoHero and the card-to-hero morph.
 */
export function SpotHero({
  destinationSlug,
  destinationName,
  destinationNameBn,
  spots,
  currentSlug,
  nameBn,
  kindLabel,
  description,
  coords,
  alt,
  bestTime,
  headerAction,
}: SpotHeroProps) {
  const { lang } = useLanguage();
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);

  const currentIdx = Math.max(
    0,
    spots.findIndex((spot) => spot.slug === currentSlug),
  );
  const activeIdx = previewIdx ?? currentIdx;
  const currentName = lang === 'bn' && nameBn ? nameBn : spots[currentIdx]?.name;

  return (
    <section
      className="relative isolate mx-3 mt-3 flex min-h-[min(78dvh,720px)] flex-col justify-between overflow-hidden rounded-xl text-on-media"
      aria-label={`${lang === 'bn' ? destinationNameBn || destinationName : destinationName} spot hero`}
    >
      <div aria-hidden="true" className="absolute inset-0 -z-20">
        {spots.map((spot, idx) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={spot.slug}
            src={spot.img}
            alt=""
            loading={idx === currentIdx ? 'eager' : 'lazy'}
            className="absolute inset-0 size-full object-cover transition-opacity duration-[var(--t-slow)] ease-[var(--ease)]"
            style={{ opacity: idx === activeIdx ? 1 : 0 }}
          />
        ))}
      </div>
      <div aria-hidden="true" className={cn('absolute inset-0 -z-10', PHOTO_SHADE)} />

      <div className="flex items-center justify-between gap-3 px-5 pt-24 sm:px-10 md:pt-28">
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-2 overflow-x-auto whitespace-nowrap text-caption"
        >
          <Link
            href="/"
            className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
          >
            {lang === 'bn' ? 'বাংলাদেশ' : 'Bangladesh'}
          </Link>
          <span aria-hidden>/</span>
          <Link
            href={`/d/${destinationSlug}`}
            className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
          >
            {lang === 'bn' && destinationNameBn ? destinationNameBn : destinationName}
          </Link>
          <span aria-hidden>/</span>
          <span className="truncate">{currentName}</span>
        </nav>
        {headerAction ? <div className="flex-none">{headerAction}</div> : null}
      </div>

      <div className="px-5 pb-8 sm:px-10 sm:pb-12">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-caption">
          <span className="rounded-full bg-field-pill px-3 py-1 text-ink">{kindLabel}</span>
          <span className="py-1 tabular">{coords}</span>
          {alt ? <span className="py-1 tabular">ALT {alt} M</span> : null}
          {bestTime ? (
            <span className="py-1">
              {lang === 'bn' ? 'সেরা সময়' : 'Best time'}: {bestTime}
            </span>
          ) : null}
        </div>

        <h1 className="mt-3 max-w-[16ch] text-[clamp(40px,5.4vw,76px)] font-extrabold leading-[0.98] tracking-[-0.035em]">
          {currentName}
        </h1>
        {lang === 'bn' && nameBn ? (
          <p className="mt-1 text-body">{spots[currentIdx]?.name}</p>
        ) : nameBn ? (
          <p lang="bn" className="mt-1 text-body">
            {nameBn}
          </p>
        ) : null}
        {description ? <p className="mt-3 max-w-[680px] text-body">{description}</p> : null}

        <div
          className="mt-5 flex gap-2.5 overflow-x-auto pb-1 scrollbar-none"
          role="group"
          aria-label="Spots in this destination"
        >
          {spots.map((spot, idx) => (
            <Link
              key={spot.slug}
              href={`/d/${destinationSlug}/s/${spot.slug}`}
              aria-current={idx === currentIdx ? 'page' : undefined}
              onMouseEnter={() => setPreviewIdx(idx)}
              onMouseLeave={() => setPreviewIdx(null)}
              onFocus={() => setPreviewIdx(idx)}
              onBlur={() => setPreviewIdx(null)}
              className={cn(
                'flex min-h-[52px] shrink-0 items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-[18px] text-label transition-transform duration-[var(--t-fast)] hover:-translate-y-0.5 active:scale-95',
                idx === currentIdx ? 'bg-action-bg text-action-fg' : 'bg-field-pill text-ink',
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={spot.img}
                alt=""
                loading="lazy"
                className="size-10 rounded-full object-cover"
              />
              <span>{lang === 'bn' && spot.nameBn ? spot.nameBn : spot.name}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
