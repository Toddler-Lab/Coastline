'use client';

import { usePathname } from 'next/navigation';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import { SectionTabs } from '@/components/patterns/section-tabs';
import { useLanguage } from '@/components/patterns/language';

export function PlaceRouteNavigation({ destination }: { destination: DestinationDetailDto }) {
  const pathname = usePathname();
  const { lang } = useLanguage();
  const bn = lang === 'bn';
  const match = pathname.match(/^(\/d\/[^/]+\/s\/([^/]+))/);
  const base = match?.[1] ?? `/d/${destination.slug}`;
  const currentSpotSlug = match?.[2];
  const currentSpot = currentSpotSlug
    ? destination.spots.find((s) => s.slug === currentSpotSlug)
    : undefined;
  const hasSunbeds =
    destination.slug === 'coxs-bazar' ||
    destination.spots.some((s) => Boolean(s.beachPointCode));

  const tabs = match
    ? [
        { id: 'overview', label: bn ? 'পরিচিতি' : 'Overview', href: base },
        { id: 'book', label: bn ? 'বুকিং' : 'Explore & Book', href: `${base}/book` },
        ...(currentSpot?.beachPointCode
          ? [{ id: 'sunbeds', label: bn ? 'সানবেড' : 'Sunbeds', href: `${base}/sunbeds` }]
          : hasSunbeds
            ? [
                {
                  id: 'sunbeds',
                  label: bn ? 'সানবেড' : 'Sunbeds',
                  href: `/d/${destination.slug}/sunbeds`,
                },
              ]
            : []),
        { id: 'rides', label: bn ? 'রাইড' : 'Rides', href: `${base}/rides` },
        {
          id: 'photographers',
          label: bn ? 'ফটোগ্রাফার' : 'Photographers',
          href: `/d/${destination.slug}/photographers`,
        },
        { id: 'know', label: bn ? 'জানুন' : 'Before You Go', href: `${base}/know` },
        { id: 'help', label: bn ? 'সহায়তা' : 'Help & Safety', href: `${base}/help` },
      ]
    : [
        { id: 'overview', label: bn ? 'পরিচিতি' : 'Overview', href: base },
        { id: 'spots', label: bn ? 'স্পটসমূহ' : 'Spots', href: `${base}/spots` },
        { id: 'stay', label: bn ? 'থাকা' : 'Stays', href: `${base}/stay` },
        { id: 'food', label: bn ? 'খাবার' : 'Dining', href: `${base}/food` },
        ...(hasSunbeds
          ? [{ id: 'sunbeds', label: bn ? 'সানবেড' : 'Sunbeds', href: `${base}/sunbeds` }]
          : []),
        { id: 'rides', label: bn ? 'রাইড' : 'Rides', href: `${base}/rides` },
        { id: 'activities', label: bn ? 'অ্যাক্টিভিটি' : 'Activities', href: `${base}/activities` },
        {
          id: 'photographers',
          label: bn ? 'ফটোগ্রাফার' : 'Photographers',
          href: `${base}/photographers`,
        },
        { id: 'know', label: bn ? 'জানুন' : 'Know', href: `${base}/know` },
        { id: 'help', label: bn ? 'সহায়তা' : 'Help', href: `${base}/help` },
      ];
  return <SectionTabs label={bn ? 'গন্তব্যের পেজসমূহ' : 'Destination pages'} tabs={tabs} />;
}
