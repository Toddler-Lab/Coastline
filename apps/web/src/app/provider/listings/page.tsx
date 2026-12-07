import type { Metadata } from 'next';
import type { PortalListingSummaryDto, ProviderDashboardDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage, loadDestinations } from '@/lib/places-server';
import { ErrorState } from '@/components/ui/feedback-states';
import { ProviderListingsClient } from '@/components/workspace/provider-listings-client';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Listings' };

const SEEDED_DEST_IDS: Record<string, string> = {
  'coxs-bazar': '30000000-0000-4000-8000-000000000001',
  sylhet: '30000000-0000-4000-8000-000000000002',
  rangamati: '30000000-0000-4000-8000-000000000003',
  bandarban: '30000000-0000-4000-8000-000000000004',
  sundarbans: '30000000-0000-4000-8000-000000000005',
};

export default async function ProviderListingsPage() {
  const viewer = await getViewer();
  let listings: PortalListingSummaryDto[];
  let dashboard: ProviderDashboardDto;
  try {
    [listings, dashboard] = await Promise.all([
      serverApi<PortalListingSummaryDto[]>('/provider/listings', viewer.userId),
      serverApi<ProviderDashboardDto>('/provider/dashboard', viewer.userId),
    ]);
  } catch (error) {
    return (
      <StaffPage title="Listings">
        <ErrorState message={apiErrorMessage(error)} retryHref="/provider/listings" />
      </StaffPage>
    );
  }

  let destinations: Array<{ id: string; slug: string; name: string }> = [];
  if (viewer.user?.role === 'ADMIN') {
    destinations = await serverApi<Array<{ id: string; slug: string; name: string }>>(
      '/admin/destinations',
      viewer.userId,
    ).catch(() => []);
  }
  if (destinations.length === 0) {
    const publicDests = await loadDestinations(viewer.userId);
    destinations = publicDests.destinations
      .map((d) => ({ id: SEEDED_DEST_IDS[d.slug] ?? '', slug: d.slug, name: d.name }))
      .filter((d) => Boolean(d.id));
  }

  return (
    <StaffPage
      title="Listings"
      description="All stays, dining venues, sunbed rows, and bookable experiences owned by your business."
    >
      <ProviderListingsClient
        listings={listings}
        providers={dashboard.providers}
        destinations={destinations}
      />
    </StaffPage>
  );
}
