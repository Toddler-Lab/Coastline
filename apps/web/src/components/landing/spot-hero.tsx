'use client';
import { NavLink } from '@/components/ui/progress-line';

import React from 'react';
import { useLanguage } from '@/components/patterns/language';
import { AlertTriangle, Clock, Ticket } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { morphName } from '@/lib/morph';
import { HERO_STATUS_CHIP, PhotoHero } from '@/components/heroes/photo-hero';

export interface SpotHeroSpot {
  slug: string;
  name: string;
  nameBn?: string | null;
  kind: string;
  img: string;
}

export interface SpotHeroStatus {
  alert?: { title: string; severity: 'INFO' | 'CAUTION' | 'DANGER' | string } | null;
  /** Entry price, or "Free entry". */
  entry: string;
  hours?: string | null;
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
  status: SpotHeroStatus;
  compact?: boolean;
}

/**
 * Spot hero (design.md §7.3, WP-47): the spot's photo, morphed from the card that opened it, with
 * the name, Bangla name, kind and the status line (current alert, entry price or free, hours).
 * The chips below move to the destination's other spots.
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
  status,
  compact = false,
}: SpotHeroProps) {
  const { lang } = useLanguage();
  const current = spots.find((s) => s.slug === currentSlug) ?? spots[0]!;
  const name = lang === 'bn' && nameBn ? nameBn : current.name;
  const destination = lang === 'bn' && destinationNameBn ? destinationNameBn : destinationName;

  return (
    <PhotoHero
      photo={current.img}
      morph={morphName('spot', current.slug)}
      label={name}
      lang={lang}
      className={compact ? 'min-h-[260px] sm:min-h-[280px]' : undefined}
    >
      <nav
        aria-label="Breadcrumb"
        className="mb-3 flex min-w-0 items-center gap-2 overflow-x-auto whitespace-nowrap text-caption"
      >
        <NavLink
          href="/"
          className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
        >
          {lang === 'bn' ? 'বাংলাদেশ' : 'Bangladesh'}
        </NavLink>
        <span aria-hidden>/</span>
        <NavLink
          href={`/d/${destinationSlug}`}
          className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
        >
          {destination}
        </NavLink>
        <span aria-hidden>/</span>
        <span className="truncate">{name}</span>
      </nav>

      <span className="inline-flex rounded-full bg-field-pill px-3 py-1 text-caption text-ink">
        {kindLabel}
      </span>
      <h1
        className={cn(
          'mt-3 max-w-[16ch] font-extrabold leading-[0.98] tracking-[-0.035em]',
          compact ? 'text-[clamp(30px,4vw,48px)]' : 'text-[clamp(40px,5.4vw,76px)]',
        )}
      >
        {name}
      </h1>
      {lang === 'bn' && nameBn ? (
        <p className="mt-1 text-body">{current.name}</p>
      ) : nameBn ? (
        <p lang="bn" className="mt-1 font-[family-name:var(--font-bn-display)] text-title-lg">
          {nameBn}
        </p>
      ) : null}
      {description ? <p className="mt-3 max-w-[680px] text-body">{description}</p> : null}

      <ul className="mt-5 flex flex-wrap gap-2.5" aria-label={lang === 'bn' ? 'অবস্থা' : 'Status'}>
        {status.alert ? (
          <li>
            <span
              className={cn(
                HERO_STATUS_CHIP,
                status.alert.severity === 'DANGER' ? 'text-danger' : 'text-warn',
              )}
            >
              <AlertTriangle aria-hidden className="size-4" />
              {status.alert.title}
            </span>
          </li>
        ) : null}
        <li>
          <span className={HERO_STATUS_CHIP}>
            <Ticket aria-hidden className="size-4" />
            {status.entry}
          </span>
        </li>
        {status.hours ? (
          <li>
            <span className={HERO_STATUS_CHIP}>
              <Clock aria-hidden className="size-4" />
              {status.hours}
            </span>
          </li>
        ) : null}
      </ul>

      {spots.length > 1 ? (
        <div
          className="mt-5 flex gap-2.5 overflow-x-auto pb-1 scrollbar-none"
          role="group"
          aria-label={lang === 'bn' ? 'এই গন্তব্যের স্পট' : 'Spots in this destination'}
        >
          {spots.map((spot) => (
            <NavLink
              key={spot.slug}
              href={`/d/${destinationSlug}/s/${spot.slug}`}
              aria-current={spot.slug === current.slug ? 'page' : undefined}
              className={cn(
                'flex min-h-[52px] shrink-0 items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-[18px] text-label transition-transform duration-[var(--t-fast)] hover:-translate-y-0.5 active:scale-95',
                spot.slug === current.slug
                  ? 'bg-action-bg text-action-fg'
                  : 'bg-field-pill text-ink',
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 40 px spot photo chip */}
              <img
                src={spot.img}
                alt=""
                loading="lazy"
                className="size-10 rounded-full object-cover"
              />
              <span>{lang === 'bn' && spot.nameBn ? spot.nameBn : spot.name}</span>
            </NavLink>
          ))}
        </div>
      ) : null}
    </PhotoHero>
  );
}
