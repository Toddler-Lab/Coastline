'use client';

import Link from 'next/link';
import type { DestinationSummaryDto } from '@coastline/api-contracts';
import { MapPin } from '@/components/ui/icons';

interface SpotPill {
  destSlug: string;
  en: string;
  bn: string;
  tagEn: string;
  tagBn: string;
}

const SPOT_PILLS: SpotPill[] = [
  { destSlug: 'coxs-bazar', en: 'Laboni Beach', bn: 'লাবনী বিচ', tagEn: 'Sunbeds & Dining', tagBn: 'সানবেড ও খাবার' },
  { destSlug: 'coxs-bazar', en: 'Inani Coral Coast', bn: 'ইনানী প্রবাল সৈকত', tagEn: 'Scenic & Photos', tagBn: 'দৃশ্য ও ফটো' },
  { destSlug: 'coxs-bazar', en: 'Sugandha Point', bn: 'সুগন্ধা পয়েন্ট', tagEn: 'Seafood & Stays', tagBn: 'সিফুড ও থাকা' },
  { destSlug: 'coxs-bazar', en: 'Himchari Cliffs', bn: 'হিমছড়ি পাহাড়', tagEn: 'Marine Drive', tagBn: 'মেরিন ড্রাইভ' },
  { destSlug: 'sylhet', en: 'Ratargul Swamp Forest', bn: 'রাতারগুল জলাবন', tagEn: 'Boat Trips', tagBn: 'নৌভ্রমণ' },
  { destSlug: 'sylhet', en: 'Jaflong River', bn: 'জাফলং নদী', tagEn: 'Hill Views', tagBn: 'পাহাড়ি দৃশ্য' },
  { destSlug: 'rangamati', en: 'Kaptai Lake', bn: 'কাপ্তাই হ্রদ', tagEn: 'Lake Charters', tagBn: 'হ্রদ ভ্রমণ' },
  { destSlug: 'rangamati', en: 'Shuvolong Falls', bn: 'শুভলং ঝরনা', tagEn: 'Guided Tours', tagBn: 'গাইডেড ট্যুর' },
  { destSlug: 'bandarban', en: 'Nilgiri & Chimbuk', bn: 'নীলগিরি ও চিম্বুক', tagEn: 'Cloud Peaks', tagBn: 'মেঘের পাহাড়' },
  { destSlug: 'sundarbans', en: 'Karamjal Sanctuary', bn: 'করমজল অভয়ারণ্য', tagEn: 'Mangrove Cruises', tagBn: 'ম্যানগ্রোভ ভ্রমণ' },
];

export function CoastalSpotMarquee({
  lang = 'en',
  destinations = [],
  liteMode = false,
}: {
  lang?: 'en' | 'bn';
  destinations?: DestinationSummaryDto[];
  liteMode?: boolean;
}) {
  const bn = lang === 'bn';
  const seededSlugs = new Set(destinations.map((d) => d.slug));
  const visibleItems =
    seededSlugs.size > 0
      ? SPOT_PILLS.filter((item) => seededSlugs.has(item.destSlug))
      : SPOT_PILLS;

  if (visibleItems.length === 0) return null;

  const renderPill = (item: SpotPill, key: string) => (
    <Link
      key={key}
      href={`/d/${item.destSlug}`}
      className="mx-2 inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-full border border-[var(--glass-edge)] bg-[var(--glass-surface)] px-4 py-2 text-body-sm backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary-soft/40"
    >
      <span className="size-2 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]" aria-hidden />
      <MapPin aria-hidden className="size-3.5 text-primary" />
      <span className="font-semibold text-fg">{bn ? item.bn : item.en}</span>
      <span className="text-caption text-muted">· {bn ? item.tagBn : item.tagEn}</span>
    </Link>
  );

  if (liteMode) {
    return (
      <div
        aria-label={bn ? 'জনপ্রিয় স্পটসমূহ' : 'Popular coastal and hill spots'}
        className="mx-auto my-4 flex max-w-[1280px] flex-wrap justify-center gap-2 px-4"
      >
        {visibleItems.map((item) => renderPill(item, item.en))}
      </div>
    );
  }

  return (
    <div
      aria-label={bn ? 'জনপ্রিয় স্পটসমূহ' : 'Popular coastal and hill spots'}
      className="dl-marquee-mask mx-auto my-5 max-w-[1280px] overflow-hidden py-1"
    >
      <div className="dl-marquee-track">
        {visibleItems.map((item) => renderPill(item, `a-${item.en}`))}
        {visibleItems.map((item) => renderPill(item, `b-${item.en}`))}
      </div>
    </div>
  );
}
