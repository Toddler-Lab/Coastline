'use client';

import React, { useState } from 'react';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import type { InventoryResult } from '@/lib/places-server';
import { useLanguage } from '@/components/patterns/language';
import { useNavigate } from '@/components/ui/progress-line';
import { DestinationHero } from './destination-hero';
import { DestinationSpotHub } from './destination-spot-hub';
import { DestinationSupport } from './destination-support';
import { ScrollReveal } from './scroll-reveal';
import { DestinationBook } from './destination-book';
import { TerrainSpots3D } from '@/components/scenes/terrain-spots-3d';

export interface DestinationDroneViewProps {
  destination: DestinationDetailDto;
  inventory: InventoryResult;
  slug: string;
  section?: 'spots' | 'book' | 'know' | 'help';
}

/** Content panel on the v3 light tokens (never glass on content). */
const PANEL =
  'mx-auto max-w-[1200px] overflow-hidden rounded-lg bg-surface shadow-1 ring-1 ring-line';

/**
 * Destination hub, interim v3 layout (WP-41): photo hero and light panels, with Spots in 3D below
 * the hero on the overview (WP-46). WP-47 rebuilds the hub with PhotoHero and the card-to-hero
 * morph; the video backdrop and Lite/HD toggle are gone.
 */
export function DestinationDroneView({
  destination,
  inventory,
  slug,
  section,
}: DestinationDroneViewProps) {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const [selectedSpotIdx, setSelectedSpotIdx] = useState(0);

  const isCoxsBazar =
    destination.slug === 'coxs-bazar' ||
    destination.slug === 'coxs' ||
    slug === 'coxs-bazar' ||
    slug === 'coxs';

  return (
    <div className="relative w-full pb-8 text-fg" data-accent={destination.accent}>
      <DestinationHero destination={destination} lang={lang} isCoxsBazar={isCoxsBazar} />

      <div className="mt-5 space-y-5 px-4 sm:px-6 lg:px-8">
        {!section && (
          <div className={PANEL}>
            <TerrainSpots3D destination={destination} lang={lang} />
          </div>
        )}

        {section === 'spots' && (
          <ScrollReveal>
            <div className={PANEL}>
              <DestinationSpotHub
                destination={destination}
                selectedSpotIdx={selectedSpotIdx}
                onSelectSpot={(idx) => {
                  setSelectedSpotIdx(idx);
                }}
                onJumpToListings={(spotSlug) => {
                  navigate.push(`/d/${destination.slug}/stay?spot=${encodeURIComponent(spotSlug)}`);
                }}
                lang={lang}
              />
            </div>
          </ScrollReveal>
        )}

        {section === 'book' && (
          <ScrollReveal>
            <div className={PANEL}>
              <DestinationBook destination={destination} inventory={inventory} lang={lang} />
            </div>
          </ScrollReveal>
        )}

        {(section === 'know' || section === 'help') && (
          <ScrollReveal>
            <div className={PANEL}>
              <DestinationSupport destination={destination} lang={lang} section={section} />
            </div>
          </ScrollReveal>
        )}
      </div>
    </div>
  );
}
