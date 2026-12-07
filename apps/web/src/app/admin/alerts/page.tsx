import type { Metadata } from 'next';
import type {
  AdminDestinationDetailDto,
  AdminDestinationDto,
  PortalAlertDto,
} from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { ErrorState } from '@/components/ui/feedback-states';
import { AlertsManager } from '@/components/workspace/alerts-manager';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Alerts' };

export default async function AdminAlertsPage() {
  const viewer = await getViewer();
  let destinations: AdminDestinationDetailDto[];
  let alerts: PortalAlertDto[];
  try {
    const [destList, alertList] = await Promise.all([
      serverApi<AdminDestinationDto[]>('/admin/destinations', viewer.userId),
      serverApi<PortalAlertDto[]>('/admin/alerts', viewer.userId),
    ]);
    destinations = await Promise.all(
      destList.map((d) =>
        serverApi<AdminDestinationDetailDto>(
          `/admin/destinations/${encodeURIComponent(d.id)}`,
          viewer.userId,
        ),
      ),
    );
    alerts = alertList;
  } catch (error) {
    return (
      <StaffPage title="Alerts">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/alerts" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Destination & Spot Alerts"
      description="Publish and end weather, sea, closure, event, or visitor notice alerts across all destinations."
    >
      <AlertsManager mode="admin" destinations={destinations} initialAlerts={alerts} />
    </StaffPage>
  );
}
