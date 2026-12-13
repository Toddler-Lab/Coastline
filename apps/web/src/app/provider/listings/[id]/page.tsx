import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink } from '@/components/ui/icons';
import type { DiningAdminVenueDto, PortalListingDetailDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { buttonClass } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/feedback-states';
import { ProviderListingEditor } from '@/components/workspace/provider-listing-editor';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Edit listing' };

export default async function ListingEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const rawId = (await params).id;
  const viewer = await getViewer();

  // Support legacy venue-code deep links (e.g. /provider/listings/sug-seafood -> dining-sug-seafood)
  let listing: PortalListingDetailDto | null = null;
  try {
    listing = await serverApi<PortalListingDetailDto>(
      `/provider/listings/${encodeURIComponent(rawId)}`,
      viewer.userId,
    );
  } catch (err) {
    if (!rawId.startsWith('dining-') && !/^[0-9a-f-]{36}$/i.test(rawId)) {
      try {
        listing = await serverApi<PortalListingDetailDto>(
          `/provider/listings/${encodeURIComponent(`dining-${rawId.toLowerCase()}`)}`,
          viewer.userId,
        );
      } catch {
        listing = null;
      }
    } else {
      return (
        <StaffPage title="Edit listing">
          <ErrorState message={apiErrorMessage(err)} retryHref={`/provider/listings/${rawId}`} />
        </StaffPage>
      );
    }
  }

  if (!listing) notFound();

  let diningVenue: DiningAdminVenueDto | null = null;
  if (listing.diningInventory) {
    const venues = await serverApi<DiningAdminVenueDto[]>('/provider/venues', viewer.userId).catch(
      () => [],
    );
    diningVenue = venues.find((v) => v.code === listing.diningInventory?.code) ?? null;
  }

  return (
    <StaffPage
      title={listing.title}
      description={`${listing.providerName} · ${listing.destinationName}`}
      actions={
        <>
          <NavLink pendingStyle="button" href="/provider/listings" className={buttonClass('text')}>
            <ArrowLeft aria-hidden className="size-5" /> All listings
          </NavLink>
          <NavLink pendingStyle="button" href={`/l/${listing.slug}`} className={buttonClass('secondary')} target="_blank">
            View as visitor <ExternalLink aria-hidden className="size-4" />
          </NavLink>
        </>
      }
    >
      <ProviderListingEditor listing={listing} diningVenue={diningVenue} />
    </StaffPage>
  );
}
