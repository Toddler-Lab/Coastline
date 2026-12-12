'use client';

import type { DestinationDetailDto } from '@coastline/api-contracts';
import type { InventoryResult } from '@/lib/places-server';
import { listingSummaryToActivityItem } from '@/lib/activities-data';
import { SERVICE_KEYS, serviceHref, type ServiceKey } from '@/lib/services';
import {
  CardRow,
  CardRowItem,
  ServiceTile,
  ServiceTileGrid,
} from '@/components/patterns/spot-hub-sections';
import { ActivityCard } from '@/components/activities/activity-card';
import { EmptyState } from '@/components/ui/feedback-states';
import { Compass } from '@/components/ui/icons';

/**
 * The destination's Book tab (design.md §5.2, §6.1 `/d/[d]/book`): a chip for every service that
 * has active listings here, each opening the service list, plus popular listings.
 */
export function DestinationBook({
  destination,
  inventory,
  lang,
}: {
  destination: DestinationDetailDto;
  inventory: InventoryResult;
  lang: 'en' | 'bn';
}) {
  const offerings = inventory.offerings ?? [];
  const counts: Record<ServiceKey, number | undefined> = {
    stay: destination.services.stay,
    food: destination.services.food,
    sunbeds: destination.services.sunbeds,
    rides: offerings.filter((l) => l.type === 'RIDE').length || destination.services.rides,
    'things-to-do': offerings.filter((l) =>
      (['TOUR', 'ACTIVITY', 'BOAT', 'TICKET'] as const).includes(l.type as 'TOUR'),
    ).length,
    // Photographers come from their own marketplace; always offered.
    photographers: undefined,
  };
  const present = SERVICE_KEYS.filter((key) => key === 'photographers' || (counts[key] ?? 0) > 0);
  const popular = offerings
    .slice()
    .sort((a, b) => b.ratingAvg - a.ratingAvg)
    .slice(0, 8)
    .map(listingSummaryToActivityItem);
  const name = lang === 'bn' && destination.nameBn ? destination.nameBn : destination.name;

  return (
    <section id="book" className="space-y-5 py-4 sm:space-y-8 sm:py-8">
      <h2 className="text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em]">
        {lang === 'bn' ? `${name}-এ বুক করুন` : `Book in ${name}`}
      </h2>
      {present.length > 0 ? (
        <ServiceTileGrid>
          {present.map((service) => (
            <ServiceTile
              key={service}
              service={service}
              href={serviceHref(service, destination.slug)}
              count={counts[service]}
              lang={lang}
            />
          ))}
        </ServiceTileGrid>
      ) : (
        <EmptyState
          icon={Compass}
          title={lang === 'bn' ? 'এখনও কিছু বুক করার নেই' : 'Nothing to book here yet'}
          action={{
            label: lang === 'bn' ? 'স্পটগুলো দেখুন' : 'See the spots',
            href: `/d/${destination.slug}/spots`,
          }}
        />
      )}
      {popular.length > 0 ? (
        <div>
          <h3 className="mb-3 text-title">{lang === 'bn' ? 'জনপ্রিয়' : 'Popular'}</h3>
          <CardRow label={lang === 'bn' ? 'জনপ্রিয়' : 'Popular'} columns={4}>
            {popular.map((item, index) => (
              <CardRowItem key={item.slug}>
                <ActivityCard activity={item} index={index} showTypeBadge />
              </CardRowItem>
            ))}
          </CardRow>
        </div>
      ) : null}
    </section>
  );
}
