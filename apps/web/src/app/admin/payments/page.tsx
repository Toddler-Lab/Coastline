import type { Metadata } from 'next';
import type {
  AdminPaymentsPageDto,
  AdminProviderSummaryDto,
  CommissionRuleDto,
  LedgerBalanceDto,
  LedgerPageDto,
  PlatformSettingDto,
} from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { apiErrorMessage } from '@/lib/places-server';
import { getViewer } from '@/lib/session';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminPaymentsClient } from '@/components/workspace/admin-payments-client';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Payments' };

export default async function AdminPaymentsPage() {
  const viewer = await getViewer();
  const get = <T,>(path: string) => serverApi<T>(path, viewer.userId);

  let data: [
    LedgerBalanceDto[],
    LedgerPageDto,
    CommissionRuleDto[],
    AdminProviderSummaryDto[],
    PlatformSettingDto[],
    AdminPaymentsPageDto,
  ];
  try {
    data = await Promise.all([
      get<LedgerBalanceDto[]>('/admin/ledger/balances'),
      get<LedgerPageDto>('/admin/ledger?limit=20'),
      get<CommissionRuleDto[]>('/admin/commission-rules'),
      get<AdminProviderSummaryDto[]>('/admin/providers'),
      get<PlatformSettingDto[]>('/admin/settings'),
      get<AdminPaymentsPageDto>('/admin/payments?limit=25'),
    ]);
  } catch (error) {
    return (
      <StaffPage title="Payments">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/payments" />
      </StaffPage>
    );
  }
  const [balances, ledger, rules, providers, settings, payments] = data;
  const defaultSetting = Number(settings.find((s) => s.key === 'default_commission_bps')?.value);

  return (
    <StaffPage
      title="Payments"
      description="Commission and the double-entry ledger for every charge and refund."
    >
      <AdminPaymentsClient
        balances={balances}
        ledger={ledger}
        rules={rules}
        payments={payments}
        providers={providers
          .map((provider) => ({
            id: provider.id,
            publicId: provider.publicId,
            name: provider.name,
          }))
          .sort((a, b) => a.name.localeCompare(b.name))}
        defaultBps={Number.isInteger(defaultSetting) ? defaultSetting : null}
      />
    </StaffPage>
  );
}
