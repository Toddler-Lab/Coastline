'use client';

import React, { useEffect, useState } from 'react';
import type { DestinationDetailDto, DestinationSummaryDto } from '@coastline/api-contracts';
import type { SearchEntry } from '@/lib/search';
import type { InventoryResult } from '@/lib/places-server';
import { cn } from '@/lib/cn';
import { useLanguage } from '@/components/patterns/language';
import { DroneStage } from './scenic-hero';
import { FixedVideoBackdrop } from './fixed-video-backdrop';
import { CoastalSpotMarquee } from './coastal-spot-marquee';
import { LandingTrustStrip } from './landing-trust-strip';
import { DestinationsSection } from './destinations-section';
import { ExploreServicesSection } from './explore-services-section';
import { LandingAccountSection } from './landing-account-section';
import { FlyTransitionListener } from './fly-transition';
import { ScrollReveal } from './scroll-reveal';

const LITE_MODE_KEY = 'coastline_lite_mode';

export interface DroneLandingViewProps {
  destinations: DestinationSummaryDto[];
  destination: DestinationDetailDto | null;
  searchIndex: SearchEntry[];
  inventory: InventoryResult | null;
}

export function DroneLandingView({
  destinations,
  destination,
  searchIndex,
}: DroneLandingViewProps) {
  const { lang } = useLanguage();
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

  return (
    <div
      className={cn('drone-landing-scope relative w-full text-fg', liteMode && 'dl-lite')}
      data-accent={destination?.accent ?? 'NEUTRAL'}
    >
      {/* Persistent fixed 4K scenic video in background */}
      <FixedVideoBackdrop
        video="bd_cinematic"
        poster="/media/places/bd_cinematic_poster.webp"
        liteMode={liteMode}
        scrimVariant="hero"
      />

      {/* Global fly-through transition animator */}
      {!liteMode ? <FlyTransitionListener /> : null}

      <div className="relative z-10">
        {/* 1. Scenic hero stage: Destination + Service launcher */}
        <DroneStage
          lang={lang}
          destinations={destinations}
          searchIndex={searchIndex}
          liteMode={liteMode}
          onToggleLite={toggleLiteMode}
        />

        {/* Glassmorphism scrolling content over persistent background video */}
        <div className="dl-glass-feed">
          {/* Iconic Bangladesh spot marquee */}
          <CoastalSpotMarquee lang={lang} destinations={destinations} liteMode={liteMode} />

          {/* 2. Platform trust & capabilities strip */}
          <ScrollReveal lite={liteMode}>
            <div className="dl-glass-panel mx-auto my-6 max-w-[1280px] rounded-3xl">
              <LandingTrustStrip lang={lang} liteMode={liteMode} />
            </div>
          </ScrollReveal>

          {/* 3. Destinations of Bangladesh */}
          <ScrollReveal lite={liteMode}>
            <div className="dl-glass-panel mx-auto my-6 max-w-[1280px] rounded-3xl">
              <DestinationsSection lang={lang} destinations={destinations} />
            </div>
          </ScrollReveal>

          {/* 4. Destination-scoped service showcase + Tour Planner */}
          <ScrollReveal lite={liteMode}>
            <div className="dl-glass-panel mx-auto my-6 max-w-[1280px] rounded-3xl">
              <ExploreServicesSection lang={lang} destinations={destinations} liteMode={liteMode} />
            </div>
          </ScrollReveal>

          {/* 5. Dedicated Sign in / Create account + Provider partner callout */}
          <ScrollReveal lite={liteMode}>
            <div className="dl-glass-panel mx-auto my-6 max-w-[1280px] rounded-3xl">
              <LandingAccountSection lang={lang} />
            </div>
          </ScrollReveal>
        </div>
      </div>
    </div>
  );
}
