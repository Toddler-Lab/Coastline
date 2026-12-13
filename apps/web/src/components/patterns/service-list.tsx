import { NavLink } from '@/components/ui/progress-line';
import { translateBookingText } from '@/lib/booking-copy';
import {
  ArrowRight,
  ArrowUpDown,
  Camera,
  CheckCircle2,
  List,
  Map as MapIcon,
  ShieldCheck,
  Sparkles,
  Umbrella,
  Video,
} from '@/components/ui/icons';
import type {
  BeachPointSummary,
  DestinationDetailDto,
  SpotSummaryDto,
} from '@coastline/api-contracts';
import type { PlaceInventory } from '@/lib/places';
import { sunbedPickerHref } from '@/lib/places';
import { SERVICES, type ServiceKey, listingTypesFor } from '@/lib/services';
import { formatMoney, hoursRange, slotLabel } from '@/lib/format';
import { DiscoveryMap, type DiscoveryPin } from '@/components/map/discovery-map';
import { ChipLink, ChipRow } from '@/components/ui/chip';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';
import { ActivityCard } from '@/components/activities/activity-card';
import { listingSummaryToActivityItem } from '@/lib/activities-data';
import { HotelCard, VenueCard } from './listing-cards';
import type { Language } from '@/lib/i18n';
import { AerialImage, PageHeader } from './spot-hub-sections';
import { DestinationServiceShell } from './destination-service-shell';
import { PlaceBar } from '@/components/shell/place-bar';
import { ServiceNavBar } from '@/components/shell/service-nav-bar';

export type ListParams = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function withParams(base: string, params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const query = search.toString();
  return query ? `${base}?${query}` : base;
}

function SunbedPointCard({ point, lang }: { point: BeachPointSummary; lang: Language }) {
  const bookingCopy = (text: string) => translateBookingText(text, lang);
  return (
    <NavLink
      href={sunbedPickerHref({
        code: point.code,
        destinationSlug: point.destinationSlug,
        spotSlug: point.spotSlug,
      })}
      className="bg-surface shadow-1 ring-1 ring-line group flex h-full overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl"
    >
      <div className="relative aspect-square w-24 flex-none overflow-hidden bg-surface-alt sm:w-32 md:w-44">
        <AerialImage
          latitude={point.latitude}
          longitude={point.longitude}
          zoom={17}
          cols={1}
          rows={1}
          label={`Aerial view of ${point.name}`}
          className="h-full w-full"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent md:hidden" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between p-2.5 sm:p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[15px] font-bold text-fg transition-colors group-hover:text-primary sm:text-base">
              {point.name}
            </h2>
            <span className="inline-flex flex-none items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-semibold text-success sm:gap-1.5 sm:px-2.5 sm:text-xs">
              <span className="size-1.5 rounded-full bg-success animate-pulse" />
              {point.freeBeds} {bookingCopy('free')}
            </span>
          </div>

          <p className="mt-0.5 text-xs text-muted sm:mt-1">
            {hoursRange(point.openHour, point.closeHour, lang)} · {point.totalBeds}{' '}
            {bookingCopy('total sunbeds')}
          </p>

          <p className="mt-0.5 hidden text-xs text-muted sm:mt-1 sm:block">
            {bookingCopy('Reference slot:')}
            <span className="font-medium text-fg">{slotLabel(point.referenceSlotLabel, lang)}</span>
          </p>
        </div>

        <div className="mt-2 flex items-center justify-between pt-2 sm:mt-3 sm:border-t sm:border-line/60 sm:pt-3">
          <div>
            <span className="hidden text-xs uppercase tracking-wider text-muted sm:inline">
              {bookingCopy('Hourly Rate')}
            </span>
            <p className="text-sm font-bold text-fg">
              {formatMoney(point.defaultHourlyPriceMinor, point.currency, lang)}
              <span className="text-xs font-normal text-muted"> {bookingCopy('/ hr')}</span>
            </p>
          </div>
          <span className="inline-flex items-center rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition-colors group-hover:bg-action-bg group-hover:text-action-fg sm:px-3 sm:py-1.5">
            {bookingCopy('Select Beds →')}
          </span>
        </div>
      </div>
    </NavLink>
  );
}

/** List page shape (design.md 4.1): filter chips, then one-column cards growing to three. */
export function ServiceListView({
  destination,
  spot,
  service,
  inventory,
  params,
  offline,
  lang = 'en',
}: {
  lang?: Language;
  destination: DestinationDetailDto;
  spot: SpotSummaryDto | null;
  service: ServiceKey;
  inventory: PlaceInventory;
  params: ListParams;
  offline: boolean;
}) {
  const bookingCopy = (text: string) => translateBookingText(text, lang);
  const meta = SERVICES[service];
  const base = spot
    ? `/d/${destination.slug}/s/${spot.slug}/${service}`
    : `/d/${destination.slug}/${service}`;
  const placeName = spot
    ? lang === 'bn'
      ? spot.nameBn || spot.name
      : spot.name
    : lang === 'bn'
      ? destination.nameBn || destination.name
      : destination.name;
  const backHref = spot ? `/d/${destination.slug}/s/${spot.slug}` : `/d/${destination.slug}`;
  const sort = one(params.sort) ?? 'recommended';
  const filter = one(params.filter);
  const spotFilter = spot ? spot.slug : one(params.spot);
  const spotNames = new Map(destination.spots.map((item) => [item.slug, item.name]));

  let body: React.ReactNode = null;
  let count = 0;
  let mapItems: DiscoveryPin[] = [];
  const pinForSpot = (
    id: string,
    title: string,
    slug: string | null,
    href: string,
  ): DiscoveryPin[] => {
    const location = destination.spots.find((s) => s.slug === slug);
    return location
      ? [
          {
            id,
            title: `${title} · ${location.name}`,
            latitude: location.latitude,
            longitude: location.longitude,
            href,
          },
        ]
      : [];
  };
  const filters: React.ReactNode[] = [];

  if (!spot && (service === 'stay' || service === 'food')) {
    const slugs = [
      ...new Set(
        (service === 'stay' ? inventory.hotels : inventory.venues)
          .map((item) => item.spotSlug)
          .filter((slug): slug is string => Boolean(slug)),
      ),
    ];
    if (slugs.length > 1) {
      filters.push(
        <ChipLink
          key="all"
          href={withParams(base, {
            view: one(params.view),
            sort: sort === 'recommended' ? undefined : sort,
            filter,
          })}
          selected={!spotFilter}
        >
          {bookingCopy('All spots')}
        </ChipLink>,
        ...slugs.map((slug) => (
          <ChipLink
            key={slug}
            href={withParams(base, {
              view: one(params.view),
              spot: slug,
              sort: sort === 'recommended' ? undefined : sort,
              filter,
            })}
            selected={spotFilter === slug}
          >
            {spotNames.get(slug) ?? slug}
          </ChipLink>
        )),
      );
    }
  }

  if (service === 'stay') {
    const hotels = inventory.hotels
      .filter((hotel) => !spotFilter || hotel.spotSlug === spotFilter)
      .sort((a, b) =>
        sort === 'price'
          ? a.minPriceMinor - b.minPriceMinor
          : sort === 'distance'
            ? a.distanceMeters - b.distanceMeters
            : Number(b.isFeatured) - Number(a.isFeatured) || b.starRating - a.starRating,
      );
    count = hotels.length;
    mapItems = hotels.map((h) => ({
      id: h.id,
      title: h.name,
      latitude: h.latitude,
      longitude: h.longitude,
      href: `/l/hotel-${h.slug}`,
    }));
    body = (
      <ul className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {hotels.map((hotel) => (
          <li key={hotel.id}>
            <HotelCard
              hotel={hotel}
              spotName={hotel.spotSlug ? spotNames.get(hotel.spotSlug) : undefined}
              lang={lang}
            />
          </li>
        ))}
      </ul>
    );
  } else if (service === 'food') {
    const keep = {
      view: one(params.view),
      spot: spot ? undefined : one(params.spot),
      sort: sort === 'recommended' ? undefined : sort,
    };
    filters.push(
      <ChipLink
        key="reserve"
        href={withParams(base, { ...keep, filter: filter === 'reserve' ? undefined : 'reserve' })}
        selected={filter === 'reserve'}
      >
        {bookingCopy('Reserve a table')}
      </ChipLink>,
      <ChipLink
        key="delivers"
        href={withParams(base, { ...keep, filter: filter === 'delivers' ? undefined : 'delivers' })}
        selected={filter === 'delivers'}
      >
        {bookingCopy('Delivers to your sunbed')}
      </ChipLink>,
    );
    const venues = inventory.venues
      .filter((venue) => !spotFilter || venue.spotSlug === spotFilter)
      .filter((venue) =>
        filter === 'reserve'
          ? venue.reservationsEnabled
          : filter === 'delivers'
            ? venue.deliveryEnabled
            : true,
      )
      .sort((a, b) =>
        sort === 'price' ? (a.priceFromMinor ?? Infinity) - (b.priceFromMinor ?? Infinity) : 0,
      );
    count = venues.length;
    mapItems = venues.flatMap((v) =>
      pinForSpot(v.id, v.name, v.spotSlug, `/l/dining-${v.code.toLowerCase()}`),
    );
    body = (
      <ul className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {venues.map((venue) => (
          <li key={venue.id}>
            <VenueCard venue={venue} lang={lang} />
          </li>
        ))}
      </ul>
    );
  } else if (service === 'sunbeds') {
    const points = inventory.spots.filter(
      (item) => item.totalBeds > 0 && (!spot || item.spotSlug === spot.slug),
    );
    count = points.length;
    mapItems = points.map((p) => ({
      id: p.code,
      title: p.name,
      latitude: p.latitude,
      longitude: p.longitude,
      href: sunbedPickerHref(p),
    }));
    body = (
      <ul className="grid gap-3 sm:gap-4 md:grid-cols-2">
        {points.map((item) => (
          <li key={item.code}>
            <SunbedPointCard point={item} lang={lang} />
          </li>
        ))}
      </ul>
    );
  } else if (service === 'photographers') {
    body = (
      <NavLink
        className="bg-surface shadow-1 ring-1 ring-line block rounded-2xl p-6 font-semibold text-primary"
        href={`/d/${destination.slug}/photographers`}
      >
        {lang === 'bn'
          ? 'ফটোগ্রাফার ও তাঁদের বর্তমান প্যাকেজ দেখুন →'
          : bookingCopy('Browse photographers and their current packages →')}
      </NavLink>
    );
  } else if (service === 'things-to-do' || service === 'rides') {
    const types = listingTypesFor(service);
    const liveOfferings = (inventory.offerings ?? []).filter((l) => {
      if (spotFilter && l.spotSlug !== spotFilter) return false;
      return types.includes(l.type);
    });
    const rawItems = liveOfferings.map(listingSummaryToActivityItem);
    mapItems = liveOfferings.flatMap((l) =>
      pinForSpot(l.id, l.title, l.spotSlug, `/l/activity-${l.slug}`),
    );
    const items = [...rawItems].sort((a, b) =>
      sort === 'price' ? a.priceMinor - b.priceMinor : b.rating - a.rating,
    );
    count = items.length;
    body = (
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item, idx) => (
          <li key={item.slug}>
            <ActivityCard activity={item} index={idx} />
          </li>
        ))}
      </ul>
    );
  }

  const sortable =
    (service === 'stay' ||
      service === 'food' ||
      service === 'rides' ||
      service === 'things-to-do') &&
    count > 1;

  const content = (
    <>
      {filters.length > 0 ? (
        <div className="mt-2">
          <ChipRow label={bookingCopy('Filters')} className="min-w-0">
            {filters}
          </ChipRow>
        </div>
      ) : null}

      {count > 0 ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-body-sm">
          <div className={sortable ? 'flex flex-wrap items-center gap-2' : 'hidden'}>
            <ArrowUpDown aria-hidden className="size-4 text-muted" />
            <span className="text-muted">{bookingCopy('Sort by:')}</span>
            {(service === 'stay'
              ? ['recommended', 'price', 'distance']
              : ['recommended', 'price']
            ).map((option) => (
              <NavLink
                key={option}
                href={withParams(base, {
                  spot: spot ? undefined : one(params.spot),
                  filter,
                  sort: option === 'recommended' ? undefined : option,
                  view: one(params.view),
                })}
                aria-current={sort === option ? 'true' : undefined}
                className={
                  sort === option
                    ? 'inline-flex h-9 items-center rounded-full bg-primary/10 px-3 font-semibold text-primary'
                    : 'inline-flex h-9 items-center rounded-full px-3 text-muted hover:bg-surface-alt hover:text-fg'
                }
              >
                {option === 'recommended'
                  ? bookingCopy('Recommended')
                  : option === 'price'
                    ? bookingCopy('Price')
                    : bookingCopy('Distance')}
              </NavLink>
            ))}
          </div>

          <div className="inline-flex items-center rounded-full border border-line bg-surface p-0.5">
            <NavLink
              href={withParams(base, {
                spot: spot ? undefined : one(params.spot),
                filter,
                sort: sort === 'recommended' ? undefined : sort,
              })}
              aria-current={one(params.view) !== 'map' ? 'true' : undefined}
              className={
                one(params.view) !== 'map'
                  ? 'inline-flex items-center gap-1.5 rounded-full bg-action-bg px-3 py-1 text-xs font-semibold text-action-fg'
                  : 'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-muted hover:text-fg'
              }
            >
              <List className="size-3.5" aria-hidden />
              {bookingCopy('List')}
            </NavLink>
            <NavLink
              href={withParams(base, {
                spot: spot ? undefined : one(params.spot),
                filter,
                sort: sort === 'recommended' ? undefined : sort,
                view: 'map',
              })}
              aria-current={one(params.view) === 'map' ? 'true' : undefined}
              className={
                one(params.view) === 'map'
                  ? 'inline-flex items-center gap-1.5 rounded-full bg-action-bg px-3 py-1 text-xs font-semibold text-action-fg'
                  : 'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-muted hover:text-fg'
              }
            >
              <MapIcon className="size-3.5" aria-hidden />
              {bookingCopy('Map')}
            </NavLink>
          </div>
        </div>
      ) : null}

      <div className="mt-6">
        {offline ? (
          <ErrorState
            message={bookingCopy(
              "Coastline's booking service did not answer. Try again in a moment.",
            )}
            retryHref={base}
          />
        ) : count > 0 || service === 'photographers' ? (
          one(params.view) === 'map' ? (
            <div className="space-y-6">
              {mapItems.length ? (
                <DiscoveryMap
                  items={mapItems}
                  label={`${bookingCopy(meta.label)} · ${placeName}`}
                />
              ) : (
                <p className="text-muted">
                  {lang === 'bn'
                    ? 'এই ফলাফলের অবস্থান দেওয়া নেই।'
                    : bookingCopy('Locations have not been added for these results.')}
                </p>
              )}
              {service !== 'stay' && service !== 'sunbeds' ? (
                <p className="text-sm text-muted">
                  {lang === 'bn'
                    ? 'পিনে সংশ্লিষ্ট স্পটের অবস্থান দেখানো হয়েছে।'
                    : bookingCopy('Pins show the associated spot location.')}
                </p>
              ) : null}
              {body}
            </div>
          ) : (
            body
          )
        ) : (
          <EmptyState
            icon={meta.icon}
            title={
              lang === 'bn'
                ? `${placeName}-এ এখনও ${bookingCopy(meta.label)} নেই`
                : `No ${meta.noun} ${spot ? bookingCopy('at') : bookingCopy('in')} ${placeName} yet`
            }
            body={
              spot
                ? lang === 'bn'
                  ? `${destination.nameBn || destination.name}-এর সব ${bookingCopy(meta.label)} দেখুন।`
                  : `See all ${meta.noun} across ${destination.name}.`
                : filter || spotFilter
                  ? bookingCopy('Try removing a filter.')
                  : bookingCopy('Providers have not listed any here yet. Check back soon.')
            }
            action={
              spot
                ? {
                    label: `${bookingCopy(meta.label)} in ${destination.name}`,
                    href: `/d/${destination.slug}/${service}`,
                  }
                : filter || spotFilter
                  ? { label: bookingCopy('Clear filters'), href: base }
                  : { label: `Back to ${destination.name}`, href: `/d/${destination.slug}` }
            }
          />
        )}
      </div>
    </>
  );

  if (!spot) {
    return (
      <DestinationServiceShell
        destination={destination}
        service={service}
        countLabel={
          count > 0
            ? lang === 'bn'
              ? `${count.toLocaleString('bn-BD')}টি স্থান`
              : `${count} ${count === 1 ? 'place' : 'places'}`
            : undefined
        }
      >
        {content}
      </DestinationServiceShell>
    );
  }

  return (
    <div className="page pb-24" data-accent={destination.accent}>
      {/* Spot-level Navigation Header */}
      <div className="flex items-center gap-2 py-2 text-xs text-muted">
        <NavLink href="/" className="hover:text-fg">
          {bookingCopy('Bangladesh')}
        </NavLink>
        <span>/</span>
        <NavLink href={`/d/${destination.slug}`} className="hover:text-fg">
          {destination.name}
        </NavLink>
        <span>/</span>
        <NavLink href={`/d/${destination.slug}/s/${spot.slug}`} className="hover:text-fg">
          {spot.name}
        </NavLink>
        <span>/</span>
        <span className="font-semibold text-fg">{bookingCopy(meta.label)}</span>
      </div>

      <PageHeader
        title={`${bookingCopy(meta.label)} ${bookingCopy('at')} ${placeName}`}
        subtitle={
          count > 0
            ? lang === 'bn'
              ? `${count.toLocaleString('bn-BD')}টি স্থান পাওয়া যাচ্ছে`
              : `${count} ${count === 1 ? 'place' : 'places'} available`
            : undefined
        }
        backHref={backHref}
        backLabel={lang === 'bn' ? `${placeName}-এ ফিরে যান` : `Back to ${placeName}`}
        className="lg:pt-4"
      />
      <PlaceBar
        destination={{
          slug: destination.slug,
          name: destination.name,
          nameBn: destination.nameBn,
          spots: [spot],
        }}
        className="mb-4"
      />
      <ServiceNavBar
        destinationSlug={destination.slug}
        spotSlug={spot.slug}
        activeService={service}
        className="mb-6"
      />
      {content}
    </div>
  );
}
