'use client';

import { useId, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { REVIEW_LIMITS, type ReviewEligibilityDto } from '@coastline/api-contracts';
import { Star } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, ChoiceGroup } from '@/components/ui/display';
import { Field, TextArea } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';
import { useLanguage } from '@/components/patterns/language';
import { formatDateTime, localizeDigits } from '@/lib/format';
import { errorMessage } from '@/lib/lost-found';
import { REVIEW_INELIGIBLE_COPY, REVIEW_STATUS, reviewsApi } from '@/lib/reviews';
import { ReviewItem } from './review-parts';

/**
 * "Leave a review" on a completed trip (WP-25). Shows the tourist's own review
 * once written, or why the booking cannot be reviewed yet. The API decides
 * eligibility; this only renders it.
 */
export function TripReview({ eligibility }: { eligibility: ReviewEligibilityDto }) {
  const id = useId();
  const nav = useNavigate();
  const toast = useToast();
  const { lang, t } = useLanguage();
  const [rating, setRating] = useState<number | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  const listingTitle =
    (lang === 'bn' && eligibility.listing?.titleBn) ||
    eligibility.listing?.title ||
    eligibility.provider?.name ||
    '';

  if (eligibility.review) {
    const review = eligibility.review;
    return (
      <Card className="space-y-3 rounded-2xl p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-fg">{t('Your review', 'আপনার রিভিউ')}</h2>
          {review.status === 'HIDDEN' ? (
            <StatusBadge
              tone={REVIEW_STATUS.HIDDEN.tone}
              label={t('Hidden by Coastline', 'Coastline লুকিয়েছে')}
            />
          ) : null}
        </div>
        <ReviewItem
          review={review}
          lang={lang}
          replyLabel={t('Reply from the provider', 'সেবাদাতার উত্তর')}
        />
      </Card>
    );
  }

  if (!eligibility.eligible) {
    const copy = eligibility.reason ? REVIEW_INELIGIBLE_COPY[eligibility.reason] : null;
    if (!copy) return null;
    return (
      <Notice icon={Star} tone="info" title={t('Reviews', 'রিভিউ')}>
        {t(copy[0], copy[1])}
      </Notice>
    );
  }

  const trimmed = body.trim();
  // Text is optional; when written it must be long enough to be useful.
  const textOk = trimmed.length === 0 || trimmed.length >= REVIEW_LIMITS.bodyMin;
  const valid = rating !== null && textOk;

  return (
    <Card className="rounded-2xl p-6">
      <h2 className="text-base font-bold text-fg">{t('Leave a review', 'রিভিউ দিন')}</h2>
      <p className="mt-1 text-body-sm text-muted">
        {listingTitle ? `${listingTitle} · ` : ''}
        {eligibility.reviewableUntil
          ? t(
              `You can review until ${formatDateTime(eligibility.reviewableUntil)}. One review per booking.`,
              `${formatDateTime(eligibility.reviewableUntil, lang)} পর্যন্ত রিভিউ দেওয়া যাবে। প্রতি বুকিংয়ে একটি রিভিউ।`,
            )
          : null}
      </p>
      <form
        className="mt-4 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!valid || rating === null) return;
          setBusy(true);
          try {
            await reviewsApi.create({
              bookingRef: eligibility.bookingRef,
              rating,
              ...(trimmed ? { body: trimmed } : {}),
            });
            toast.push(
              t('Thank you. Your review is published.', 'ধন্যবাদ। আপনার রিভিউ প্রকাশিত হয়েছে।'),
              'success',
            );
            nav.refresh();
          } catch (error) {
            toast.push(errorMessage(error), 'danger');
          } finally {
            setBusy(false);
          }
        }}
      >
        <ChoiceGroup
          name={`${id}-rating`}
          legend={t('Your rating', 'আপনার রেটিং')}
          value={rating}
          onChange={setRating}
          options={[1, 2, 3, 4, 5].map((value) => ({
            value,
            label: (
              <span className="inline-flex items-center gap-1">
                <Star aria-hidden className="size-4 fill-current text-warn" />
                {localizeDigits(value, lang)}
              </span>
            ),
          }))}
        />
        <Field
          label={t('What was it like?', 'অভিজ্ঞতা কেমন ছিল?')}
          htmlFor={`${id}-body`}
          optional
          hint={t(
            `A rating alone is fine. If you write, use at least ${REVIEW_LIMITS.bodyMin} characters, and leave out phone numbers and personal details.`,
            `শুধু রেটিং দিলেও চলবে। লিখলে কমপক্ষে ${localizeDigits(REVIEW_LIMITS.bodyMin, lang)} অক্ষর লিখুন; ফোন নম্বর বা ব্যক্তিগত তথ্য দেবেন না।`,
          )}
        >
          <TextArea
            id={`${id}-body`}
            rows={4}
            maxLength={REVIEW_LIMITS.bodyMax}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </Field>
        <Button type="submit" pending={busy || nav.pending} disabled={!valid}>
          {t('Publish review', 'রিভিউ প্রকাশ করুন')}
        </Button>
      </form>
    </Card>
  );
}
