import { NavLink } from '@/components/ui/progress-line';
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
import { placePhoto } from '@/lib/place-media';
import { venueFallbackImage } from '@/lib/imagery';
import { Badge } from '@/components/ui/badge';
import { PriceUnit } from '@/components/ui/display';
import { AerialImage, Photo } from './spot-hub-sections';
import { SpotlightLinkCard } from '@/components/motion/primitives';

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
    <SpotlightLinkCard href={href} className={className}>
      {children}
    </SpotlightLinkCard>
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
    <span className="absolute left-2.5 top-2.5 z-[2] inline-flex h-6 items-center gap-1 rounded-full bg-glass-strong px-2.5 text-[11px] font-semibold text-ink shadow-sm backdrop-blur-md sm:left-3 sm:top-3 sm:h-7 sm:gap-1.5 sm:px-3 sm:text-caption">
      <Icon aria-hidden className="size-3 text-primary sm:size-3.5" />
      {lang === 'bn' ? meta.labelBn : meta.label}
    </span>
  );
}

export function HotelCard({
  hotel,
  spotName,
  lang = 'en',
  showTypeBadge = false,
}: {
  hotel: HotelSummaryDto;
  spotName?: string;
  lang?: Language;
  showTypeBadge?: boolean;
}) {
  const bn = lang === 'bn';
  const distanceLabel = bn
    ? `${spotName ?? 'সৈকত'} থেকে ${formatDistance(hotel.distanceMeters, lang)}`
    : `${formatDistance(hotel.distanceMeters)} to ${spotName ?? 'the beach'}`;
  const availabilityLabel =
    hotel.availableRoomsCount > 0
      ? bn
        ? `আজ রাতে ${localizeDigits(hotel.availableRoomsCount, lang)}টি রুম খালি`
        : `${hotel.availableRoomsCount} rooms free tonight`
      : bn
        ? 'রুমের জন্য তারিখ দেখুন'
        : 'Check dates for rooms';

  return (
    <CardShell href={listingHref(hotelListingId(hotel))}>
      <div className="relative h-40 w-full overflow-hidden bg-surface-alt sm:h-44">
        <Photo
          src={hotel.featuredImage}
          alt={hotel.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {showTypeBadge ? <TypeBadge service="stay" lang={lang} /> : null}
        {hotel.starRating > 0 ? (
          <span
            className="absolute right-2.5 top-2.5 z-[2] inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-warn shadow-sm backdrop-blur-sm"
            aria-label={
              bn
                ? `${localizeDigits(hotel.starRating, lang)} তারকা হোটেল`
                : `${hotel.starRating}-star hotel`
            }
          >
            <Star aria-hidden className="size-3 fill-current text-warn" />
            <span className="tabular">{localizeDigits(hotel.starRating, lang)}</span>
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2.5 sm:gap-1.5 sm:px-4 sm:pb-4 sm:pt-3">
        <h3 className="text-[15px] font-bold leading-snug text-fg transition-colors group-hover:text-primary sm:text-base">
          {hotel.name}
        </h3>
        <p className="flex items-center gap-1 text-xs text-muted">
          <MapPin aria-hidden className="size-3.5 flex-none" />
          <span className="truncate">
            {distanceLabel} · {availabilityLabel}
          </span>
        </p>
        <div className="mt-auto pt-1.5 sm:pt-2">
          <PriceUnit from minor={hotel.minPriceMinor} unit="night" lang={lang} />
        </div>
      </div>
    </CardShell>
  );
}

export function VenueCard({
  venue,
  lang = 'en',
  showTypeBadge = false,
}: {
  venue: DiningVenueSummary;
  lang?: Language;
  showTypeBadge?: boolean;
}) {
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
      <div className="relative h-40 w-full overflow-hidden bg-surface-alt sm:h-44">
        <Photo
          src={imageSrc}
          alt={venue.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {showTypeBadge ? <TypeBadge service="food" lang={lang} /> : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2.5 sm:gap-1.5 sm:px-4 sm:pb-4 sm:pt-3">
        <h3 className="text-[15px] font-bold leading-snug text-fg transition-colors group-hover:text-primary sm:text-base">
          {venue.name}
        </h3>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <MapPin aria-hidden className="size-3.5 flex-none" />
          <span className="truncate">{venue.beachPointName ?? (bn ? 'শহরে' : 'In town')}</span>
          <span aria-hidden>·</span>
          <Clock aria-hidden className="size-3.5 flex-none" />
          <span className="truncate">{hoursRange(venue.openHour, venue.closeHour, lang)}</span>
        </p>
        <div className="flex flex-wrap gap-1 pt-0.5 sm:gap-1.5 sm:pt-1">
          <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary sm:px-2.5 sm:text-xs">
            {fact}
          </span>
          {venue.cuisineTags.slice(0, 1).map((tag) => (
            <span
              key={tag}
              className="inline-flex rounded-full bg-surface-alt px-2 py-0.5 text-[11px] text-muted sm:px-2.5 sm:text-xs"
            >
              {tag}
            </span>
          ))}
        </div>
        <div className="mt-auto pt-1.5 sm:pt-2">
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
  showTypeBadge = false,
}: {
  spot: SpotSummaryDto;
  destination: { slug: string; name: string };
  beds?: BeachPointSummary;
  lang?: Language;
  showTypeBadge?: boolean;
}) {
  const bn = lang === 'bn';
  const name = bn ? spot.nameBn?.trim() || spot.name : spot.name;
  const heroImageSrc = placePhoto(spot);

  const facts = [
    spotKindLabel(spot.kind, lang),
    spot.openHours ? hoursRange(spot.openHours.open, spot.openHours.close, lang) : null,
  ].filter(Boolean);
  const bookable = spot.services.stay + spot.services.food;

  return (
    <CardShell href={spotHref(destination.slug, spot.slug)}>
      <div className="relative h-40 w-full overflow-hidden bg-surface-alt sm:h-44">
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
        {showTypeBadge ? (
          <span
            data-testid="spot-type-badge"
            className="absolute left-2.5 top-2.5 z-[2] rounded-full bg-glass-strong px-2.5 py-0.5 text-[11px] font-semibold text-ink shadow-sm backdrop-blur-md sm:left-3 sm:top-3 sm:text-xs"
          >
            {spotKindLabel(spot.kind, lang)}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2.5 sm:gap-1.5 sm:px-4 sm:pb-4 sm:pt-3">
        <h3 className="text-[15px] font-bold leading-snug text-fg transition-colors group-hover:text-primary sm:text-base">
          {name}
        </h3>
        <p className="text-xs text-muted">
          {destination.name} · {facts.join(' · ')}
        </p>
        {beds && beds.totalBeds > 0 ? (
          <div className="mt-auto flex items-center justify-between pt-1.5 sm:pt-2">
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
          <p className="mt-auto pt-1.5 text-xs text-muted sm:pt-2">
            {bn
              ? `বুক করার ${localizeDigits(bookable, lang)}টি জায়গা`
              : `${bookable} ${bookable === 1 ? 'place' : 'places'} to book`}
          </p>
        ) : spot.description ? (
          <p className="mt-auto line-clamp-2 pt-1.5 text-xs text-muted sm:pt-2">
            {spot.description}
          </p>
        ) : null}
      </div>
    </CardShell>
  );
}
