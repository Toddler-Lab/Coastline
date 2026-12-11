'use client';

import { useMemo } from 'react';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { PinScene, type SceneSafeArea } from './pin-scene';

/** Bangladesh, framed so every destination is on screen. */
const BANGLADESH: [[number, number], [number, number]] = [
  [88.0, 20.7],
  [92.7, 26.6],
];

/** Clear space under the glass top bar. */
const TOP_BAR_CLEARANCE = 96;
/** The least band the map is framed into, and the least width for a side column. */
const MIN_BAND = 140;
const MIN_COLUMN = 320;

/**
 * Camera padding that frames the country in the part of the hero the content leaves free
 * (`[data-hero-content]`: headline, text, search form, chips).
 * - Wide screens: the column right of the headline and text, above the search form.
 * - Narrow screens: the band above the headline (at least MIN_BAND px). Pins there stay tappable
 *   because the content block lets clicks through outside its controls.
 * - An open preview card (`[data-hero-preview]`) is kept clear too, so the chosen pin lands
 *   beside it (wide) or below it (narrow).
 */
const heroSafeArea: SceneSafeArea = (container) => {
  const box = container.getBoundingClientRect();
  const content = container.closest('section')?.querySelector('[data-hero-content]');
  if (!content) return { top: TOP_BAR_CLEARANCE, right: 24, bottom: box.height / 2, left: 24 };

  const form = content.querySelector('form')?.getBoundingClientRect();
  // The text's own extent, not its block box (a caption's box spans the whole hero).
  const text = [...content.querySelectorAll('h1, p')].map((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect();
  });
  const textRight = Math.max(box.left, ...text.map((r) => r.right)) - box.left;
  const controlsTop = (form?.top ?? content.getBoundingClientRect().top) - box.top;
  const preview = container
    .closest('section')
    ?.querySelector('[data-hero-preview]')
    ?.getBoundingClientRect();

  if (box.width - textRight - 24 >= MIN_COLUMN) {
    const left = textRight + 24;
    const beside = preview ? box.right - preview.left + 16 : 40;
    return {
      top: TOP_BAR_CLEARANCE,
      // Keep at least a pin's width between the text and the card.
      right: Math.min(beside, box.width - left - 140),
      bottom: Math.max(24, box.height - controlsTop + 24),
      left,
    };
  }
  const top = preview
    ? Math.max(TOP_BAR_CLEARANCE, preview.bottom - box.top + 12)
    : TOP_BAR_CLEARANCE;
  const contentTop = content.getBoundingClientRect().top - box.top;
  const bottom = Math.min(box.height - contentTop + 16, box.height - top - MIN_BAND);
  return { top, right: 24, bottom: Math.max(24, bottom), left: 24 };
};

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
      view={{ kind: 'bounds', bounds: BANGLADESH }}
      safeArea={heroSafeArea}
      focusZoom={9.5}
      // A gentler tilt at country zoom keeps neighbouring destinations apart on screen.
      pitch={40}
      interactive={false}
      label={lang === 'bn' ? 'বাংলাদেশের ত্রিমাত্রিক মানচিত্র' : '3D map of Bangladesh'}
    />
  );
}
