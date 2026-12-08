'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import type { InventoryResult } from '@/lib/places-server';
import { cn } from '@/lib/cn';
import { placeHero } from '@/lib/place-media';
import { useLanguage } from '@/components/patterns/language';
import { FlyTransitionListener } from './fly-transition';
import { FixedVideoBackdrop } from './fixed-video-backdrop';
import { DestinationHero } from './destination-hero';
import { DestinationSpotHub } from './destination-spot-hub';
import { DestinationSupport } from './destination-support';
import { ScrollReveal } from './scroll-reveal';

const LITE_MODE_KEY = 'coastline_lite_mode';

export interface DestinationDroneViewProps {
  destination: DestinationDetailDto;
  inventory: InventoryResult;
  slug: string;
  section?: 'spots' | 'know' | 'help';
}

export function DestinationDroneView({ destination, slug, section }: DestinationDroneViewProps) {
  const { lang } = useLanguage();
  const router = useRouter();
  const [selectedSpotIdx, setSelectedSpotIdx] = useState(0);
  const [liteMode, setLiteMode] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LITE_MODE_KEY);
      if (saved === 'true' || saved === 'false') {
        setLiteMode(saved === 'true');
        return;
      }
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (conn?.saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setLiteMode(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const toggleLiteMode = () => {
    setLiteMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(LITE_MODE_KEY, String(next));
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  };

  const isCoxsBazar =
    destination.slug === 'coxs-bazar' ||
    destination.slug === 'coxs' ||
    slug === 'coxs-bazar' ||
    slug === 'coxs';

  const posterPath = placeHero(destination);

  return (
    <div
      className={cn('drone-landing-scope relative w-full text-fg', liteMode && 'dl-lite')}
      data-accent={destination.accent}
    >
      <FixedVideoBackdrop poster={posterPath} liteMode={liteMode} scrimVariant="destination" />

      {!liteMode ? <FlyTransitionListener /> : null}

      <div className="relative z-10 pb-8">
        <DestinationHero
          destination={destination}
          lang={lang}
          isCoxsBazar={isCoxsBazar}
          liteMode={liteMode}
          onToggleLite={toggleLiteMode}
        />

        <div className="dl-glass-feed mt-5 space-y-5">
          {section === 'spots' && (
            <ScrollReveal lite={liteMode}>
              <div className="dl-glass-panel mx-auto max-w-[1280px] rounded-3xl">
                <DestinationSpotHub
                  destination={destination}
                  selectedSpotIdx={selectedSpotIdx}
                  onSelectSpot={(idx) => {
                    setSelectedSpotIdx(idx);
                  }}
                  onJumpToListings={(spotSlug) => {
                    router.push(`/d/${destination.slug}/stay?spot=${encodeURIComponent(spotSlug)}`);
                  }}
                  lang={lang}
                />
              </div>
            </ScrollReveal>
          )}

          {(section === 'know' || section === 'help') && (
            <ScrollReveal lite={liteMode}>
              <div className="dl-glass-panel mx-auto max-w-[1280px] rounded-3xl overflow-hidden">
                <DestinationSupport destination={destination} lang={lang} section={section} />
              </div>
            </ScrollReveal>
          )}
        </div>
      </div>
    </div>
  );
}
