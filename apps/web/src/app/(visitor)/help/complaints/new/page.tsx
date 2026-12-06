import type { Metadata } from 'next';
import Link from 'next/link';
import { COMPLAINT_BOOKING_REF_PATTERN } from '@coastline/api-contracts';
import { Siren } from '@/components/ui/icons';
import { ErrorState, Notice } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { ComplaintForm } from '@/components/complaints/complaint-form';
import { getViewer } from '@/lib/session';
import { currentDestinationSlug, loadDestinations } from '@/lib/places-server';
import { loadPlaceOptions } from '@/lib/lost-found-server';

export const metadata: Metadata = { title: 'Report a problem' };

type Query = Record<string, string | string[] | undefined>;

export default async function NewComplaintPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const viewer = await getViewer();
  const [{ destinations }, places] = await Promise.all([
    loadDestinations(viewer.userId),
    loadPlaceOptions(viewer.userId),
  ]);
  const requested = typeof query.destination === 'string' ? query.destination : undefined;
  const destination =
    requested && places.some((place) => place.slug === requested)
      ? requested
      : ((await currentDestinationSlug(destinations)) ?? places[0]?.slug ?? '');
  const rawRef = typeof query.ref === 'string' ? query.ref.trim() : '';
  const bookingRef = COMPLAINT_BOOKING_REF_PATTERN.test(rawRef) ? rawRef : undefined;

  return (
    <div className="page max-w-2xl pb-24">
      <PageHeader
        title="Report a problem"
        backHref={bookingRef ? `/trips/${encodeURIComponent(bookingRef)}` : '/help/complaints'}
        backLabel="Back"
        className="lg:pt-6"
      />
      <div className="space-y-6">
        <Notice tone="warn" icon={Siren} title="In danger right now?">
          Call 999. Coastline does not dispatch police or rescue.{' '}
          <Link href="/help/emergency" className="font-semibold text-fg underline">
            Emergency information
          </Link>
        </Notice>
        {places.length === 0 ? (
          <ErrorState
            message="Coastline could not load destinations. Check your connection and try again."
            retryHref="/help/complaints/new"
          />
        ) : (
          <ComplaintForm
            places={places}
            initialDestination={destination}
            initialBookingRef={bookingRef}
          />
        )}
      </div>
    </div>
  );
}
