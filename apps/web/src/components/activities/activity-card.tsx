'use client';
import { NavLink } from '@/components/ui/progress-line';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';
import { Clock, MapPin, Star, Users } from '@/components/ui/icons';
import { type ActivityItem } from '@/lib/activities-data';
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
  showTypeBadge = false,
}: {
  activity: ActivityItem;
  index?: number;
  onQuickBook?: (activity: ActivityItem) => void;
  showTypeBadge?: boolean;
}) {
  const bookingCopy = useBookingCopy();
  const serviceMeta = SERVICES[activity.category === 'rides' ? 'rides' : 'things-to-do'];
  const Icon = serviceMeta.icon;
  const href = listingHref(activityListingId(activity.slug));

  return (
    <article
      style={{ animationDelay: `${Math.min(index, 6) * 45}ms` }}
      className="activity-reveal bg-surface shadow-1 ring-1 ring-line group flex h-full flex-col overflow-hidden rounded-2xl transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl"
    >
      <NavLink veil
        href={href}
        className="relative block h-40 w-full overflow-hidden bg-surface-alt sm:h-44"
      >
        <Photo
          src={activity.image}
          alt={bookingCopy.lang === 'bn' ? activity.titleBn || activity.title : activity.title}
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
        />
        {showTypeBadge ? (
          <span className="absolute left-2.5 top-2.5 z-[2] inline-flex h-6 items-center gap-1 rounded-full bg-glass-strong px-2.5 text-[11px] font-semibold text-ink shadow-sm backdrop-blur-md sm:left-3 sm:top-3 sm:h-7 sm:gap-1.5 sm:px-3 sm:text-caption">
            <Icon aria-hidden className="size-3 text-primary sm:size-3.5" />
            {bookingCopy.lang === 'bn' ? serviceMeta.labelBn : serviceMeta.label}
          </span>
        ) : null}
        <span
          className="absolute right-2.5 top-2.5 z-[2] inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-warn shadow-sm backdrop-blur-sm"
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
      </NavLink>

      <div className="flex flex-1 flex-col gap-1.5 px-3 pb-3 pt-2.5 sm:px-4 sm:pb-4 sm:pt-3">
        <NavLink href={href} className="min-w-0">
          <h3 className="text-[15px] font-bold leading-snug text-fg transition-colors group-hover:text-primary sm:text-base">
            {bookingCopy.lang === 'bn' ? activity.titleBn || activity.title : activity.title}
          </h3>
        </NavLink>

        <p className="line-clamp-1 text-xs leading-relaxed text-muted sm:line-clamp-2">
          {activity.summary}
        </p>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted sm:gap-x-3">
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

        <div className="mt-auto flex items-center justify-between gap-2 pt-1.5 sm:pt-2">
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
              className="inline-flex min-h-8 items-center rounded-xl bg-action-bg px-3 py-1 text-xs font-bold text-action-fg shadow-sm transition-all duration-200 hover:bg-primary-press active:scale-95 sm:min-h-9 sm:px-3.5 sm:py-1.5"
            >
              {bookingCopy('Quick Book')}
            </button>
          ) : (
            <NavLink
              href={href}
              className="inline-flex min-h-8 items-center rounded-xl bg-primary-soft px-3 py-1 text-xs font-bold text-primary transition-all duration-200 hover:bg-action-bg hover:text-action-fg sm:min-h-9 sm:px-3.5 sm:py-1.5"
            >
              {bookingCopy('Book')}
            </NavLink>
          )}
        </div>
      </div>
    </article>
  );
}
