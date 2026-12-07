import type { ListingReviewsPageDto } from '@coastline/api-contracts';
import { Section } from '@/components/ui/display';
import { serverApi } from '@/lib/server-api';
import { getI18n } from '@/lib/i18n-server';
import { getViewer } from '@/lib/session';
import { ListingReviews } from './listing-reviews';

/**
 * Listing detail "Reviews" section (design.md, listing detail). Renders
 * nothing when the listing has no reviews endpoint record, so engine pages
 * without a linked listing stay unchanged.
 */
export async function ListingReviewsSection({ listingKey }: { listingKey: string }) {
  const viewer = await getViewer();
  const page = await serverApi<ListingReviewsPageDto>(
    `/listings/${encodeURIComponent(listingKey)}/reviews`,
    viewer.userId,
  ).catch(() => null);
  if (!page) return null;
  const { t } = await getI18n();
  return (
    <Section id="reviews" title={t('Reviews', 'রিভিউ')}>
      <ListingReviews listingKey={listingKey} initial={page} />
    </Section>
  );
}
