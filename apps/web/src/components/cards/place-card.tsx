'use client';

import { ViewTransition, useEffect } from 'react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { cn } from '@/lib/cn';
import { NavLink } from '@/components/ui/progress-line';
import { installMorphReset, morphName, setPendingMorph, type MorphKind } from '@/lib/morph';
import { placeHero } from '@/lib/place-media';
import { useTilt } from '@/lib/use-tilt';

export interface PlaceCardProps {
  kind: MorphKind;
  slug: string;
  href: string;
  photo: string;
  title: string;
  /** A second name line, e.g. the Bangla name. */
  altTitle?: string | null;
  detail?: string | null;
  /** Wider photo for rails; compact for lists. */
  size?: 'rail' | 'compact';
  className?: string;
}

/**
 * A photo card that opens a place (design.md §3.6, §8): lifts and tilts toward a fine pointer,
 * presses to 0.97, shows a loading veil while the next page loads, and its photo morphs into that
 * page's hero. Tilt is off on touch, in `lite` mode and under reduced motion (`useTilt`); the morph
 * becomes a cross-fade in `lite` and a fade under reduced motion (globals.css).
 */
export function PlaceCard({
  kind,
  slug,
  href,
  photo,
  title,
  altTitle,
  detail,
  size = 'rail',
  className,
}: PlaceCardProps) {
  const tilt = useTilt<HTMLAnchorElement>();
  const name = morphName(kind, slug);
  useEffect(installMorphReset, []);
  return (
    <NavLink
      ref={tilt.ref}
      href={href}
      veil
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      onClick={() =>
        setPendingMorph({ name, photo, href, from: window.location.pathname, at: Date.now() })
      }
      data-place-card={kind}
      className={cn(
        'group relative block overflow-hidden rounded-lg bg-surface shadow-1 ring-1 ring-line',
        'transition-[translate,scale,box-shadow,transform] duration-[var(--t-fast)] ease-[var(--ease)]',
        '[transform:perspective(900px)_rotateX(var(--tilt-x,0deg))_rotateY(var(--tilt-y,0deg))]',
        'hover:-translate-y-1 hover:shadow-2 active:scale-[0.97] active:shadow-1',
        className,
      )}
    >
      <div
        className={cn(
          'relative overflow-hidden',
          size === 'rail' ? 'aspect-[4/5]' : 'aspect-[4/3]',
        )}
      >
        <ViewTransition name={name} share="morph" default="none">
          {/* eslint-disable-next-line @next/next/no-img-element -- local or API photo */}
          <img
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
          />
        </ViewTransition>
      </div>
      <div className="space-y-0.5 px-4 pb-4 pt-3">
        <h3 className="text-title text-ink">{title}</h3>
        {altTitle ? <p className="text-body-sm text-muted">{altTitle}</p> : null}
        {detail ? <p className="line-clamp-2 text-body-sm text-muted">{detail}</p> : null}
      </div>
    </NavLink>
  );
}

/** DestinationCard (design.md §8): a destination's photo card; it morphs into the hub hero. */
export function DestinationCard({
  destination,
  lang,
  className,
}: {
  destination: DestinationSummaryDto;
  lang: 'en' | 'bn';
  className?: string;
}) {
  const primary = lang === 'bn' && destination.nameBn ? destination.nameBn : destination.name;
  const secondary = lang === 'bn' ? destination.name : destination.nameBn;
  return (
    <PlaceCard
      kind="destination"
      slug={destination.slug}
      href={`/d/${destination.slug}`}
      photo={placeHero(destination)}
      title={primary}
      altTitle={secondary}
      detail={destination.tagline}
      className={className}
    />
  );
}
