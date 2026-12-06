'use client';

import { useId, useState } from 'react';
import {
  REVIEW_LIMITS,
  type ProviderReviewDto,
  type ProviderReviewsDto,
} from '@coastline/api-contracts';
import { MessageSquare } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, Rating } from '@/components/ui/display';
import { Field, TextArea } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';
import { Stars } from '@/components/reviews/review-parts';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/lost-found';
import { REVIEW_STATUS, reviewsApi } from '@/lib/reviews';

function ReplyForm({
  review,
  onReplied,
}: {
  review: ProviderReviewDto;
  onReplied: (next: ProviderReviewDto) => void;
}) {
  const id = useId();
  const toast = useToast();
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const trimmed = reply.trim();

  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
          onReplied(await reviewsApi.reply(review.id, trimmed));
          toast.push('Reply published.', 'success');
        } catch (error) {
          toast.push(errorMessage(error), 'danger');
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field
        label="Public reply"
        htmlFor={`${id}-reply`}
        hint="You can reply once and cannot edit it afterwards. Guests and visitors see it."
      >
        <TextArea
          id={`${id}-reply`}
          rows={3}
          required
          minLength={REVIEW_LIMITS.replyMin}
          maxLength={REVIEW_LIMITS.replyMax}
          value={reply}
          onChange={(event) => setReply(event.target.value)}
        />
      </Field>
      <Button
        type="submit"
        size="sm"
        loading={busy}
        disabled={trimmed.length < REVIEW_LIMITS.replyMin}
      >
        Publish reply
      </Button>
    </form>
  );
}

/** Provider reviews with one public reply each (WP-25, design.md provider portal). */
export function ProviderReviewsClient({ initial }: { initial: ProviderReviewsDto }) {
  const [reviews, setReviews] = useState(initial.reviews);
  const summary =
    initial.providers.length > 0 ? (
      <ul className="flex flex-wrap gap-2">
        {initial.providers.map((provider) => (
          <Card as="li" key={provider.publicId} className="flex items-center gap-3 px-4 py-3">
            <span className="text-label">{provider.name}</span>
            {provider.ratingCount > 0 ? (
              <Rating value={provider.ratingAvg} count={provider.ratingCount} />
            ) : (
              <span className="text-body-sm text-muted">No ratings yet</span>
            )}
          </Card>
        ))}
      </ul>
    ) : null;

  if (reviews.length === 0) {
    return (
      <div className="space-y-4">
        {summary}
        <EmptyState
          icon={MessageSquare}
          title="No reviews yet"
          body="Guests can review a booking for 14 days after it is completed."
        />
      </div>
    );
  }

  const awaiting = reviews.filter((review) => review.canReply).length;
  return (
    <div className="space-y-4">
      {summary}
      <p className="text-body-sm text-muted">
        {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'} · {awaiting} awaiting a reply
      </p>
      <ul className="space-y-3">
        {reviews.map((review) => (
          <Card as="li" key={review.id} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Stars value={review.rating} />
                <span className="text-label">{review.authorName}</span>
                <span className="text-caption text-muted">
                  {review.listing?.title ?? 'Photo shoot or ride'} ·{' '}
                  <span className="font-mono">{review.bookingRef}</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-caption text-muted">{formatDateTime(review.createdAt)}</span>
                {review.status === 'HIDDEN' ? (
                  <StatusBadge tone={REVIEW_STATUS.HIDDEN.tone} label="Hidden by Coastline" />
                ) : null}
              </div>
            </div>
            {review.body ? (
              <p className="mt-2 whitespace-pre-line break-words text-body-sm">{review.body}</p>
            ) : (
              <p className="mt-2 text-body-sm text-muted">Rating only, no written review.</p>
            )}
            {review.reply ? (
              <div className="mt-3 rounded-sm border-l-2 border-primary bg-surface-alt px-3 py-2">
                <p className="text-caption text-muted">
                  Your reply
                  {review.repliedAt ? ` · ${formatDateTime(review.repliedAt)}` : ''}
                </p>
                <p className="mt-0.5 whitespace-pre-line break-words text-body-sm">
                  {review.reply}
                </p>
              </div>
            ) : review.canReply ? (
              <ReplyForm
                review={review}
                onReplied={(next) =>
                  setReviews((current) =>
                    current.map((item) => (item.id === next.id ? next : item)),
                  )
                }
              />
            ) : null}
          </Card>
        ))}
      </ul>
    </div>
  );
}
