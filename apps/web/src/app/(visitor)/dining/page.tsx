import { getI18n } from '@/lib/i18n-server';
import { translateBookingText } from '@/lib/booking-copy';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Clock, MapPin, Sparkles, UtensilsCrossed, ArrowRight } from '@/components/ui/icons';
import type { DiningVenueSummary } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { formatMoney, hoursRange } from '@/lib/format';
import { listingHref, venueListingId } from '@/lib/places';
import { venueFallbackImage } from '@/lib/imagery';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';

export const metadata: Metadata = {
  title: 'Dining & Sunbed Delivery | Coastline',
  description:
    'Explore coastal seafood kitchens, beach cafes and restaurants with live delivery directly to your sunbed in Cox’s Bazar.',
};

const FILTER_TABS = [
  { id: 'all', label: 'All Venues', href: '/dining' },
  { id: 'delivery', label: 'Delivers to Sunbed', href: '/dining?filter=delivery' },
  { id: 'reservations', label: 'Table Reservations', href: '/dining?filter=reservations' },
  { id: 'seafood', label: 'Seafood Grill', href: '/dining?filter=seafood' },
  { id: 'cafe', label: 'Beach Cafes', href: '/dining?filter=cafe' },
];

export default async function DiningPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang } = await getI18n();
  const bookingCopy = (text: string) => translateBookingText(text, lang);
  const query = await searchParams;
  const currentFilter = typeof query.filter === 'string' ? query.filter : 'all';

  const viewer = await getViewer();
  let venues: DiningVenueSummary[] = [];

  try {
    venues = await serverApi<DiningVenueSummary[]>('/dining/venues', viewer.userId);
  } catch (error) {
    return (
      <div className="page py-10">
        <ErrorState
          title={bookingCopy('Dining venues could not be loaded')}
          message={apiErrorMessage(error)}
          retryHref="/dining"
        />
      </div>
    );
  }

  const filteredVenues = venues.filter((venue) => {
    if (currentFilter === 'delivery') return venue.deliveryEnabled;
    if (currentFilter === 'reservations') return venue.reservationsEnabled;
    if (currentFilter === 'seafood') {
      return (
        venue.cuisineTags.some((t) => /seafood|fish|grill/i.test(t)) || /seafood/i.test(venue.name)
      );
    }
    if (currentFilter === 'cafe') {
      return (
        /cafe|stall/i.test(venue.kind) ||
        venue.cuisineTags.some((t) => /cafe|coffee|snack|tea/i.test(t))
      );
    }
    return true;
  });

  return (
    <div className="page pb-24">
      <PageHeader
        title={bookingCopy('Seafood & Beach Dining')}
        subtitle={bookingCopy(
          'Order fresh catch delivered directly to your sunbed or reserve tables with scenic sea views',
        )}
        className="lg:pt-6"
      />

      {/* Filter Tabs */}
      <nav aria-label="Dining categories" className="mt-6 flex flex-wrap items-center gap-2">
        {FILTER_TABS.map((tab) => {
          const active = currentFilter === tab.id;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                active
                  ? 'bg-action-bg text-action-fg shadow-md'
                  : 'bg-surface shadow-1 ring-1 ring-line text-muted hover:border-primary/40 hover:text-fg'
              }`}
            >
              {bookingCopy(tab.label)}
            </Link>
          );
        })}
      </nav>

      {/* Spot quick links */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="font-medium text-muted">{bookingCopy("Spots in Cox's Bazar:")}</span>
        <Link
          href="/d/coxs-bazar/food"
          className="rounded-full bg-surface-alt px-3 py-1 font-medium text-fg transition-colors hover:bg-action-bg hover:text-action-fg"
        >
          {bookingCopy('All spots')}
        </Link>
        <Link
          href="/d/coxs-bazar/food?spot=laboni"
          className="rounded-full bg-surface-alt px-3 py-1 font-medium text-fg transition-colors hover:bg-action-bg hover:text-action-fg"
        >
          {bookingCopy('Laboni Beach')}
        </Link>
        <Link
          href="/d/coxs-bazar/food?spot=kolatoli"
          className="rounded-full bg-surface-alt px-3 py-1 font-medium text-fg transition-colors hover:bg-action-bg hover:text-action-fg"
        >
          {bookingCopy('Kolatoli')}
        </Link>
        <Link
          href="/d/coxs-bazar/food?spot=sugandha"
          className="rounded-full bg-surface-alt px-3 py-1 font-medium text-fg transition-colors hover:bg-action-bg hover:text-action-fg"
        >
          {bookingCopy('Sugandha Beach')}
        </Link>
      </div>

      {filteredVenues.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={UtensilsCrossed}
            title={bookingCopy('No dining venues match this filter')}
            body={bookingCopy(
              'Try selecting another category or view all dining venues across destinations.',
            )}
            action={{ label: bookingCopy('View all venues'), href: '/dining' }}
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredVenues.map((venue) => {
            const imageSrc = venue.imageUrl || venueFallbackImage(venue);
            return (
              <Link
                key={venue.id}
                href={listingHref(venueListingId(venue))}
                className="bg-surface shadow-1 ring-1 ring-line group flex flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-alt">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageSrc}
                    alt={lang === 'bn' ? venue.nameBn || venue.name : venue.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                  {venue.deliveryEnabled ? (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-glass-strong px-3 py-1 text-xs font-bold text-success backdrop-blur-md shadow-sm">
                      <Sparkles className="size-3" />
                      {bookingCopy('Delivers to Sunbed')}
                    </span>
                  ) : venue.reservationsEnabled ? (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-glass-strong px-3 py-1 text-xs font-bold text-primary backdrop-blur-md shadow-sm">
                      {bookingCopy('Reserve a Table')}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h3 className="text-base font-bold text-fg group-hover:text-primary transition-colors">
                      {lang === 'bn' ? venue.nameBn || venue.name : venue.name}
                    </h3>
                    {venue.nameBn ? (
                      <p className="font-bn text-xs text-muted mt-0.5">{venue.nameBn}</p>
                    ) : null}

                    <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                      <MapPin className="size-3.5 flex-none" />
                      <span>{venue.beachPointName ?? 'Town center'}</span>
                      <span>·</span>
                      <Clock className="size-3.5 flex-none" />
                      <span>{hoursRange(venue.openHour, venue.closeHour)}</span>
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {venue.cuisineTags.map((tag) => (
                        <span
                          key={tag}
                          className="bg-surface-alt rounded-full px-2.5 py-0.5 text-[11px] font-medium text-muted"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-line/60 pt-4">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-muted">
                        Items from
                      </span>
                      <p className="text-base font-extrabold text-fg">
                        {venue.priceFromMinor !== null
                          ? formatMoney(venue.priceFromMinor, 'BDT')
                          : '—'}
                      </p>
                    </div>
                    <span className="inline-flex items-center rounded-xl bg-primary/12 px-4 py-2 text-xs font-bold text-primary group-hover:bg-action-bg group-hover:text-action-fg transition-colors">
                      Explore Menu →
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
