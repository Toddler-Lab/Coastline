'use client';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';
import Link from 'next/link';
import { Clock, MapPin, Star, Users } from '@/components/ui/icons';
import { ACTIVITY_CATEGORY_META, type ActivityItem } from '@/lib/activities-data';
import { listingHref } from '@/lib/places';
import { SERVICES } from '@/lib/services';
import { PriceUnit } from '@/components/ui/display';
import { Photo } from '@/components/patterns/spot-hub-sections';

export function activityListingId(slug: string): string {
  return `activity-${slug}`;
}

export function ActivityCard({
  activity,
  index = 0,
  onQuickBook,
}: {
  activity: ActivityItem;
  index?: number;
  onQuickBook?: (activity: ActivityItem) => void;
}) {
  const bookingCopy = useBookingCopy();
  const serviceMeta = SERVICES[activity.category === 'rides' ? 'rides' : 'things-to-do'];
  const Icon = serviceMeta.icon;
  const catMeta = ACTIVITY_CATEGORY_META[activity.category];
  const href = listingHref(activityListingId(activity.slug));

  return (
    <article
      style={{ animationDelay: `${Math.min(index, 6) * 45}ms` }}
      className="activity-reveal bg-surface shadow-1 ring-1 ring-line group flex h-full flex-col overflow-hidden rounded-2xl transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl"
    >
      <Link href={href} className="relative aspect-[4/3] w-full overflow-hidden bg-surface-alt">
        <Photo
          src={activity.image}
          alt={bookingCopy.lang === 'bn' ? activity.titleBn || activity.title : activity.title}
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 inline-flex h-7 items-center gap-1.5 rounded-full bg-glass-strong px-3 text-caption font-semibold text-ink backdrop-blur-md shadow-sm">
          <Icon aria-hidden className="size-3.5 text-primary" />
          {serviceMeta.label}
        </span>
        <span className="absolute right-3 top-3 inline-flex h-7 items-center rounded-full bg-glass-strong px-2.5 text-[11px] font-medium text-ink backdrop-blur-md">
          {' '}
          {bookingCopy(catMeta.modeLabel)}{' '}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <Link href={href} className="min-w-0 flex-1">
            <h3 className="text-base font-bold leading-snug text-fg transition-colors group-hover:text-primary">
              {bookingCopy.lang === 'bn' ? activity.titleBn || activity.title : activity.title}
            </h3>
          </Link>
          <span
            className="inline-flex flex-none items-center gap-1 rounded-full bg-warn/15 px-2 py-0.5 text-xs font-semibold text-warn"
            aria-label={
              activity.reviewsCount
                ? `Rated ${activity.rating} out of 5`
                : bookingCopy.lang === 'bn'
                  ? 'নতুন লিস্টিং'
                  : 'New listing'
            }
          >
            <Star aria-hidden className="size-3 fill-current text-warn" />
            <span className="tabular">
              {activity.reviewsCount
                ? activity.rating.toFixed(1)
                : bookingCopy.lang === 'bn'
                  ? 'নতুন'
                  : 'New'}
            </span>
          </span>
        </div>

        <p className="line-clamp-2 text-xs leading-relaxed text-muted">{activity.summary}</p>

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin aria-hidden className="size-3.5 text-primary/80" />
            {activity.spotName}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock aria-hidden className="size-3.5 text-primary/80" />
            {activity.duration}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users aria-hidden className="size-3.5 text-primary/80" />
            {activity.groupLimit}
          </span>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/60 pt-3">
          <PriceUnit
            lang={bookingCopy.lang}
            from
            minor={activity.priceMinor}
            unit={activity.priceUnitLabel}
          />
          {onQuickBook ? (
            <button
              type="button"
              onClick={() => onQuickBook(activity)}
              className="inline-flex min-h-9 items-center rounded-xl bg-action-bg px-3.5 py-1.5 text-xs font-bold text-action-fg shadow-sm transition-all duration-200 hover:bg-primary-press active:scale-95"
            >
              {bookingCopy('Quick Book')}
            </button>
          ) : (
            <Link
              href={href}
              className="inline-flex min-h-9 items-center rounded-xl bg-primary-soft px-3.5 py-1.5 text-xs font-bold text-primary transition-all duration-200 hover:bg-action-bg hover:text-action-fg"
            >
              {bookingCopy('Book')}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
