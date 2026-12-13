'use client';

import {
  ViewTransition,
  startTransition,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
} from 'react';
import type { DestinationDetailDto, SpotSummaryDto } from '@coastline/api-contracts';
import { cn } from '@/lib/cn';
import { localizeDigits } from '@/lib/format';
import {
  PENDING_MORPH_TTL_MS,
  installMorphReset,
  morphName,
  setPendingMorph,
} from '@/lib/morph';
import { placeHero } from '@/lib/place-media';
import { spotKindLabel } from '@/lib/places';
import { useLite } from '@/lib/use-motion';
import { useTilt } from '@/lib/use-tilt';
import { PlaceCard } from '@/components/cards/place-card';
import { MorphFlight } from '@/components/heroes/morph-flight';
import { DiscoveryMap } from '@/components/map/discovery-map';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback-states';
import { ArrowRight } from '@/components/ui/icons';
import { NavLink, useNavigate } from '@/components/ui/progress-line';

type ShowcaseView = 'cards' | 'map';

const OVERVIEW_CARD_LIMIT = 5;

function isPlainActivation(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

function spotNames(spot: Pick<SpotSummaryDto, 'name' | 'nameBn'>, lang: 'en' | 'bn') {
  const primary = lang === 'bn' && spot.nameBn ? spot.nameBn : spot.name;
  const candidate = lang === 'bn' ? spot.name : spot.nameBn;
  const secondary = candidate && candidate !== primary ? candidate : null;
  return { primary, secondary };
}

/**
 * Editorial photo-first showcase of a destination's spots with an on-demand OpenStreetMap view.
 * Replaces the featureless DEM terrain mesh while preserving shared-element spot morphs.
 */
export function DestinationSpotsShowcase({
  destination,
  lang,
}: {
  destination: DestinationDetailDto;
  lang: 'en' | 'bn';
}) {
  const [view, setView] = useState<ShowcaseView>('cards');
  const lite = useLite();
  const effectiveView: ShowcaseView = lite ? 'cards' : view;
  const spots = destination.spots;

  const destName =
    lang === 'bn' && destination.nameBn ? destination.nameBn : destination.name;
  const heading = lang === 'bn' ? `${destName}-এ স্পটসমূহ` : `Spots in ${destName}`;
  const visibleSpots = spots.slice(0, OVERVIEW_CARD_LIMIT);
  const hasOverflow = spots.length > OVERVIEW_CARD_LIMIT;

  const mapPins = useMemo(
    () =>
      spots.map((s) => ({
        id: s.slug,
        title: spotNames(s, lang).primary,
        latitude: s.latitude,
        longitude: s.longitude,
        href: `/d/${destination.slug}/s/${s.slug}`,
      })),
    [destination.slug, lang, spots],
  );

  return (
    <section
      className="space-y-5 py-4 sm:space-y-6 sm:py-8"
      aria-labelledby="destination-spots-title"
      data-accent={destination.accent}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="destination-spots-title"
          className="text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em]"
        >
          {heading}
        </h2>

        {spots.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {hasOverflow ? (
              <NavLink
                href={`/d/${destination.slug}/spots`}
                className={buttonClass('ghost')}
              >
                {lang === 'bn'
                  ? `সব ${localizeDigits(spots.length, lang)}টি স্পট`
                  : `All ${spots.length} spots`}
              </NavLink>
            ) : null}

            {!lite ? (
              <div
                className="flex gap-2"
                role="group"
                aria-label={lang === 'bn' ? 'দেখার ধরন' : 'View'}
              >
                <button
                  type="button"
                  className={buttonClass('secondary')}
                  aria-pressed={effectiveView === 'cards'}
                  onClick={() => setView('cards')}
                >
                  {lang === 'bn' ? 'কার্ড' : 'Cards'}
                </button>
                <button
                  type="button"
                  className={buttonClass('secondary')}
                  aria-pressed={effectiveView === 'map'}
                  onClick={() => setView('map')}
                >
                  {lang === 'bn' ? 'ম্যাপ' : 'Map'}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {spots.length === 0 ? (
        <EmptyState
          title={lang === 'bn' ? 'এখনও কোনো স্পট নেই' : 'No spots listed yet'}
        />
      ) : effectiveView === 'map' ? (
        <DiscoveryMap items={mapPins} label={destName} />
      ) : (
        <SpotBentoList
          destinationSlug={destination.slug}
          spots={visibleSpots}
          lang={lang}
        />
      )}
    </section>
  );
}

function SpotBentoList({
  destinationSlug,
  spots,
  lang,
}: {
  destinationSlug: string;
  spots: SpotSummaryDto[];
  lang: 'en' | 'bn';
}) {
  const listLabel = lang === 'bn' ? 'স্পটসমূহ' : 'Spots';

  if (spots.length === 1) {
    const only = spots[0]!;
    return (
      <ul className="max-w-3xl" aria-label={listLabel}>
        <li>
          <FeaturedSpotCard destinationSlug={destinationSlug} spot={only} lang={lang} />
        </li>
      </ul>
    );
  }

  if (spots.length === 2) {
    return (
      <ul className="grid gap-4 sm:grid-cols-2" aria-label={listLabel}>
        {spots.map((spot) => {
          const { primary, secondary } = spotNames(spot, lang);
          return (
            <li key={spot.slug}>
              <PlaceCard
                kind="spot"
                slug={spot.slug}
                href={`/d/${destinationSlug}/s/${spot.slug}`}
                photo={placeHero(spot)}
                title={primary}
                altTitle={secondary}
                detail={spotKindLabel(spot.kind, lang)}
                size="compact"
              />
            </li>
          );
        })}
      </ul>
    );
  }

  const [lead, ...rest] = spots;

  return (
    <ul
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-label={listLabel}
    >
      {lead ? (
        <li className="sm:col-span-2 lg:col-span-2 lg:row-span-2">
          <FeaturedSpotCard
            destinationSlug={destinationSlug}
            spot={lead}
            lang={lang}
            className="h-full"
          />
        </li>
      ) : null}

      {rest.map((spot) => {
        const { primary, secondary } = spotNames(spot, lang);
        return (
          <li key={spot.slug}>
            <PlaceCard
              kind="spot"
              slug={spot.slug}
              href={`/d/${destinationSlug}/s/${spot.slug}`}
              photo={placeHero(spot)}
              title={primary}
              altTitle={secondary}
              detail={spotKindLabel(spot.kind, lang)}
              size="compact"
            />
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Full-bleed lead spot card using Coastline's Photo Shade rule and shared-element morph.
 */
function FeaturedSpotCard({
  destinationSlug,
  spot,
  lang,
  className,
}: {
  destinationSlug: string;
  spot: SpotSummaryDto;
  lang: 'en' | 'bn';
  className?: string;
}) {
  const tilt = useTilt<HTMLAnchorElement>();
  const navigate = useNavigate();
  const href = `/d/${destinationSlug}/s/${spot.slug}`;
  const photo = placeHero(spot);
  const name = morphName('spot', spot.slug);
  const [flying, setFlying] = useState(false);

  useEffect(installMorphReset, []);

  useEffect(() => {
    if (!flying) return;
    navigate.push(href);
    const timer = window.setTimeout(() => setFlying(false), PENDING_MORPH_TTL_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flying]);

  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainActivation(event)) return;
    setPendingMorph({ name, photo, href, from: window.location.pathname, at: Date.now() });
    if (typeof document.startViewTransition !== 'function') return;
    event.preventDefault();
    startTransition(() => setFlying(true));
  };

  const { primary, secondary } = spotNames(spot, lang);
  const summary = spot.entryInfo || spot.description;
  const kindLabel = spotKindLabel(spot.kind, lang);

  const img = (
    // eslint-disable-next-line @next/next/no-img-element -- local or API photo
    <img
      src={photo}
      alt=""
      loading="lazy"
      decoding="async"
      className="absolute inset-0 size-full object-cover transition-transform duration-[var(--t-slow)] ease-[var(--ease)] group-hover:scale-[1.03]"
    />
  );

  return (
    <NavLink
      ref={tilt.ref}
      href={href}
      veil={!flying}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      onClick={onClick}
      data-place-card="spot"
      aria-busy={flying || undefined}
      className={cn(
        'group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-lg bg-surface-alt shadow-1 ring-1 ring-line sm:min-h-[360px] lg:min-h-[420px]',
        'transition-[translate,scale,box-shadow,transform] duration-[var(--t-fast)] ease-[var(--ease)]',
        '[transform:perspective(900px)_rotateX(var(--tilt-x,0deg))_rotateY(var(--tilt-y,0deg))]',
        'hover:-translate-y-1 hover:shadow-2 active:scale-[0.98] active:shadow-1',
        className,
      )}
    >
      <div className="absolute inset-0 overflow-hidden">
        {flying ? (
          img
        ) : (
          <ViewTransition name={name} share="morph" default="none">
            {img}
          </ViewTransition>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-photo-shade/85 via-photo-shade/30 to-transparent"
        />
      </div>

      <div className="relative z-[1] flex items-start justify-between p-4 sm:p-6">
        <span className="glass inline-flex h-[30px] items-center rounded-full px-3 text-caption text-ink">
          {kindLabel}
        </span>
      </div>

      <div className="relative z-[1] space-y-1.5 p-5 text-white sm:p-7">
        <h3 className="text-[clamp(24px,2.4vw,34px)] font-extrabold leading-[1.08] tracking-[-0.025em]">
          {primary}
        </h3>
        {secondary ? (
          <p className="text-body-sm font-semibold text-white/85">{secondary}</p>
        ) : null}
        {summary ? (
          <p className="line-clamp-2 max-w-[52ch] text-body-sm text-white/85">{summary}</p>
        ) : null}
        <span className="inline-flex items-center gap-1.5 pt-1 text-label text-white">
          {lang === 'bn' ? 'স্পট গাইড' : 'Spot guide'}
          <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>

      {flying ? (
        <>
          <span
            aria-hidden="true"
            data-pending-veil
            className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-surface/55"
          >
            <span className="size-7 animate-spin rounded-full border-[3px] border-primary/25 border-t-primary" />
          </span>
          <MorphFlight name={name} photo={photo} />
        </>
      ) : null}
    </NavLink>
  );
}
