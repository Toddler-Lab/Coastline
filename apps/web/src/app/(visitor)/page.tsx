import type { Metadata } from 'next';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import { getViewer } from '@/lib/session';
import {
  currentDestinationSlug,
  loadDestination,
  loadDestinations,
  loadInventory,
  type InventoryResult,
} from '@/lib/places-server';
import { buildSearchIndex } from '@/lib/search';
import { DroneLandingView } from '@/components/landing/explore-landing-view';
import type { NextTrip } from '@/components/landing/home-sections';
import { loadTrips } from '@/lib/trips-server';
import { getLanguage } from '@/lib/i18n-server';
import { dhakaDateKey, relativeDateLabel } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Explore Bangladesh from above | Coastline',
  description:
    'An independent platform for Bangladesh travel. Book stays, food, sunbeds, and experiences across Bangladesh destinations.',
};

const EMPTY: InventoryResult = { spots: [], hotels: [], venues: [], failed: [], offline: false };

export default async function ExplorePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = searchParams ? await searchParams : {};
  const viewer = await getViewer();
  const { destinations, offline } = await loadDestinations(viewer.userId);
  const requested = typeof query.destination === 'string' ? query.destination : null;
  const slug =
    requested && destinations.some((destination) => destination.slug === requested)
      ? requested
      : await currentDestinationSlug(destinations);

  let destination: DestinationDetailDto | null = null;
  let inventory = EMPTY;
  if (slug) {
    [destination, inventory] = await Promise.all([
      loadDestination(slug, viewer.userId).catch(() => null),
      loadInventory(viewer.userId, slug),
    ]);
  }
  const index = buildSearchIndex(destinations, destination, inventory);

  // Continue row (design.md §7.1): the signed-in visitor's next upcoming trip.
  let nextTrip: NextTrip | null = null;
  if (viewer.user) {
    const lang = await getLanguage();
    const { trips } = await loadTrips(viewer.userId, lang);
    const next = trips
      .filter((trip) => trip.phase === 'UPCOMING')
      .sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
    if (next) {
      nextTrip = {
        ref: next.ref,
        title: next.title,
        when: `${relativeDateLabel(next.dateKey, dhakaDateKey(), lang)} · ${next.timeLabel}`,
      };
    }
  }

  return (
    <DroneLandingView
      destinations={destinations}
      destination={destination}
      inventory={inventory}
      searchIndex={index}
      loadFailed={offline}
      nextTrip={nextTrip}
    />
  );
}
