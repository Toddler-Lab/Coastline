import type { Metadata } from 'next';
import { ErrorState } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { ReportForm } from '@/components/lost-found/report-form';
import { getViewer } from '@/lib/session';
import { currentDestinationSlug, loadDestinations } from '@/lib/places-server';
import { loadPlaceOptions } from '@/lib/lost-found-server';

export const metadata: Metadata = { title: 'Report an item' };

type Query = Record<string, string | string[] | undefined>;

export default async function ReportItemPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const viewer = await getViewer();
  const [{ destinations }, places] = await Promise.all([
    loadDestinations(viewer.userId),
    loadPlaceOptions(viewer.userId),
  ]);
  const kind = query.kind === 'found' ? 'FOUND' : 'LOST';
  const requested = typeof query.destination === 'string' ? query.destination : undefined;
  const destination =
    requested && places.some((place) => place.slug === requested)
      ? requested
      : ((await currentDestinationSlug(destinations)) ?? places[0]?.slug ?? '');

  return (
    <div className="page max-w-2xl pb-24">
      <PageHeader
        title={kind === 'LOST' ? 'Report a lost item' : 'Report a found item'}
        backHref="/help/lost-found"
        backLabel="Back to Lost and found"
        className="lg:pt-6"
      />
      {places.length === 0 ? (
        <ErrorState
          message="Coastline could not load destinations. Check your connection and try again."
          retryHref="/help/lost-found/report"
        />
      ) : (
        <ReportForm places={places} initialKind={kind} initialDestination={destination} />
      )}
    </div>
  );
}
