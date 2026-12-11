'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import { cn } from '@/lib/cn';
import { placeHero } from '@/lib/place-media';
import { spotKindLabel } from '@/lib/places';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback-states';
import { X } from '@/components/ui/icons';
import { PinScene } from './pin-scene';
import type { SceneState } from './use-scene-gate';

type View = '3d' | 'list';

/**
 * "Spots in 3D" below the destination hero (design.md §7.2): the destination's terrain with spot
 * pins to orbit and tap, and a list toggle. The list is the keyboard alternative and the only
 * view in `lite` mode or without WebGL. While the scene loads, the destination photo shows.
 */
export function TerrainSpots3D({
  destination,
  lang,
}: {
  destination: DestinationDetailDto;
  lang: 'en' | 'bn';
}) {
  const [view, setView] = useState<View>('3d');
  const [scene, setScene] = useState<SceneState | 'shown'>('waiting');
  const [selected, setSelected] = useState<string | null>(null);

  const name = (p: { name: string; nameBn?: string | null }) =>
    lang === 'bn' && p.nameBn ? p.nameBn : p.name;
  const spots = destination.spots;
  const sceneOff = scene === 'off';
  const showList = view === 'list' || sceneOff;
  const spot = spots.find((s) => s.slug === selected) ?? null;

  const pins = useMemo(
    () =>
      destination.spots.map((s) => ({
        id: s.slug,
        label: lang === 'bn' && s.nameBn ? s.nameBn : s.name,
        accent: destination.accent,
        latitude: s.latitude,
        longitude: s.longitude,
      })),
    [destination, lang],
  );

  const title = lang === 'bn' ? 'ত্রিমাত্রিক স্পট' : 'Spots in 3D';

  return (
    <section
      className="px-5 py-8 sm:px-8 sm:py-10"
      aria-labelledby="spots-3d-title"
      data-accent={destination.accent}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2
          id="spots-3d-title"
          className="text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em]"
        >
          {sceneOff ? (lang === 'bn' ? 'স্পটসমূহ' : 'Spots') : title}
        </h2>
        {!sceneOff && spots.length > 0 ? (
          <div
            className="flex gap-2"
            role="group"
            aria-label={lang === 'bn' ? 'দেখার ধরন' : 'View'}
          >
            <button
              type="button"
              className={buttonClass('secondary')}
              aria-pressed={view === '3d'}
              onClick={() => setView('3d')}
            >
              {lang === 'bn' ? 'থ্রিডি' : '3D'}
            </button>
            <button
              type="button"
              className={buttonClass('secondary')}
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
            >
              {lang === 'bn' ? 'তালিকা' : 'List'}
            </button>
          </div>
        ) : null}
      </div>

      {spots.length === 0 ? (
        <EmptyState title={lang === 'bn' ? 'এখনও কোনো স্পট নেই' : 'No spots listed yet'} />
      ) : (
        <>
          <div
            className={cn(
              'relative h-[min(62vh,540px)] overflow-hidden rounded-lg bg-surface-alt ring-1 ring-line',
              (showList || sceneOff) && 'hidden',
            )}
          >
            {scene !== 'shown' ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- fallback photo while the scene loads */}
                <img
                  src={placeHero(destination)}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 size-full object-cover opacity-60"
                />
                <p
                  role="status"
                  className="glass absolute bottom-4 left-4 rounded-full px-4 py-2 text-body-sm text-ink"
                >
                  {lang === 'bn' ? 'ত্রিমাত্রিক ভূখণ্ড লোড হচ্ছে…' : 'Loading 3D terrain…'}
                </p>
              </>
            ) : null}
            <PinScene
              className="absolute inset-0"
              pins={pins}
              selectedId={selected}
              onSelect={setSelected}
              view={{ kind: 'fit-pins' }}
              focusZoom={12.5}
              interactive
              label={`${name(destination)} · ${title}`}
              onStateChange={setScene}
            />
            {spot ? (
              <div
                role="group"
                aria-label={name(spot)}
                className="glass absolute bottom-4 left-4 z-10 w-[min(20rem,calc(100%-2rem))] overflow-hidden rounded-float text-ink"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- spot preview photo */}
                <img src={placeHero(spot)} alt="" className="h-28 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label={lang === 'bn' ? 'প্রিভিউ বন্ধ করুন' : 'Close preview'}
                  className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-surface text-ink shadow-1"
                >
                  <X aria-hidden className="size-4" />
                </button>
                <div className="space-y-1 p-4">
                  <p className="text-caption text-muted">{spotKindLabel(spot.kind, lang)}</p>
                  <p className="text-title">{name(spot)}</p>
                  <Link
                    href={`/d/${destination.slug}/s/${spot.slug}`}
                    className={cn(buttonClass(), 'mt-2 w-full')}
                  >
                    {lang === 'bn' ? 'স্পট গাইড' : 'Spot guide'}
                  </Link>
                </div>
              </div>
            ) : null}
          </div>

          {showList ? (
            <ul
              className="grid gap-3 sm:grid-cols-2"
              aria-label={lang === 'bn' ? 'স্পটসমূহ' : 'Spots'}
            >
              {spots.map((s) => (
                <li key={s.slug}>
                  <Link
                    href={`/d/${destination.slug}/s/${s.slug}`}
                    className="flex min-h-16 items-center gap-3 rounded-lg bg-surface p-2 pr-4 shadow-1 ring-1 ring-line transition-transform duration-[var(--t-fast)] hover:-translate-y-0.5 active:scale-[0.97]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- spot thumbnail */}
                    <img
                      src={placeHero(s)}
                      alt=""
                      loading="lazy"
                      className="size-14 shrink-0 rounded-md object-cover"
                    />
                    <span className="min-w-0">
                      <span className="block text-label text-ink">{name(s)}</span>
                      <span className="block text-caption text-muted">
                        {spotKindLabel(s.kind, lang)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </section>
  );
}
