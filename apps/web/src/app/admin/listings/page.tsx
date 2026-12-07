import type { Metadata } from 'next';
import type { ListingRevisionDto, PortalListingSummaryDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminListingsClient } from '@/components/workspace/admin-listings-client';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Listings & Revisions' };

export default async function AdminListingsPage() {
  const viewer = await getViewer();
  let listings: PortalListingSummaryDto[];
  let revisions: ListingRevisionDto[];
  try {
    [listings, revisions] = await Promise.all([
      serverApi<PortalListingSummaryDto[]>('/admin/listings', viewer.userId),
      serverApi<ListingRevisionDto[]>('/admin/revisions', viewer.userId),
    ]);
  } catch (error) {
    return (
      <StaffPage title="Listings & Revisions">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/listings" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Listings & Revisions"
      description="Approve new service listings, inspect side-by-side live vs proposed revision diffs, or suspend listings across every engine."
    >
      <AdminListingsClient initialListings={listings} initialRevisions={revisions} />
    </StaffPage>
  );
}
