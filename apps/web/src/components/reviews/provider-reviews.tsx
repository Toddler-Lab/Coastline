'use client';

import { useEffect, useState } from 'react';
import type { ProviderReviewsPageDto, PublicReviewDto } from '@coastline/api-contracts';
import { Button } from '@/components/ui/button';
import { Rating } from '@/components/ui/display';
import { useToast } from '@/components/ui/toast';
import { useLanguage } from '@/components/patterns/language';
import { clientApi } from '@/lib/api';
import { localizeDigits } from '@/lib/format';
import { errorMessage } from '@/lib/lost-found';
import { reviewsApi } from '@/lib/reviews';
import { ReviewItem } from './review-parts';

/**
 * Published reviews of a provider across every booking type (photo shoots,
 * rides, listings). Loads in the browser so it fits client-only screens.
 */
export function ProviderReviews({ providerKey }: { providerKey: string }) {
  const { lang, t } = useLanguage();
  const toast = useToast();
  const [page, setPage] = useState<ProviderReviewsPageDto | null>(null);
  const [reviews, setReviews] = useState<PublicReviewDto[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    clientApi<ProviderReviewsPageDto>(`/providers/${encodeURIComponent(providerKey)}/reviews`)
      .then((first) => {
        if (cancelled) return;
        setPage(first);
        setReviews(first.reviews);
        setCursor(first.nextCursor);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [providerKey]);

  if (!page) return null;
  if (page.ratingCount === 0) {
    return (
      <p className="text-body-sm text-muted">
        {t(
          'No reviews yet. Reviews come only from guests who completed a booking.',
          'এখনো কোনো রিভিউ নেই। শুধু বুকিং সম্পন্ন করা অতিথিরাই রিভিউ দিতে পারেন।',
        )}
      </p>
    );
  }
  return (
    <section className="space-y-4" aria-label={t('Reviews', 'রিভিউ')}>
      <p className="flex items-center gap-2 text-body-sm text-muted">
        <Rating value={page.ratingAvg} />
        {t(
          `${page.ratingCount} verified ${page.ratingCount === 1 ? 'rating' : 'ratings'}`,
          `${localizeDigits(page.ratingCount, lang)}টি যাচাই করা রেটিং`,
        )}
      </p>
      <ul className="space-y-4">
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
          size="sm"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const next = await reviewsApi.providerPage(providerKey, cursor);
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
    </section>
  );
}
