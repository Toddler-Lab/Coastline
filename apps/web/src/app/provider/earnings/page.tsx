import type { Metadata } from 'next';
import type { PayoutDto, ProviderEarningsDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { apiErrorMessage } from '@/lib/places-server';
import { getViewer } from '@/lib/session';
import { ErrorState } from '@/components/ui/feedback-states';
import { ProviderEarningsClient } from '@/components/workspace/provider-earnings-client';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Earnings' };

export default async function ProviderEarningsPage() {
  const viewer = await getViewer();
  const get = <T,>(path: string) => serverApi<T>(path, viewer.userId);

  let data: [ProviderEarningsDto, PayoutDto[]];
  try {
    data = await Promise.all([
      get<ProviderEarningsDto>('/provider/earnings'),
      get<PayoutDto[]>('/provider/payouts'),
    ]);
  } catch (error) {
    return (
      <StaffPage title="Earnings">
        <ErrorState message={apiErrorMessage(error)} retryHref="/provider/earnings" />
      </StaffPage>
    );
  }

  const [earnings, payouts] = data;
  return (
    <StaffPage title="Earnings" description="Gross, commission and net per booking, with payouts.">
      <ProviderEarningsClient initialEarnings={earnings} initialPayouts={payouts} />
    </StaffPage>
  );
}
