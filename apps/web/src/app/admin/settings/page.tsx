import type { Metadata } from 'next';
import type { PlatformSettingDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminSettingsClient } from '@/components/workspace/admin-platform-clients';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Settings' };

export default async function AdminSettingsPage() {
  const viewer = await getViewer();
  let settings: PlatformSettingDto[];
  try {
    settings = await serverApi<PlatformSettingDto[]>('/admin/settings', viewer.userId);
  } catch (error) {
    return (
      <StaffPage title="Settings">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/settings" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Platform Settings"
      description="Operational thresholds for commission defaults, checkout holds, bid deposits, and desk targets."
    >
      <AdminSettingsClient initialSettings={settings} />
    </StaffPage>
  );
}
