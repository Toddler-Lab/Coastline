'use client';

import { useState } from 'react';
import type { ListingReviewsPageDto, PublicReviewDto } from '@coastline/api-contracts';
import { MessageSquare } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { Rating } from '@/components/ui/display';
import { EmptyState } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';
import { useLanguage } from '@/components/patterns/language';
import { localizeDigits } from '@/lib/format';
import { errorMessage } from '@/lib/lost-found';
import { reviewsApi } from '@/lib/reviews';
import { ReviewItem } from './review-parts';

/** Published reviews on a listing page, newest first, with "Show more". */
export function ListingReviews({
  listingKey,
  initial,
}: {
  listingKey: string;
  initial: ListingReviewsPageDto;
}) {
  const { lang, t } = useLanguage();
  const toast = useToast();
  const [reviews, setReviews] = useState<PublicReviewDto[]>(initial.reviews);
  const [cursor, setCursor] = useState<string | null>(initial.nextCursor);
  const [busy, setBusy] = useState(false);

  if (reviews.length === 0) {
    return (
      <EmptyState
        icon={MessageSquare}
        title={t('No reviews yet', 'এখনো কোনো রিভিউ নেই')}
        body={t(
          'Reviews come only from guests who completed a booking.',
          'শুধু বুকিং সম্পন্ন করা অতিথিরাই রিভিউ দিতে পারেন।',
        )}
      />
    );
  }

  return (
    <div className="space-y-5">
      <p className="flex items-center gap-2 text-body-sm text-muted">
        <Rating value={initial.ratingAvg} />
        <span>
          {t(
            `${initial.ratingCount} verified ${initial.ratingCount === 1 ? 'review' : 'reviews'}`,
            `${localizeDigits(initial.ratingCount, lang)}টি যাচাই করা রিভিউ`,
          )}
        </span>
      </p>
      <ul className="space-y-5">
        {reviews.map((review) => (
          <li key={review.id}>
            <ReviewItem
              review={review}
              lang={lang}
              replyLabel={t('Reply from the provider', 'সেবাদাতার উত্তর')}
            />
          </li>
        ))}
      </ul>
      {cursor ? (
        <Button
          variant="secondary"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const next = await reviewsApi.listingPage(listingKey, cursor);
              setReviews((current) => [...current, ...next.reviews]);
              setCursor(next.nextCursor);
            } catch (error) {
              toast.push(errorMessage(error), 'danger');
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('Show more reviews', 'আরও রিভিউ দেখুন')}
        </Button>
      ) : null}
    </div>
  );
}
