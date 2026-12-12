'use client';

import React from 'react';
import Link from 'next/link';
import { NavLink } from '@/components/ui/progress-line';
import { AlertTriangle, Calendar, MapPin } from '@/components/ui/icons';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import { translate } from '@/lib/i18n';
import { placeFlyover, placeHero } from '@/lib/place-media';
import { morphName } from '@/lib/morph';
import { cn } from '@/lib/cn';
import { HERO_STATUS_CHIP, PhotoHero } from '@/components/heroes/photo-hero';

export { PHOTO_SHADE } from '@/components/heroes/photo-hero';

export interface DestinationHeroProps {
  destination: DestinationDetailDto;
  lang: 'en' | 'bn';
  compact?: boolean;
}

/**
 * Destination hero (design.md §7.2, WP-47): the destination's photo, morphed from the card that
 * opened it, with the name, Bangla name, tagline and status chips (current alert, best time, spot
 * count), the optional desktop flyover, and the alert banner below.
 */
export function DestinationHero({ destination, lang, compact = false }: DestinationHeroProps) {
  const topAlert = destination.topAlert ?? destination.alerts?.[0] ?? null;
  // The chip shows the first clause; the full text is in About (design.md §7.2).
  const bestTime = destination.content?.bestTime?.split(/[.;]/)[0]?.trim() || null;
  const spotCount = destination.spots.length;
  const flyover = compact ? null : placeFlyover(destination.slug);

  return (
    <>
      <PhotoHero
        photo={placeHero(destination)}
        morph={morphName('destination', destination.slug)}
        label={destination.name}
        lang={lang}
        className={compact ? 'min-h-[260px] sm:min-h-[280px]' : undefined}
        flyover={
          flyover
            ? {
                src: flyover,
                title:
                  lang === 'bn'
                    ? `${destination.nameBn ?? destination.name}, আকাশ থেকে`
                    : `${destination.name} from above`,
              }
            : null
        }
      >
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-caption">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
          >
            {lang === 'bn' ? 'বাংলাদেশ' : 'Bangladesh'}
          </Link>
          <span aria-hidden>/</span>
          <span>{lang === 'bn' && destination.nameBn ? destination.nameBn : destination.name}</span>
        </nav>

        <h1
          className={cn(
            'max-w-[16ch] font-extrabold leading-[0.98] tracking-[-0.035em]',
            compact ? 'text-[clamp(30px,4vw,48px)]' : 'text-[clamp(40px,5.4vw,76px)]',
          )}
        >
          {destination.name}
        </h1>
        {destination.nameBn ? (
          <p lang="bn" className="mt-1 font-[family-name:var(--font-bn-display)] text-title-lg">
            {destination.nameBn}
          </p>
        ) : null}
        <p className="mt-3 max-w-[46ch] text-body">{destination.tagline}</p>

        {!compact ? (
          <ul
            className="mt-5 flex flex-wrap items-center gap-2.5"
            aria-label={lang === 'bn' ? 'অবস্থা' : 'Status'}
          >
            {topAlert ? (
              <li>
                <span
                  className={cn(
                    HERO_STATUS_CHIP,
                    topAlert.severity === 'DANGER' ? 'text-danger' : 'text-warn',
                  )}
                >
                  <AlertTriangle aria-hidden className="size-4" />
                  {topAlert.title}
                </span>
              </li>
            ) : null}
            {bestTime ? (
              <li>
                <span className={cn(HERO_STATUS_CHIP, 'max-w-full')} title={bestTime}>
                  <Calendar aria-hidden className="size-4 shrink-0" />
                  <span className="max-w-[44ch] truncate">{bestTime}</span>
                </span>
              </li>
            ) : null}
            <li>
              <NavLink
                href={`/d/${destination.slug}/spots`}
                className={cn(
                  HERO_STATUS_CHIP,
                  'bg-action-bg text-action-fg shadow-action transition-transform duration-[var(--t-fast)] active:scale-95',
                )}
              >
                <MapPin aria-hidden className="size-4" />
                {lang === 'bn' ? `${spotCount}টি স্পট দেখুন` : `Explore ${spotCount} spots`}
              </NavLink>
            </li>
          </ul>
        ) : null}
      </PhotoHero>

      {topAlert ? (
        <div className="px-3 sm:px-4">
          <div
            className={cn(
              'mx-auto mt-5 flex max-w-[1440px] gap-3 rounded-md px-4 py-3',
              topAlert.severity === 'DANGER'
                ? 'bg-danger-soft text-danger'
                : 'bg-warn-soft text-warn',
            )}
            role={topAlert.severity === 'DANGER' ? 'alert' : 'status'}
          >
            <AlertTriangle aria-hidden="true" className="size-5 shrink-0" />
            <div>
              <b>
                {topAlert.title}{' '}
                <span className="text-caption">
                  {translate(lang, `alert.${topAlert.severity}`)}
                </span>
              </b>
              {topAlert.body ? <div className="mt-1 text-body-sm">{topAlert.body}</div> : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
