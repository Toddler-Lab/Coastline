import type { Metadata } from 'next';
import type { AdminProviderSummaryDto, PayoutDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { apiErrorMessage } from '@/lib/places-server';
import { getViewer } from '@/lib/session';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminPayoutsClient } from '@/components/workspace/admin-payouts-client';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Payouts' };

export default async function AdminPayoutsPage() {
  const viewer = await getViewer();
  const get = <T,>(path: string) => serverApi<T>(path, viewer.userId);

  let data: [PayoutDto[], AdminProviderSummaryDto[]];
  try {
    data = await Promise.all([
      get<PayoutDto[]>('/admin/payouts'),
      get<AdminProviderSummaryDto[]>('/admin/providers'),
    ]);
  } catch (error) {
    return (
      <StaffPage title="Payouts">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/payouts" />
      </StaffPage>
    );
  }

  const [payouts, providers] = data;
  return (
    <StaffPage title="Payouts" description="Draft, approve and mark provider payouts paid.">
      <AdminPayoutsClient
        initialPayouts={payouts}
        providers={providers
          .map((p) => ({ id: p.id, publicId: p.publicId, name: p.name }))
          .sort((a, b) => a.name.localeCompare(b.name))}
      />
    </StaffPage>
  );
}
