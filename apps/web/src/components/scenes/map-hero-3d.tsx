'use client';

import { useMemo } from 'react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { PinScene } from './pin-scene';

/** Centre of Bangladesh, framed so every seeded destination is on screen. */
const BANGLADESH: [number, number] = [90.35, 23.55];

/**
 * Home hero backdrop: a tilted 3D map of Bangladesh with destination pins (design.md §7.1). It
 * sits above the photo poster, which stays the LCP element and the `lite` fallback. The keyboard
 * list alternative is the destination chip list in the hero.
 */
export function MapHero3D({
  destinations,
  lang,
  selected,
  onSelect,
  className,
}: {
  destinations: DestinationSummaryDto[];
  lang: 'en' | 'bn';
  selected: string | null;
  onSelect: (slug: string) => void;
  className?: string;
}) {
  const pins = useMemo(
    () =>
      destinations.map((d) => ({
        id: d.slug,
        label: lang === 'bn' && d.nameBn ? d.nameBn : d.name,
        detail: (lang === 'bn' ? d.name : d.nameBn) ?? undefined,
        accent: d.accent,
        latitude: d.latitude,
        longitude: d.longitude,
      })),
    [destinations, lang],
  );

  if (pins.length === 0) return null;
  return (
    <PinScene
      className={className}
      pins={pins}
      selectedId={selected}
      onSelect={onSelect}
      view={{ kind: 'center', center: BANGLADESH, zoom: 5.7 }}
      focusZoom={9.5}
      interactive={false}
      label={lang === 'bn' ? 'বাংলাদেশের ত্রিমাত্রিক মানচিত্র' : '3D map of Bangladesh'}
    />
  );
}
