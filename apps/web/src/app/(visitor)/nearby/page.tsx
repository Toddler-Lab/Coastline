import type { Metadata } from 'next';
import { getViewer } from '@/lib/session';
import {
  currentDestinationSlug,
  loadDestination,
  loadDestinations,
  loadNearby,
} from '@/lib/places-server';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { NearbyExplorer } from '@/components/patterns/nearby-explorer';

export const metadata: Metadata = { title: 'Nearby' };

export default async function NearbyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const viewer = await getViewer();
  const { destinations } = await loadDestinations(viewer.userId);
  const slug =
    (typeof query.destination === 'string' ? query.destination : null) ??
    (await currentDestinationSlug(destinations)) ??
    'coxs-bazar';
  const dest = await loadDestination(slug, viewer.userId).catch(() => null);

  const lat =
    typeof query.lat === 'string' && Number.isFinite(Number(query.lat))
      ? Number(query.lat)
      : (dest?.latitude ?? 21.4143);
  const lng =
    typeof query.lng === 'string' && Number.isFinite(Number(query.lng))
      ? Number(query.lng)
      : (dest?.longitude ?? 91.9843);

  const { items } = await loadNearby(lat, lng, viewer.userId);

  return (
    <div className="page max-w-4xl">
      <PageHeader
        title="Nearby"
        subtitle="Facilities, stays, dining, sunbeds, and activities within 5 km"
        backHref={dest ? `/d/${dest.slug}` : '/'}
        backLabel={dest ? `Back to ${dest.name}` : 'Back to Explore'}
        className="lg:pt-6"
      />
      <NearbyExplorer
        initialItems={items}
        defaultLat={lat}
        defaultLng={lng}
        placeLabel={dest?.name ?? "Cox's Bazar"}
      />
    </div>
  );
}
