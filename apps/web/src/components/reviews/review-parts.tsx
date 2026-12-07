import type { PublicReviewDto } from '@coastline/api-contracts';
import { Star } from '@/components/ui/icons';
import { Avatar } from '@/components/ui/display';
import { cn } from '@/lib/cn';
import { formatIsoDate, localizeDigits } from '@/lib/format';
import type { Language } from '@/lib/i18n';

/** Five stars with the number spoken; colour is never the only signal. */
export function Stars({
  value,
  lang = 'en',
  className,
}: {
  value: number;
  lang?: Language;
  className?: string;
}) {
  const label =
    lang === 'bn' ? `৫-এর মধ্যে ${localizeDigits(value, lang)} তারা` : `${value} out of 5 stars`;
  return (
    <span
      role="img"
      aria-label={label}
      className={cn('inline-flex items-center gap-0.5', className)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          className={cn('size-4', n <= value ? 'fill-current text-warn' : 'text-line')}
        />
      ))}
    </span>
  );
}

/** One review with its single provider reply. */
export function ReviewItem({
  review,
  lang = 'en',
  replyLabel,
}: {
  review: PublicReviewDto;
  lang?: Language;
  replyLabel: string;
}) {
  return (
    <article className="flex gap-3">
      <Avatar name={review.authorName} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-label">{review.authorName}</p>
          <Stars value={review.rating} lang={lang} />
          <span className="text-caption text-muted">{formatIsoDate(review.createdAt, lang)}</span>
        </div>
        {review.body ? (
          <p className="mt-1 whitespace-pre-line break-words text-body-sm">{review.body}</p>
        ) : null}
        {review.reply ? (
          <div className="mt-3 rounded-sm border-l-2 border-primary bg-surface-alt px-3 py-2">
            <p className="text-caption text-muted">{replyLabel}</p>
            <p className="mt-0.5 whitespace-pre-line break-words text-body-sm">{review.reply}</p>
          </div>
        ) : null}
      </div>
    </article>
  );
}
