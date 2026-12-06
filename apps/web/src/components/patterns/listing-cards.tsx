import Link from 'next/link';
import { Clock, MapPin, Star, Umbrella } from '@/components/ui/icons';
import type {
  BeachPointSummary,
  DiningVenueSummary,
  HotelSummaryDto,
  SpotSummaryDto,
} from '@coastline/api-contracts';
import { cn } from '@/lib/cn';
import { formatDistance, hoursRange, localizeDigits } from '@/lib/format';
import type { Language } from '@/lib/i18n';
import { VENUE_KIND_LABELS } from '@/lib/dining/admin';
import { hotelListingId, spotKindLabel, listingHref, spotHref, venueListingId } from '@/lib/places';
import { SERVICES } from '@/lib/services';
import { findDroneSpot } from '@/lib/scenic-places-data';
import { venueFallbackImage } from '@/lib/imagery';
import { Badge } from '@/components/ui/badge';
import { PriceUnit } from '@/components/ui/display';
import { AerialImage, Photo } from './spot-hub-sections';

function CardShell({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'glass-card group flex h-full flex-col overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl',
        className,
      )}
    >
      {children}
    </Link>
  );
}

function TypeBadge({
  service,
  lang = 'en',
}: {
  service: 'stay' | 'food' | 'sunbeds';
  lang?: Language;
}) {
  const meta = SERVICES[service];
  const Icon = meta.icon;
  return (
    <span className="absolute left-3 top-3 inline-flex h-7 items-center gap-1.5 rounded-full border border-white/20 bg-[#071316]/80 px-3 text-caption font-semibold text-white backdrop-blur-md shadow-sm">
      <Icon aria-hidden className="size-3.5 text-primary" />
      {lang === 'bn' ? meta.labelBn : meta.label}
    </span>
  );
}

export function HotelCard({
  hotel,
  spotName,
  lang = 'en',
}: {
  hotel: HotelSummaryDto;
  spotName?: string;
  lang?: Language;
}) {
  const bn = lang === 'bn';
  return (
    <CardShell href={listingHref(hotelListingId(hotel))}>
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-alt">
        <Photo
          src={hotel.featuredImage}
          alt={hotel.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <TypeBadge service="stay" lang={lang} />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-bold text-fg transition-colors group-hover:text-primary">
            {hotel.name}
          </h3>
          {hotel.starRating > 0 ? (
            <span
              className="inline-flex flex-none items-center gap-1 rounded-full bg-warn/15 px-2 py-0.5 text-xs font-semibold text-warn"
              aria-label={
                bn
                  ? `${localizeDigits(hotel.starRating, lang)} তারকা হোটেল`
                  : `${hotel.starRating}-star hotel`
              }
            >
              <Star aria-hidden className="size-3.5 fill-current text-warn" />
              <span className="tabular">{localizeDigits(hotel.starRating, lang)}</span>
            </span>
          ) : null}
        </div>
        <p className="flex items-center gap-1 text-xs text-muted">
          <MapPin aria-hidden className="size-3.5 flex-none" />
          <span className="truncate">
            {bn
              ? `${spotName ?? 'সৈকত'} থেকে ${formatDistance(hotel.distanceMeters, lang)}`
              : `${formatDistance(hotel.distanceMeters)} to ${spotName ?? 'the beach'}`}
          </span>
        </p>
        <p className="text-xs text-muted">
          {hotel.availableRoomsCount > 0
            ? bn
              ? `আজ রাতে ${localizeDigits(hotel.availableRoomsCount, lang)}টি রুম খালি`
              : `${hotel.availableRoomsCount} rooms free tonight`
            : bn
              ? 'রুমের জন্য তারিখ দেখুন'
              : 'Check dates for rooms'}
        </p>
        <div className="mt-auto border-t border-line/60 pt-3">
          <PriceUnit from minor={hotel.minPriceMinor} unit="night" lang={lang} />
        </div>
      </div>
    </CardShell>
  );
}

export function VenueCard({ venue, lang = 'en' }: { venue: DiningVenueSummary; lang?: Language }) {
  const bn = lang === 'bn';
  const fact = venue.deliveryEnabled
    ? bn
      ? 'আপনার সানবেডে ডেলিভারি'
      : 'Delivers to your sunbed'
    : venue.reservationsEnabled
      ? bn
        ? 'টেবিল রিজার্ভ করুন'
        : 'Reserve a table'
      : VENUE_KIND_LABELS[venue.kind];
  const imageSrc = venue.imageUrl || venueFallbackImage(venue);
  return (
    <CardShell href={listingHref(venueListingId(venue))}>
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-alt">
        <Photo
          src={imageSrc}
          alt={venue.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <TypeBadge service="food" lang={lang} />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="text-base font-bold text-fg transition-colors group-hover:text-primary">
          {venue.name}
        </h3>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <MapPin aria-hidden className="size-3.5 flex-none" />
          <span className="truncate">{venue.beachPointName ?? (bn ? 'শহরে' : 'In town')}</span>
          <span aria-hidden>·</span>
          <Clock aria-hidden className="size-3.5 flex-none" />
          <span className="truncate">{hoursRange(venue.openHour, venue.closeHour, lang)}</span>
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
            {fact}
          </span>
          {venue.cuisineTags.slice(0, 1).map((tag) => (
            <span
              key={tag}
              className="inline-flex rounded-full bg-surface-alt px-2.5 py-0.5 text-xs text-muted"
            >
              {tag}
            </span>
          ))}
        </div>
        <div className="mt-auto border-t border-line/60 pt-3">
          {venue.priceFromMinor !== null ? (
            <PriceUnit from minor={venue.priceFromMinor} unit="item" lang={lang} />
          ) : (
            <span className="text-xs text-muted">
              {bn ? 'মেনু শিগগিরই আসছে' : 'Menu coming soon'}
            </span>
          )}
        </div>
      </div>
    </CardShell>
  );
}

/** A spot from the places API, with live sunbed counts when it has a sunbed row. */
export function SpotCard({
  spot,
  destination,
  beds,
  lang = 'en',
}: {
  spot: SpotSummaryDto;
  destination: { slug: string; name: string };
  beds?: BeachPointSummary;
  lang?: Language;
}) {
  const bn = lang === 'bn';
  const droneSpot = findDroneSpot(destination.slug, spot.slug);
  const name = bn ? spot.nameBn?.trim() || droneSpot?.bn || spot.name : spot.name;
  const heroImageSrc = droneSpot?.img ? `/media/places/${droneSpot.img}.webp` : null;

  const facts = [
    spotKindLabel(spot.kind, lang),
    spot.openHours ? hoursRange(spot.openHours.open, spot.openHours.close, lang) : null,
  ].filter(Boolean);
  const bookable = spot.services.stay + spot.services.food;

  return (
    <CardShell href={spotHref(destination.slug, spot.slug)}>
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-alt">
        {heroImageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={heroImageSrc}
            alt={name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <AerialImage
            latitude={spot.latitude}
            longitude={spot.longitude}
            zoom={16}
            cols={2}
            rows={2}
            label={`Aerial view of ${spot.name}`}
            className="h-full w-full"
          />
        )}
        <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-[#071316]/80 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-md shadow-sm">
          {spotKindLabel(spot.kind, lang)}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="text-base font-bold text-fg transition-colors group-hover:text-primary">
          {name}
        </h3>
        <p className="text-xs text-muted">
          {destination.name} · {facts.join(' · ')}
        </p>
        {beds && beds.totalBeds > 0 ? (
          <div className="mt-auto flex items-center justify-between border-t border-line/60 pt-3">
            <span className="flex items-center gap-1.5 text-xs">
              <Umbrella aria-hidden className="size-4 text-primary" />
              {bn ? (
                <span className="text-muted">
                  {localizeDigits(beds.totalBeds, lang)}টির মধ্যে{' '}
                  <span className="tabular font-bold text-fg">
                    {localizeDigits(beds.freeBeds, lang)}
                  </span>
                  টি খালি
                </span>
              ) : (
                <>
                  <span className="tabular font-bold text-fg">{beds.freeBeds}</span>
                  <span className="text-muted">of {beds.totalBeds} free</span>
                </>
              )}
            </span>
            <span className="text-xs font-semibold text-primary">
              {bn ? 'রিজার্ভ করুন →' : 'Reserve →'}
            </span>
          </div>
        ) : bookable > 0 ? (
          <p className="mt-auto border-t border-line/60 pt-3 text-xs text-muted">
            {bn
              ? `বুক করার ${localizeDigits(bookable, lang)}টি জায়গা`
              : `${bookable} ${bookable === 1 ? 'place' : 'places'} to book`}
          </p>
        ) : spot.description ? (
          <p className="mt-auto line-clamp-2 border-t border-line/60 pt-3 text-xs text-muted">
            {spot.description}
          </p>
        ) : null}
      </div>
    </CardShell>
  );
}
