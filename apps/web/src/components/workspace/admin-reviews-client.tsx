'use client';

import { useId, useState } from 'react';
import {
  REVIEW_LIMITS,
  REVIEW_STATUSES,
  type AdminReviewDto,
  type ReviewStatus,
} from '@coastline/api-contracts';
import { Archive, MessageSquare } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input, Select } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';
import { Stars } from '@/components/reviews/review-parts';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/lost-found';
import { REVIEW_STATUS, reviewsApi } from '@/lib/reviews';

/** Hide a published review, or restore a hidden one after an appeal. Both need a reason. */
function ModerateForm({
  review,
  mode,
  onDone,
}: {
  review: AdminReviewDto;
  mode: 'hide' | 'restore';
  onDone: (next: AdminReviewDto) => void;
}) {
  const hide = mode === 'hide';
  const action = hide ? 'Hide review' : 'Restore review';
  const id = useId();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const trimmed = reason.trim();

  if (!open) {
    return (
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {hide ? <Archive aria-hidden className="size-4" /> : null} {action}
      </Button>
    );
  }
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
          onDone(await (hide ? reviewsApi.hide : reviewsApi.restore)(review.id, trimmed));
          toast.push(
            hide
              ? 'Review hidden. Ratings were recalculated.'
              : 'Review restored. Ratings were recalculated.',
            'success',
          );
        } catch (error) {
          toast.push(errorMessage(error), 'danger');
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field
        label={hide ? 'Reason for hiding' : 'Reason for restoring'}
        htmlFor={`${id}-reason`}
        hint={
          hide
            ? 'Recorded in the audit log. The review is hidden, never deleted.'
            : 'Recorded in the audit log, e.g. the outcome of an appeal.'
        }
      >
        <Input
          id={`${id}-reason`}
          required
          minLength={REVIEW_LIMITS.hideReasonMin}
          maxLength={REVIEW_LIMITS.hideReasonMax}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </Field>
      <div className="flex gap-2">
        <Button
          type="submit"
          variant={hide ? 'danger' : 'primary'}
          size="sm"
          loading={busy}
          disabled={trimmed.length < REVIEW_LIMITS.hideReasonMin}
        >
          {action}
        </Button>
        <Button type="button" variant="text" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** Operator review moderation (WP-25): hide or restore with a reason, never delete. */
export function AdminReviewsClient({ initial }: { initial: AdminReviewDto[] }) {
  const id = useId();
  const [reviews, setReviews] = useState(initial);
  const [status, setStatus] = useState<ReviewStatus | 'ALL'>('ALL');
  const shown = status === 'ALL' ? reviews : reviews.filter((review) => review.status === status);

  return (
    <div className="space-y-4">
      <div className="max-w-xs">
        <Field label="Status" htmlFor={`${id}-status`}>
          <Select
            id={`${id}-status`}
            value={status}
            onChange={(event) => setStatus(event.target.value as ReviewStatus | 'ALL')}
          >
            <option value="ALL">All</option>
            {REVIEW_STATUSES.map((value) => (
              <option key={value} value={value}>
                {REVIEW_STATUS[value].label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No reviews match" />
      ) : (
        <ul className="space-y-3">
          {shown.map((review) => (
            <Card as="li" key={review.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Stars value={review.rating} />
                  <span className="text-label">{review.authorName}</span>
                  <span className="text-caption text-muted">
                    {review.listing?.title ?? 'Photo shoot or ride'} · {review.provider.name} ·{' '}
                    <span className="font-mono">{review.bookingRef}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-caption text-muted">
                    {formatDateTime(review.createdAt)}
                  </span>
                  <StatusBadge
                    tone={REVIEW_STATUS[review.status].tone}
                    label={REVIEW_STATUS[review.status].label}
                  />
                </div>
              </div>
              {review.body ? (
                <p className="mt-2 whitespace-pre-line break-words text-body-sm">{review.body}</p>
              ) : (
                <p className="mt-2 text-body-sm text-muted">Rating only, no written review.</p>
              )}
              {review.reply ? (
                <div className="mt-3 rounded-sm border-l-2 border-primary bg-surface-alt px-3 py-2">
                  <p className="text-caption text-muted">Provider reply</p>
                  <p className="mt-0.5 whitespace-pre-line break-words text-body-sm">
                    {review.reply}
                  </p>
                </div>
              ) : null}
              {review.status === 'HIDDEN' ? (
                <div className="mt-3 space-y-2">
                  <p className="text-body-sm text-muted">
                    Hidden{review.hiddenAt ? ` ${formatDateTime(review.hiddenAt)}` : ''}:{' '}
                    {review.hiddenReason}
                  </p>
                  <ModerateForm
                    review={review}
                    mode="restore"
                    onDone={(next) =>
                      setReviews((current) =>
                        current.map((item) => (item.id === next.id ? next : item)),
                      )
                    }
                  />
                </div>
              ) : (
                <div className="mt-3">
                  <ModerateForm
                    review={review}
                    mode="hide"
                    onDone={(next) =>
                      setReviews((current) =>
                        current.map((item) => (item.id === next.id ? next : item)),
                      )
                    }
                  />
                </div>
              )}
            </Card>
          ))}
        </ul>
      )}
    </div>
  );
}
