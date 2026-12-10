'use client';

import React from 'react';
import type { DestinationDetailDto, DestinationSummaryDto } from '@coastline/api-contracts';
import type { SearchEntry } from '@/lib/search';
import type { InventoryResult } from '@/lib/places-server';
import { useLanguage } from '@/components/patterns/language';
import { DroneStage } from './scenic-hero';
import { DestinationsSection } from './destinations-section';
import { ExploreServicesSection } from './explore-services-section';
import { ScrollReveal } from './scroll-reveal';

export interface DroneLandingViewProps {
  destinations: DestinationSummaryDto[];
  destination: DestinationDetailDto | null;
  searchIndex: SearchEntry[];
  inventory: InventoryResult | null;
}

/** Content panel on the v3 light tokens (design.md v3; never glass on content). */
const PANEL = 'mx-auto my-6 max-w-[1200px] rounded-lg bg-surface shadow-1 ring-1 ring-line';

/**
 * Home, interim v3 layout (WP-41). The photo hero, destinations and services stay until
 * WP-44 §44.6 rebuilds the home; the video, drone transitions and Lite/HD toggle are gone.
 */
export function DroneLandingView({
  destinations,
  destination,
  searchIndex,
}: DroneLandingViewProps) {
  const { lang } = useLanguage();

  return (
    <div className="relative w-full text-fg" data-accent={destination?.accent ?? 'NEUTRAL'}>
      <DroneStage lang={lang} destinations={destinations} searchIndex={searchIndex} />

      <div className="px-4 pb-12 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className={PANEL}>
            <DestinationsSection lang={lang} destinations={destinations} />
          </div>
        </ScrollReveal>

        <ScrollReveal>
          <div className={PANEL}>
            <ExploreServicesSection lang={lang} destinations={destinations} />
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
