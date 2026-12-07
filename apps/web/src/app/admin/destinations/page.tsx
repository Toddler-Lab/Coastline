import type { Metadata } from 'next';
import type { AdminDestinationDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminDestinationsClient } from '@/components/workspace/admin-places-editor';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Destinations' };

export default async function AdminDestinationsPage() {
  const viewer = await getViewer();
  let destinations: AdminDestinationDto[];
  try {
    destinations = await serverApi<AdminDestinationDto[]>('/admin/destinations', viewer.userId);
  } catch (error) {
    return (
      <StaffPage title="Destinations">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/destinations" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Destinations & Spots"
      description="Create, edit, reorder, or hide destinations and spots. Active destinations appear on Explore automatically with no code changes."
    >
      <AdminDestinationsClient initialDestinations={destinations} />
    </StaffPage>
  );
}
