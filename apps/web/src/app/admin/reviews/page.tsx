import type { Metadata } from 'next';
import type { AdminReviewDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { apiErrorMessage } from '@/lib/places-server';
import { getViewer } from '@/lib/session';
import { ErrorState } from '@/components/ui/feedback-states';
import { AdminReviewsClient } from '@/components/workspace/admin-reviews-client';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Reviews' };

export default async function AdminReviewsPage() {
  const viewer = await getViewer();
  let reviews: AdminReviewDto[];
  try {
    reviews = await serverApi<AdminReviewDto[]>('/admin/reviews', viewer.userId);
  } catch (error) {
    return (
      <StaffPage title="Reviews">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/reviews" />
      </StaffPage>
    );
  }
  return (
    <StaffPage
      title="Reviews"
      description="Moderate guest reviews. Hiding needs a reason, is audited and recalculates the listing rating."
    >
      <AdminReviewsClient initial={reviews} />
    </StaffPage>
  );
}
