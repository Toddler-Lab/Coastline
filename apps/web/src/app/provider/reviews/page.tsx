import type { Metadata } from 'next';
import type { ProviderReviewsDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { apiErrorMessage } from '@/lib/places-server';
import { getViewer } from '@/lib/session';
import { ErrorState } from '@/components/ui/feedback-states';
import { ProviderReviewsClient } from '@/components/workspace/provider-reviews-client';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Reviews' };

export default async function ProviderReviewsPage() {
  const viewer = await getViewer();
  let reviews: ProviderReviewsDto;
  try {
    reviews = await serverApi<ProviderReviewsDto>('/provider/reviews', viewer.userId);
  } catch (error) {
    return (
      <StaffPage title="Reviews">
        <ErrorState message={apiErrorMessage(error)} retryHref="/provider/reviews" />
      </StaffPage>
    );
  }
  return (
    <StaffPage
      title="Reviews"
      description="Reviews from guests who completed a booking. Reply once to each; replies are public."
    >
      <ProviderReviewsClient initial={reviews} />
    </StaffPage>
  );
}
