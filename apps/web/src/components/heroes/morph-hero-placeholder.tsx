'use client';

import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { useEffect } from 'react';
import { markPlaceholderShown, pendingMorphFor, usePendingMorph } from '@/lib/morph';
import { HeroPhoto, PHOTO_HERO_BOX, PHOTO_SHADE } from './photo-hero';

/**
 * The hero slot of the hub skeleton. While a pressed card's page loads, it shows that card's photo
 * under the card's view-transition name, so the card morphs into the hero at once instead of
 * waiting for the data (see lib/morph.ts). Otherwise it is a plain skeleton block. The generic page
 * skeleton uses it too, because leaving the home page shows that skeleton before the hub's own.
 */
export function MorphHeroPlaceholder({
  onlyWhenPending = false,
}: {
  /** Render nothing unless a card's photo is morphing (for the generic page skeleton). */
  onlyWhenPending?: boolean;
} = {}) {
  const pending = usePendingMorph();
  const pathname = usePathname();
  const forThisPage = pending && pendingMorphFor(pending, pathname) ? pending : null;
  const shownName = forThisPage ? forThisPage.name : null;
  useEffect(() => {
    if (shownName) markPlaceholderShown(shownName);
  }, [shownName]);
  if (!forThisPage) {
    if (onlyWhenPending) return null;
    return (
      <div
        data-part="hero"
        className="skeleton mx-3 mt-3 min-h-[min(72dvh,640px)] rounded-xl"
        aria-hidden="true"
      />
    );
  }
  return (
    <div
      data-part="hero"
      data-morph={forThisPage.name}
      aria-hidden="true"
      className={PHOTO_HERO_BOX}
    >
      <HeroPhoto photo={forThisPage.photo} morph={forThisPage.name} />
      <div className={cn('absolute inset-0 -z-10', PHOTO_SHADE)} />
    </div>
  );
}
