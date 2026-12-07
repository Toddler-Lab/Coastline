import type { Metadata } from 'next';
import type { AdminDestinationDto, AdminUserDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminUsersClient } from '@/components/workspace/admin-platform-clients';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Users & Roles' };

export default async function AdminUsersPage() {
  const viewer = await getViewer();
  let users: AdminUserDto[];
  let destinations: AdminDestinationDto[];
  try {
    [users, destinations] = await Promise.all([
      serverApi<AdminUserDto[]>('/admin/users', viewer.userId),
      serverApi<AdminDestinationDto[]>('/admin/destinations', viewer.userId),
    ]);
  } catch (error) {
    return (
      <StaffPage title="Users & Roles">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/users" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Users, Roles & Scopes"
      description="Manage TOURIST, PROVIDER, DESK, and ADMIN roles, active account flags, and destination desk assignments. Every change is audited."
    >
      <AdminUsersClient initialUsers={users} destinations={destinations} />
    </StaffPage>
  );
}
