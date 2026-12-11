import type { Metadata } from 'next';
import type { AuditEventPageDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminAuditClient } from '@/components/workspace/admin-platform-clients';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Audit log' };

export default async function AdminAuditPage() {
  const viewer = await getViewer();
  let initialPage: AuditEventPageDto;
  try {
    initialPage = await serverApi<AuditEventPageDto>('/admin/audit-events?limit=30', viewer.userId);
  } catch (error) {
    return (
      <StaffPage title="Audit log">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/audit" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Audit log"
      description="Immutable append-only log of privileged operator, provider, and desk transitions."
    >
      <AdminAuditClient initialPage={initialPage} />
    </StaffPage>
  );
}
