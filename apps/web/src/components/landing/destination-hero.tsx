'use client';

import React from 'react';
import Link from 'next/link';
import { NavLink } from '@/components/ui/progress-line';
import {
  AlertTriangle,
  Calendar,
  Compass,
  MapPin,
  Navigation,
  ShieldCheck,
} from '@/components/ui/icons';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import { translate } from '@/lib/i18n';
import { placeHero } from '@/lib/place-media';
import { cn } from '@/lib/cn';

export interface DestinationHeroProps {
  destination: DestinationDetailDto;
  lang: 'en' | 'bn';
  isCoxsBazar: boolean;
}

/** Text over photographs sits on the Photo Shade gradient (DESIGN.md Shade-Not-Overlay Rule). */
export const PHOTO_SHADE =
  'bg-[linear-gradient(180deg,rgb(8_20_16/0.30)_0%,rgb(8_20_16/0)_26%,rgb(8_20_16/0.10)_42%,rgb(8_20_16/0.72)_100%)]';

const HERO_CHIP =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-label transition-transform duration-[var(--t-fast)] active:scale-95';

/**
 * Destination hero, interim v3 (WP-41): a real photo with Photo Shade and light chips.
 * WP-47 replaces it with PhotoHero and the card-to-hero morph.
 */
export function DestinationHero({ destination, lang, isCoxsBazar }: DestinationHeroProps) {
  const topAlert = destination.topAlert ?? destination.alerts?.[0] ?? null;

  const bestSeason = destination.content?.bestTime?.split('.')[0] || '—';
  const gettingThere = destination.content?.gettingThere?.split('.')[0] || '—';
  const spotCount = destination.spots.length;

  const pulse = [
    { icon: Calendar, label: lang === 'bn' ? 'সেরা সময়' : 'Best season', value: bestSeason },
    { icon: Navigation, label: lang === 'bn' ? 'যাতায়াত' : 'Getting there', value: gettingThere },
    {
      icon: Compass,
      label: lang === 'bn' ? 'সক্রিয় স্পট' : 'Spot hubs',
      value:
        lang === 'bn'
          ? `${spotCount}টি পর্যটন স্থান`
          : `${spotCount} destinations inside ${destination.name}`,
    },
    {
      icon: ShieldCheck,
      label: lang === 'bn' ? 'নিরাপত্তা ও সহায়তা' : 'On-spot help',
      value: isCoxsBazar
        ? lang === 'bn'
          ? '৯৯৯ জরুরি সেবা ও বিচ ডেস্ক'
          : '999 Emergency & Beach Desk'
        : lang === 'bn'
          ? '৯৯৯ জাতীয় জরুরি সেবা'
          : '999 National Emergency',
    },
  ];

  return (
    <>
      <header
        className="relative isolate mx-3 mt-3 flex min-h-[min(72dvh,640px)] items-end overflow-hidden rounded-xl"
        aria-label={`${destination.name} Masthead`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- local photo, sized by CSS */}
        <img
          src={placeHero(destination)}
          alt=""
          className="absolute inset-0 -z-20 size-full object-cover"
        />
        <div aria-hidden className={cn('absolute inset-0 -z-10', PHOTO_SHADE)} />

        <div className="w-full px-5 pb-8 text-on-media sm:px-10 sm:pb-12">
          <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-caption">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
            >
              {lang === 'bn' ? 'বাংলাদেশ' : 'Bangladesh'}
            </Link>
            <span aria-hidden>/</span>
            <span>{destination.name}</span>
          </nav>

          <h1 className="max-w-[16ch] text-[clamp(40px,5.4vw,76px)] font-extrabold leading-[0.98] tracking-[-0.035em]">
            {destination.name}
          </h1>
          <div lang="bn" className="mt-1 text-title">
            {destination.nameBn}
          </div>
          <p className="mt-3 max-w-[46ch] text-body">{destination.tagline}</p>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <NavLink
              href={`/d/${destination.slug}/spots`}
              className={cn(HERO_CHIP, 'bg-action-bg text-action-fg shadow-action')}
            >
              <MapPin aria-hidden className="size-4" />
              {lang === 'bn' ? `${spotCount}টি স্পট দেখুন` : `Explore ${spotCount} spots`}
            </NavLink>
            <NavLink
              href={`/d/${destination.slug}/stay`}
              className={cn(HERO_CHIP, 'bg-field-pill text-ink')}
            >
              {lang === 'bn' ? 'বুকিং ও সেবা' : 'Stays & Dining'}
            </NavLink>
            <NavLink
              href={`/d/${destination.slug}/help`}
              className={cn(HERO_CHIP, 'bg-field-pill text-ink')}
            >
              {lang === 'bn' ? 'সহায়তা ও জরুরি' : 'Help & 999'}
            </NavLink>
          </div>
        </div>
      </header>

      <div className="px-3 sm:px-4">
        <div className="mx-auto mt-5 flex max-w-[1200px] flex-col gap-5">
          {topAlert ? (
            <div
              className={cn(
                'flex gap-3 rounded-md px-4 py-3',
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
          ) : null}

          <div
            className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-line shadow-1 ring-1 ring-line md:grid-cols-4"
            role="region"
            aria-label="Destination overview"
          >
            {pulse.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3 bg-surface p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-primary-soft text-primary">
                  <Icon aria-hidden className="size-5" />
                </span>
                <div className="min-w-0">
                  <span className="block text-caption text-muted">{label}</span>
                  <span className="block text-label text-fg">{value}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
