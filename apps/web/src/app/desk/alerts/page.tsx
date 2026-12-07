import type { Metadata } from 'next';
import type { AdminDestinationDetailDto, PortalAlertDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { ErrorState } from '@/components/ui/feedback-states';
import { AlertsManager } from '@/components/workspace/alerts-manager';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Alerts' };

export default async function DeskAlertsPage() {
  const viewer = await getViewer();
  let destinations: AdminDestinationDetailDto[];
  let alerts: PortalAlertDto[];
  try {
    [destinations, alerts] = await Promise.all([
      serverApi<AdminDestinationDetailDto[]>('/desk/destinations', viewer.userId),
      serverApi<PortalAlertDto[]>('/desk/alerts', viewer.userId),
    ]);
  } catch (error) {
    return (
      <StaffPage title="Alerts">
        <ErrorState message={apiErrorMessage(error)} retryHref="/desk/alerts" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Spot alerts"
      description="Publish and end weather, sea, closure, or notice banners for spots in your assigned destination(s)."
    >
      <AlertsManager mode="desk" destinations={destinations} initialAlerts={alerts} />
    </StaffPage>
  );
}
