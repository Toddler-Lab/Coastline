'use client';

import React from 'react';
import type { DestinationDetailDto, DestinationSummaryDto } from '@coastline/api-contracts';
import type { SearchEntry } from '@/lib/search';
import type { InventoryResult } from '@/lib/places-server';
import { useLanguage } from '@/components/patterns/language';
import { DroneStage } from './scenic-hero';
import { DestinationsSection } from './destinations-section';
import { ContinueRow, PlanBand, ServiceChips, type NextTrip } from './home-sections';
import { ErrorState } from '@/components/ui/feedback-states';

export interface DroneLandingViewProps {
  destinations: DestinationSummaryDto[];
  destination: DestinationDetailDto | null;
  searchIndex: SearchEntry[];
  inventory: InventoryResult | null;
  /** The destinations request failed: show an error with retry instead of empty sections. */
  loadFailed?: boolean;
  /** The signed-in visitor's next trip, for the Continue row. */
  nextTrip?: NextTrip | null;
}

/** Content panel on the v3 light tokens (design.md v3; never glass on content). */
const PANEL = 'mx-auto max-w-[1200px] rounded-lg bg-surface shadow-1 ring-1 ring-line';

/**
 * Home, interim v3 layout (WP-41). The photo hero, destinations and services stay until
 * WP-44 §44.6 rebuilds the home; the video, drone transitions and Lite/HD toggle are gone.
 */
export function DroneLandingView({
  destinations,
  destination,
  searchIndex,
  loadFailed = false,
  nextTrip = null,
}: DroneLandingViewProps) {
  const { lang, t } = useLanguage();

  return (
    <div className="relative w-full text-fg" data-accent={destination?.accent ?? 'NEUTRAL'}>
      <DroneStage lang={lang} destinations={destinations} searchIndex={searchIndex} />

      <div className="px-4 pb-12 sm:px-6 lg:px-8">
        {loadFailed ? (
          <ErrorState
            className="mx-auto my-6 max-w-[1200px]"
            title={t('Destinations did not load', 'গন্তব্যগুলো লোড হয়নি')}
            message={t(
              'We could not reach Coastline just now. Check your connection and try again.',
              'এই মুহূর্তে কোস্টলাইনে সংযোগ করা যায়নি। সংযোগ দেখে আবার চেষ্টা করুন।',
            )}
            retryHref="/"
            retryLabel={t('Try again', 'আবার চেষ্টা করুন')}
          />
        ) : (
          <div className="space-y-12 pt-8">
            {nextTrip ? <ContinueRow trip={nextTrip} lang={lang} /> : null}
            <div className={PANEL}>
              <DestinationsSection lang={lang} destinations={destinations} />
            </div>
            <ServiceChips destinations={destinations} lang={lang} />
            <PlanBand lang={lang} />
          </div>
        )}
      </div>
    </div>
  );
}
