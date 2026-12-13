import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink } from '@/components/ui/icons';
import type { AdminDestinationDetailDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { buttonClass } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminDestinationDetailClient } from '@/components/workspace/admin-places-editor';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Edit Destination' };

export default async function AdminDestinationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const slug = (await params).slug;
  const viewer = await getViewer();

  let destination: AdminDestinationDetailDto | null = null;
  try {
    destination = await serverApi<AdminDestinationDetailDto>(
      `/admin/destinations/${encodeURIComponent(slug)}`,
      viewer.userId,
    );
  } catch (error) {
    return (
      <StaffPage title="Destination">
        <ErrorState message={apiErrorMessage(error)} retryHref={`/admin/destinations/${slug}`} />
      </StaffPage>
    );
  }
  if (!destination) notFound();

  return (
    <StaffPage
      title={destination.name}
      description={destination.tagline}
      actions={
        <>
          <NavLink pendingStyle="button" href="/admin/destinations" className={buttonClass('text')}>
            <ArrowLeft aria-hidden className="size-5" /> Destinations
          </NavLink>
          <NavLink pendingStyle="button"
            href={`/d/${destination.slug}`}
            target="_blank"
            className={buttonClass('secondary')}
          >
            View as visitor <ExternalLink aria-hidden className="size-4" />
          </NavLink>
        </>
      }
    >
      <AdminDestinationDetailClient initialDestination={destination} />
    </StaffPage>
  );
}
