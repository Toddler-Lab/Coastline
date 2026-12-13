import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from '@/components/ui/icons';
import type { AdminProviderDetailDto, AdminUserDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { buttonClass } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminProviderDetailClient } from '@/components/workspace/admin-providers-client';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Provider Account' };

export default async function AdminProviderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = (await params).id;
  const viewer = await getViewer();

  let provider: AdminProviderDetailDto;
  let users: AdminUserDto[];
  try {
    [provider, users] = await Promise.all([
      serverApi<AdminProviderDetailDto>(
        `/admin/providers/${encodeURIComponent(id)}`,
        viewer.userId,
      ),
      serverApi<AdminUserDto[]>('/admin/users', viewer.userId),
    ]);
  } catch (error) {
    return (
      <StaffPage title="Provider">
        <ErrorState message={apiErrorMessage(error)} retryHref={`/admin/providers/${id}`} />
      </StaffPage>
    );
  }
  if (!provider) notFound();

  return (
    <StaffPage
      title={provider.name}
      description={`${provider.publicId} · ${provider.destinationName}`}
      actions={
        <NavLink pendingStyle="button" href="/admin/providers" className={buttonClass('text')}>
          <ArrowLeft aria-hidden className="size-5" /> All providers
        </NavLink>
      }
    >
      <AdminProviderDetailClient initialProvider={provider} users={users} />
    </StaffPage>
  );
}
