import type { Metadata } from 'next';
import type { AdminProviderSummaryDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminProvidersClient } from '@/components/workspace/admin-providers-client';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Providers' };

export default async function AdminProvidersPage() {
  const viewer = await getViewer();
  let providers: AdminProviderSummaryDto[];
  try {
    providers = await serverApi<AdminProviderSummaryDto[]>('/admin/providers', viewer.userId);
  } catch (error) {
    return (
      <StaffPage title="Providers">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/providers" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Providers & Approvals"
      description="Review onboarding applications, manage approved service types, assign OWNER/STAFF members, or suspend accounts."
    >
      <AdminProvidersClient initialProviders={providers} />
    </StaffPage>
  );
}
