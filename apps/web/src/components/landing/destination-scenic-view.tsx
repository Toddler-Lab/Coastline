'use client';

import React, { useState } from 'react';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import type { InventoryResult } from '@/lib/places-server';
import { useLanguage } from '@/components/patterns/language';
import { useNavigate } from '@/components/ui/progress-line';
import { PlaceBar } from '@/components/shell/place-bar';
import { ServiceNavBar } from '@/components/shell/service-nav-bar';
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
 * Destination hub (design.md §7.2): the PhotoHero (morphed from the card that opened it, WP-47),
 * then the overview sections, or one place-bar section (spots, book, know, help) on its own.
 */
export function DestinationDroneView({
  destination,
  inventory,
  section,
}: DestinationDroneViewProps) {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const [selectedSpotIdx, setSelectedSpotIdx] = useState(0);

  return (
    <div className="relative w-full pb-8 text-fg" data-accent={destination.accent}>
      <DestinationHero destination={destination} lang={lang} compact={Boolean(section)} />

      <div className="mt-5 space-y-5 px-4 sm:px-6 lg:px-8">
        <PlaceBar destination={destination} />
        {section === 'book' && (
          <ServiceNavBar destinationSlug={destination.slug} activeService="all" />
        )}
        {/* Overview (design.md §7.2): spots in 3D, book, about and help, in that order. */}
        {!section && (
          <>
            <div className={PANEL}>
              <TerrainSpots3D destination={destination} lang={lang} />
            </div>
            <div className={PANEL}>
              <DestinationBook destination={destination} inventory={inventory} lang={lang} />
            </div>
            <div className={PANEL}>
              <DestinationSupport destination={destination} lang={lang} section="know" />
            </div>
            <div className={PANEL}>
              <DestinationSupport destination={destination} lang={lang} section="help" />
            </div>
          </>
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
