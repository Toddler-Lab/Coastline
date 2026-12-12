'use client';

import { ViewTransition, useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Sheet } from '@/components/ui/sheet';
import { Play } from '@/components/ui/icons';
import { placeholderWasShown, setPendingMorph, usePendingMorph } from '@/lib/morph';
import { CroppedVideo } from './cropped-video';

/** Text over photographs sits on the Photo Shade gradient (apps/web/DESIGN.md). */
export const PHOTO_SHADE =
  'bg-[linear-gradient(180deg,rgb(8_20_16/0.55)_0%,rgb(8_20_16/0.42)_34%,rgb(8_20_16/0.68)_64%,rgb(8_20_16/0.88)_100%)]';

/** The hero box, shared with the hub skeleton so a morph lands where the real hero renders. */
export const PHOTO_HERO_BOX =
  'relative isolate mx-3 mt-3 flex min-h-[min(72dvh,640px)] items-end overflow-hidden rounded-xl';

/**
 * The photo layer of a hero, named for the card-to-hero morph. `default="none"` keeps it still on
 * unrelated transitions; `share="morph"` is the class the morph CSS targets (globals.css).
 */
export function HeroPhoto({
  photo,
  morph,
  share = 'morph',
}: {
  photo: string;
  morph?: string;
  /**
   * `morph` for a card flying in; `settle` when the real hero replaces the skeleton's copy of the
   * same photo in the same box (a quick swap with no second blur).
   */
  share?: 'morph' | 'settle';
}) {
  // eslint-disable-next-line @next/next/no-img-element -- local or API photo, sized by CSS
  const img = <img src={photo} alt="" className="absolute inset-0 size-full object-cover" />;
  return (
    <div aria-hidden className="absolute inset-0 -z-20">
      {morph ? (
        <ViewTransition name={morph} share={share} default="none">
          <div className="absolute inset-0">{img}</div>
        </ViewTransition>
      ) : (
        img
      )}
    </div>
  );
}

/**
 * PhotoHero (design.md §7.2–7.3, WP-47): a real photo under Photo Shade with the page's title and
 * status on top. The photo morphs from the card that opened the page. On desktop, an optional
 * "Watch flyover" opens the destination's drone clip in a dialog, cropped like the home hero's so
 * the source watermark never shows. Hub heroes stay photos.
 */
export function PhotoHero({
  photo,
  morph,
  label,
  flyover,
  lang,
  children,
  className,
}: {
  photo: string;
  morph?: string;
  /** Accessible name of the hero region. */
  label: string;
  flyover?: { src: string; title: string } | null;
  lang: 'en' | 'bn';
  children: ReactNode;
  className?: string;
}) {
  const [watching, setWatching] = useState(false);
  // The real hero has arrived: the card's photo is no longer needed by the hub skeleton.
  const pending = usePendingMorph();
  // Arriving from a card: the skeleton already shows this photo here, so the hand-over settles.
  const [settle] = useState(() =>
    Boolean(morph && pending?.name === morph && placeholderWasShown(morph)),
  );
  useEffect(() => {
    if (morph && pending?.name === morph) setPendingMorph(null);
  }, [morph, pending]);
  return (
    <section aria-label={label} className={cn(PHOTO_HERO_BOX, className)}>
      <HeroPhoto photo={photo} morph={morph} share={settle ? 'settle' : 'morph'} />
      <div aria-hidden className={cn('pointer-events-none absolute inset-0 -z-10', PHOTO_SHADE)} />

      {flyover ? (
        <>
          <button
            type="button"
            onClick={() => setWatching(true)}
            className="glass absolute right-4 top-[calc(var(--topbar-h)+28px)] hidden min-h-11 items-center gap-2 rounded-full px-4 text-label text-ink lg:inline-flex"
          >
            <Play aria-hidden className="size-4" />
            {lang === 'bn' ? 'ড্রোনে দেখুন' : 'Watch flyover'}
          </button>
          <Sheet
            open={watching}
            onClose={() => setWatching(false)}
            title={flyover.title}
            className="lg:max-w-4xl"
          >
            {watching ? (
              <CroppedVideo
                src={flyover.src}
                poster={photo}
                requested
                lang={lang}
                className="aspect-video w-full rounded-md bg-ink"
              />
            ) : null}
          </Sheet>
        </>
      ) : null}

      <div className="w-full px-5 pb-8 text-on-media sm:px-10 sm:pb-12">{children}</div>
    </section>
  );
}

/** Status chip on a hero photo (light pill, readable over any photo). */
export const HERO_STATUS_CHIP =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full bg-field-pill px-4 text-label text-ink';
