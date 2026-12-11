'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import { markPlaceholderShown } from '@/lib/morph';
import { HeroPhoto, PHOTO_SHADE } from './photo-hero';

/**
 * Where a hub hero sits: below the top bar and the place bar, inset like `PHOTO_HERO_BOX`. The
 * real hero settles over this box, so a small difference on some layouts only shows as a short,
 * still adjustment.
 */
const FLIGHT_BOX =
  'pointer-events-none fixed inset-x-3 top-[calc(var(--topbar-h)+100px)] z-30 h-[min(72dvh,640px)] overflow-hidden rounded-xl';

/**
 * The pressed card's photo at the hero's place (WP-47). The card commits this itself, before it
 * navigates, so the card photo always has a partner to morph into, whatever Next commits first.
 * It belongs to the card's page and leaves with it; the hub skeleton or hero then settles over it.
 */
export function MorphFlight({ name, photo }: { name: string; photo: string }) {
  useEffect(() => {
    // The hero that follows settles over this copy instead of flying again.
    markPlaceholderShown(name);
  }, [name]);
  return createPortal(
    <div aria-hidden="true" data-morph-flight={name} className={FLIGHT_BOX}>
      <HeroPhoto photo={photo} morph={name} />
      <div className={cn('absolute inset-0 -z-10', PHOTO_SHADE)} />
    </div>,
    document.body,
  );
}
