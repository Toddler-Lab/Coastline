import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import {
  BedDouble,
  Clock,
  LifeBuoy,
  MapPin,
  Navigation,
  Phone,
  ScrollText,
  Star,
  Truck,
  Umbrella,
  Users,
  UtensilsCrossed,
} from '@/components/ui/icons';
import type { DiningVenueDetail, HotelDetailDto, ListingDetailDto } from '@coastline/api-contracts';
import { CANCEL_CUTOFF_MINUTES, RESERVATION_CANCEL_CUTOFF_MINUTES } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage, isNotFound } from '@/lib/places-server';
import { listingHref, parseListingId } from '@/lib/places';
import { venueFallbackImage } from '@/lib/imagery';
import { formatDistance, formatMoney, hoursRange, localizeDigits, slotLabel } from '@/lib/format';
import { getI18n } from '@/lib/i18n-server';
import { translate, type Language } from '@/lib/i18n';
import { VENUE_KIND_LABELS } from '@/lib/dining/admin';
import {
  ACTIVITY_CATEGORY_META,
  listingSummaryToActivityItem,
  type ActivityItem,
} from '@/lib/activities-data';
import { ActivityBookingPanel } from '@/components/activities/activity-booking-sheet';
import { buttonClass } from '@/components/ui/button';
import { Card, PriceUnit, Section } from '@/components/ui/display';
import { Badge } from '@/components/ui/badge';
import { ErrorState } from '@/components/ui/feedback-states';
import { DetailLayout, FactChips, Gallery } from '@/components/patterns/listing-detail-sections';
import { ListingReviewsSection } from '@/components/reviews/listing-reviews-section';
import { withPlannerReturnQuery } from '@/components/planner/planner-session';
import { reviewListingKey } from '@/lib/reviews';
import { PLACE_PLACEHOLDER } from '@/lib/place-media';
import { isFromPlanner, PlannerReturnBar } from './planner-return-bar';
import { getPlannerReturnRoute } from '@/components/planner/planner-session';

type Params = { listing: string };
type Search = Record<string, string | string[] | undefined>;

type Loaded =
  | { kind: 'hotel'; hotel: HotelDetailDto }
  | { kind: 'dining'; venue: DiningVenueDetail }
  | { kind: 'activity'; activity: ActivityItem; liveListing: ListingDetailDto | null }
  | { kind: 'error'; message: string }
  | null;

async function load(id: string): Promise<Loaded> {
  const ref = parseListingId(id);
  if (!ref) return null;
  const viewer = await getViewer();
  if (ref.kind === 'activity') {
    let liveListing: ListingDetailDto;
    try {
      liveListing = await serverApi<ListingDetailDto>(
        `/listings/${encodeURIComponent(ref.slug)}`,
        viewer.userId,
      );
    } catch (error) {
      if (isNotFound(error)) return null;
      return { kind: 'error', message: apiErrorMessage(error) };
    }
    const activity: ActivityItem = {
      ...listingSummaryToActivityItem(liveListing),
      description: liveListing.description || liveListing.summary,
      gallery: liveListing.galleryImages.length
        ? liveListing.galleryImages
        : [liveListing.featuredImage ?? PLACE_PLACEHOLDER],
    };
    return { kind: 'activity', activity, liveListing };
  }
  try {
    if (ref.kind === 'hotel') {
      return {
        kind: 'hotel',
        hotel: await serverApi<HotelDetailDto>(
          `/hotels/${encodeURIComponent(ref.slug)}`,
          viewer.userId,
        ),
      };
    }
    return {
      kind: 'dining',
      venue: await serverApi<DiningVenueDetail>(
        `/dining/venues/${encodeURIComponent(ref.code)}`,
        viewer.userId,
      ),
    };
  } catch (error) {
    if (isNotFound(error)) return null;
    return { kind: 'error', message: apiErrorMessage(error) };
  }
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const data = await load((await params).listing);
  const { lang, t } = await getI18n();
  const bn = lang === 'bn';
  if (data?.kind === 'hotel')
    return {
      title: (bn && data.hotel.banglaName) || data.hotel.name,
      description: data.hotel.description,
    };
  if (data?.kind === 'dining')
    return {
      title: (bn && data.venue.nameBn) || data.venue.name,
      description: data.venue.description ?? undefined,
    };
  if (data?.kind === 'activity')
    return {
      title: (bn && data.activity.titleBn) || data.activity.title,
      description: data.activity.summary,
    };
  return { title: t('Listing', 'লিস্টিং') };
}

function HelpLink({ lang }: { lang: Language }) {
  const label = translate(lang, 'nav.help');
  return (
    <NavLink
      href="/help"
      aria-label={label}
      title={label}
      className="inline-flex size-11 items-center justify-center rounded-full text-danger hover:bg-surface-alt lg:hidden"
    >
      <LifeBuoy aria-hidden className="size-6" />
    </NavLink>
  );
}

function LocationCard({
  title,
  address,
  latitude,
  longitude,
  lang,
}: {
  lang: Language;
  title: string;
  address: string | null;
  latitude?: number;
  longitude?: number;
}) {
  const directions =
    latitude !== undefined && longitude !== undefined
      ? `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
      : null;
  return (
    <Card className="flex items-start gap-3 p-4">
      <MapPin aria-hidden className="mt-0.5 size-6 flex-none text-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-title-sm">{title}</p>
        {address ? <p className="text-body-sm text-muted">{address}</p> : null}
      </div>
      {directions ? (
        <a
          href={directions}
          target="_blank"
          rel="noreferrer"
          className={buttonClass('secondary', 'sm')}
        >
          <Navigation aria-hidden className="size-4" /> {translate(lang, 'common.directions')}
        </a>
      ) : null}
    </Card>
  );
}

export default async function ListingPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams?: Promise<Search>;
}) {
  const id = (await params).listing;
  const query = searchParams ? await searchParams : undefined;
  const fromPlan = isFromPlanner(query);
  const planRoute = getPlannerReturnRoute(query);
  const data = await load(id);
  const { lang, m, t } = await getI18n();
  const bn = lang === 'bn';
  const n = (value: number) => localizeDigits(value, lang);
  if (data && data.kind === 'activity' && data.liveListing?.attributes.ridePackage === true)
    redirect(
      `/d/${data.liveListing.destinationSlug}/rides?package=${encodeURIComponent(data.liveListing.slug)}`,
    );
  if (!data) notFound();
  if (data.kind === 'error') {
    return (
      <>
        {fromPlan ? <PlannerReturnBar lang={lang} routeCode={planRoute} /> : null}
        <div className="page py-10">
          <ErrorState
            title={t('This listing could not be loaded', 'এই লিস্টিংটি লোড করা যায়নি')}
            retryLabel={m('common.retry')}
            message={data.message}
            retryHref={fromPlan ? withPlannerReturnQuery(listingHref(id)) : listingHref(id)}
          />
        </div>
      </>
    );
  }

  const bookHref = `${listingHref(id)}/book`;
  const bookLinkHref = fromPlan ? withPlannerReturnQuery(bookHref) : bookHref;

  if (data.kind === 'activity') {
    const { activity, liveListing } = data;
    const catMeta = ACTIVITY_CATEGORY_META[activity.category];
    // The live listing's rating comes from real reviews; the catalogue figure is only a fallback.
    const rating = liveListing
      ? { avg: liveListing.ratingAvg, count: liveListing.ratingCount }
      : { avg: activity.rating, count: activity.reviewsCount };
    const card = (
      <Card className="p-5 shadow-soft">
        <div className="mb-4 flex items-baseline justify-between border-b border-line pb-3">
          <PriceUnit from minor={activity.priceMinor} unit={activity.priceUnitLabel} lang={lang} />
          {rating.count > 0 ? (
            <a
              href="#reviews"
              className="inline-flex items-center gap-1 rounded-full bg-warn/15 px-2.5 py-0.5 text-xs font-semibold text-warn"
            >
              <Star aria-hidden className="size-3.5 fill-current" />
              {localizeDigits(rating.avg.toFixed(1), lang)} ({n(rating.count)})
            </a>
          ) : (
            <span className="rounded-full bg-surface-alt px-2.5 py-0.5 text-xs font-semibold text-muted">
              {t('New', 'নতুন')}
            </span>
          )}
        </div>
        <ActivityBookingPanel activity={activity} liveListing={liveListing} />
      </Card>
    );

    return (
      <>
        {fromPlan ? <PlannerReturnBar lang={lang} routeCode={planRoute} /> : null}
        <DetailLayout
          backHref={`/d/${activity.destinationSlug}/s/${activity.spotSlug}`}
        backLabel={t(`Back to ${activity.spotName}`, `${activity.spotName}-এ ফিরে যান`)}
        headerActions={<HelpLink lang={lang} />}
        gallery={<Gallery images={activity.gallery} alt={activity.title} />}
        bookingCard={card}
        bookingBar={
          <div className="flex items-center gap-3">
            <PriceUnit
              from
              minor={activity.priceMinor}
              unit={activity.priceUnitLabel}
              className="flex-1"
              lang={lang}
            />
            <a href="#activity-book-panel" className={buttonClass('primary', 'lg')}>
              {t('Reserve', 'রিজার্ভ করুন')}
            </a>
          </div>
        }
      >
        <header>
          <Badge tone="primary">{catMeta.label}</Badge>
          <h1 className="mt-2 text-title-lg">
            {bn && activity.titleBn ? activity.titleBn : activity.title}
          </h1>
          {activity.titleBn ? (
            <p lang={bn ? 'en' : 'bn'} className="text-body text-muted">
              {bn ? activity.title : activity.titleBn}
            </p>
          ) : null}
          <p className="mt-1 flex items-center gap-1 text-body-sm text-muted">
            <MapPin aria-hidden className="size-4" />
            {activity.spotName} · {activity.destinationName} · {activity.providerName}
          </p>
        </header>

        <FactChips
          facts={[
            { icon: Clock, label: activity.duration },
            { icon: Users, label: activity.groupLimit },
            { icon: MapPin, label: activity.spotName },
          ]}
        />

        <Section title={t('About this experience', 'এই অভিজ্ঞতা সম্পর্কে')}>
          <p className="text-body text-muted leading-relaxed">{activity.description}</p>
        </Section>

        <Section title={t('Highlights', 'বিশেষ দিক')}>
          <ul className="space-y-2 text-body-sm text-fg">
            {activity.highlights.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-1.5 size-1.5 flex-none rounded-full bg-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title={t('What is included', 'যা যা অন্তর্ভুক্ত')}>
          <div className="flex flex-wrap gap-2">
            {activity.included.map((item) => (
              <Badge key={item} tone="neutral">
                {item}
              </Badge>
            ))}
          </div>
        </Section>

        <Section title={t('Safety & cancellation', 'নিরাপত্তা ও বাতিল')}>
          <Card className="space-y-2 p-4 text-body-sm text-muted">
            <p className="flex items-start gap-2 text-fg">
              <ScrollText aria-hidden className="mt-0.5 size-4 flex-none text-primary" />
              <span>{activity.safetyNote}</span>
            </p>
            <p>{activity.cancellationText}</p>
          </Card>
        </Section>

        <ListingReviewsSection listingKey={reviewListingKey(id, liveListing?.publicId)} />

        <div id="activity-book-panel" className="lg:hidden">
          <Section title={t('Book this activity', 'এই অ্যাক্টিভিটি বুক করুন')}>
            <Card className="p-4">
              <ActivityBookingPanel activity={activity} liveListing={liveListing} />
            </Card>
          </Section>
        </div>
      </DetailLayout>
      </>
    );
  }

  if (data.kind === 'hotel') {
    const { hotel } = data;
    const card = (
      <Card className="p-5 shadow-soft">
        <PriceUnit from minor={hotel.minPriceMinor} unit="night" lang={lang} />
        <p className="mt-1 text-body-sm text-muted">
          {t('Check-in', 'চেক-ইন')} {slotLabel(hotel.checkInTime, lang)} ·{' '}
          {t('Check-out', 'চেক-আউট')} {slotLabel(hotel.checkOutTime, lang)}
        </p>
        <NavLink pendingStyle="button" href={bookLinkHref} className={buttonClass('primary', 'lg', 'mt-4 w-full')}>
          {t('Choose dates and room', 'তারিখ ও রুম বেছে নিন')}
        </NavLink>
        <p className="mt-3 text-center text-body-sm text-muted">
          {t('You will see the total before you pay.', 'পরিশোধের আগে আপনি মোট খরচ দেখতে পাবেন।')}
        </p>
      </Card>
    );
    return (
      <>
        {fromPlan ? <PlannerReturnBar lang={lang} routeCode={planRoute} /> : null}
        <DetailLayout
          backHref={`/d/${hotel.destinationSlug}/stay`}
        backLabel={t('All stays', 'সব থাকার জায়গা')}
        headerActions={
          <>
            <HelpLink lang={lang} />
          </>
        }
        gallery={
          <Gallery images={[hotel.featuredImage, ...hotel.galleryImages]} alt={hotel.name} />
        }
        bookingCard={card}
        bookingBar={
          <div className="flex items-center gap-3">
            <PriceUnit
              from
              minor={hotel.minPriceMinor}
              unit="night"
              className="flex-1"
              lang={lang}
            />
            <NavLink pendingStyle="button" href={bookLinkHref} className={buttonClass('primary', 'lg')}>
              {t('Choose room', 'রুম বেছে নিন')}
            </NavLink>
          </div>
        }
      >
        <header>
          <h1 className="text-title-lg">
            {bn && hotel.banglaName ? hotel.banglaName : hotel.name}
          </h1>
          {hotel.banglaName ? (
            <p lang={bn ? 'en' : 'bn'} className="text-body text-muted">
              {bn ? hotel.name : hotel.banglaName}
            </p>
          ) : null}
          <p className="mt-1 flex items-center gap-1 text-body-sm text-muted">
            <MapPin aria-hidden className="size-4" /> {hotel.address}
          </p>
        </header>
        <FactChips
          facts={[
            ...(hotel.starRating > 0
              ? [
                  {
                    icon: Star,
                    label: t(
                      `${hotel.starRating}-star hotel`,
                      `${n(hotel.starRating)} তারকা হোটেল`,
                    ),
                  },
                ]
              : []),
            {
              icon: Umbrella,
              label: t(
                `${formatDistance(hotel.distanceMeters)} to the beach`,
                `সৈকত থেকে ${formatDistance(hotel.distanceMeters, lang)}`,
              ),
            },
            {
              icon: BedDouble,
              label: t(
                `${hotel.roomTypes.length} room types`,
                `${n(hotel.roomTypes.length)} ধরনের রুম`,
              ),
            },
          ]}
        />
        <p className="text-body">{hotel.description}</p>

        {hotel.amenities.length > 0 ? (
          <Section title={t('What is included', 'যা যা অন্তর্ভুক্ত')}>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-body-sm md:grid-cols-3">
              {hotel.amenities.map((amenity) => (
                <li key={amenity} className="flex items-center gap-2">
                  <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                  {amenity}
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        <Section id="rooms" title={t('Rooms', 'রুম')}>
          <ul className="space-y-3">
            {hotel.roomTypes.map((room) => (
              <li key={room.id}>
                <Card className="flex flex-col gap-3 overflow-hidden md:flex-row">
                  {room.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={room.images[0]}
                      alt={room.name}
                      loading="lazy"
                      className="aspect-[4/3] w-full object-cover md:w-48"
                    />
                  ) : null}
                  <div className="flex flex-1 flex-col gap-1 p-4 md:pl-0">
                    <h3 className="text-title-sm">{room.name}</h3>
                    <p className="flex flex-wrap gap-x-3 text-body-sm text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users aria-hidden className="size-4" />{' '}
                        {t(`Sleeps ${room.maxGuests}`, `${n(room.maxGuests)} জন থাকতে পারেন`)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BedDouble aria-hidden className="size-4" /> {room.bedConfig}
                      </span>
                    </p>
                    {room.description ? (
                      <p className="text-body-sm text-muted">{room.description}</p>
                    ) : null}
                    <div className="mt-auto flex items-center justify-between gap-3 pt-2">
                      <PriceUnit
                        minor={room.basePriceMinor}
                        currency={room.currency}
                        unit="night"
                        lang={lang}
                      />
                      <NavLink pendingStyle="button"
                        href={
                          fromPlan
                            ? withPlannerReturnQuery(`${bookHref}?room=${room.id}`)
                            : `${bookHref}?room=${room.id}`
                        }
                        className={buttonClass('secondary', 'sm')}
                      >
                        {t('Select', 'বেছে নিন')}
                      </NavLink>
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </Section>

        <Section title={t('Cancellation', 'বাতিল')}>
          <p className="flex gap-2 text-body-sm text-muted">
            <ScrollText aria-hidden className="size-5 flex-none" />
            {t(
              `Free cancellation until ${CANCEL_CUTOFF_MINUTES} minutes before check-in (${slotLabel(hotel.checkInTime)}). After that the booking cannot be cancelled in the app.`,
              `চেক-ইনের (${slotLabel(hotel.checkInTime, lang)}) ${n(CANCEL_CUTOFF_MINUTES)} মিনিট আগে পর্যন্ত বিনা খরচে বাতিল করা যায়। এরপর অ্যাপে বুকিং বাতিল করা যাবে না।`,
            )}
          </p>
        </Section>

        <Section title={t('Location and contact', 'অবস্থান ও যোগাযোগ')}>
          <div className="space-y-3">
            <LocationCard
              lang={lang}
              title={hotel.name}
              address={hotel.address}
              latitude={hotel.latitude}
              longitude={hotel.longitude}
            />
            <Card className="flex items-center gap-3 p-4">
              <Phone aria-hidden className="size-6 flex-none text-primary" />
              <div className="flex-1">
                <p className="text-title-sm">{t('Contact the hotel', 'হোটেলে যোগাযোগ করুন')}</p>
                <p className="text-body-sm text-muted">
                  {t('In-app messages arrive with the inbox.', 'অ্যাপের বার্তা ইনবক্সে আসে।')}
                </p>
              </div>
              <a href={`tel:${hotel.phone}`} className={buttonClass('secondary', 'sm')}>
                {t('Call', 'কল করুন')}
              </a>
            </Card>
          </div>
        </Section>

        <ListingReviewsSection listingKey={reviewListingKey(id)} />
      </DetailLayout>
      </>
    );
  }

  const { venue } = data;
  const primary =
    venue.reservationsEnabled || venue.deliveryEnabled
      ? { href: bookLinkHref, label: t('Order', 'অর্ডার করুন') }
      : null;
  const hours = hoursRange(venue.openHour, venue.closeHour, lang);

  const card = (
    <Card className="p-5 shadow-soft">
      {venue.priceFromMinor !== null ? (
        <PriceUnit
          from
          minor={venue.priceFromMinor}
          currency={venue.currency}
          unit="item"
          lang={lang}
        />
      ) : null}
      <p className="mt-1 text-body-sm text-muted">
        {t('Open', 'খোলা')} {hours}
      </p>
      {venue.reservationsEnabled ? (
        <p className="mt-1 text-body-sm text-muted">
          {venue.reservationDepositMinor > 0
            ? t(
                `Table deposit ${formatMoney(venue.reservationDepositMinor, venue.currency)}`,
                `টেবিলের জামানত ${formatMoney(venue.reservationDepositMinor, venue.currency, lang)}`,
              )
            : t('No deposit for tables', 'টেবিলের জন্য জামানত নেই')}
        </p>
      ) : null}
      {primary ? (
        <NavLink pendingStyle="button" href={primary.href} className={buttonClass('primary', 'lg', 'mt-4 w-full')}>
          {primary.label}
        </NavLink>
      ) : (
        <p className="mt-4 text-body-sm text-muted">
          {t(
            'This venue does not take bookings in the app. Walk in during opening hours.',
            'এই জায়গাটি অ্যাপে বুকিং নেয় না। খোলার সময়ে সরাসরি চলে আসুন।',
          )}
        </p>
      )}
    </Card>
  );

  return (
    <>
      {fromPlan ? <PlannerReturnBar lang={lang} routeCode={planRoute} /> : null}
      <DetailLayout
        backHref={`/d/${venue.destinationSlug}/food`}
      backLabel={t('All food', 'সব খাবার')}
      headerActions={
        <>
          <HelpLink lang={lang} />
        </>
      }
      gallery={<Gallery images={[venue.imageUrl || venueFallbackImage(venue)]} alt={venue.name} />}
      bookingCard={card}
      bookingBar={
        primary ? (
          <div className="flex items-center gap-2">
            {venue.priceFromMinor !== null ? (
              <PriceUnit
                from
                minor={venue.priceFromMinor}
                currency={venue.currency}
                unit="item"
                className="flex-1"
                lang={lang}
              />
            ) : (
              <span className="flex-1" />
            )}
            <NavLink pendingStyle="button"
              href={primary.href}
              className={buttonClass('primary', 'lg')}
            >
              {primary.label}
            </NavLink>
          </div>
        ) : (
          <p className="text-body-sm text-muted">
            {t('Walk in during opening hours:', 'খোলার সময়ে সরাসরি আসুন:')} {hours}.
          </p>
        )
      }
    >
      <header>
        <h1 className="text-title-lg">{bn && venue.nameBn ? venue.nameBn : venue.name}</h1>
        {venue.nameBn ? (
          <p lang={bn ? 'en' : 'bn'} className="text-body text-muted">
            {bn ? venue.name : venue.nameBn}
          </p>
        ) : null}
        <p className="mt-1 flex items-center gap-1 text-body-sm text-muted">
          <MapPin aria-hidden className="size-4" /> {venue.beachPointName ?? t('In town', 'শহরে')}
        </p>
      </header>
      <FactChips
        facts={[
          { icon: UtensilsCrossed, label: VENUE_KIND_LABELS[venue.kind] },
          { icon: Clock, label: hours },
          ...(venue.deliveryEnabled
            ? [{ icon: Truck, label: t('Delivers to your sunbed', 'আপনার সানবেডে ডেলিভারি') }]
            : []),
          ...(venue.reservationsEnabled
            ? [{ icon: Users, label: t('Reserve a table', 'টেবিল রিজার্ভ করুন') }]
            : []),
        ]}
      />
      {venue.cuisineTags.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {venue.cuisineTags.map((tag) => (
            <Badge key={tag}>{tag}</Badge>
          ))}
        </div>
      ) : null}
      {venue.description ? <p className="text-body">{venue.description}</p> : null}

      <Section
        id="menu"
        title={t('Menu', 'মেনু')}
        description={t('Prices are set by the venue.', 'দাম ঠিক করে প্রতিষ্ঠানটি নিজেই।')}
      >
        {venue.menu.length === 0 ? (
          <p className="text-body-sm text-muted">
            {t('The menu has not been added yet.', 'মেনু এখনো যোগ করা হয়নি।')}
          </p>
        ) : (
          <div className="space-y-6">
            {venue.menu.map((category) => (
              <div key={category.id}>
                <h3 className="text-title-sm">
                  {category.name}
                  {category.nameBn ? (
                    <span lang="bn" className="ml-2 font-normal text-muted">
                      {category.nameBn}
                    </span>
                  ) : null}
                </h3>
                <ul className="mt-2 divide-y divide-line rounded-md border border-line bg-surface">
                  {category.items.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-4 px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-body">{item.name}</p>
                        {item.description ? (
                          <p className="text-body-sm text-muted">{item.description}</p>
                        ) : null}
                        {!item.isAvailable ? (
                          <Badge className="mt-1">
                            {t('Not available today', 'আজ পাওয়া যাচ্ছে না')}
                          </Badge>
                        ) : null}
                      </div>
                      <span className="tabular flex-none text-body">
                        {formatMoney(item.priceMinor, item.currency, lang)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title={t('Cancellation', 'বাতিল')}>
        <ul className="list-disc space-y-1 pl-5 text-body-sm text-muted">
          {venue.reservationsEnabled ? (
            <li>
              {t(
                `Tables: free cancellation until ${RESERVATION_CANCEL_CUTOFF_MINUTES} minutes before your start time; any deposit is refunded in full.`,
                `টেবিল: শুরুর ${n(RESERVATION_CANCEL_CUTOFF_MINUTES)} মিনিট আগে পর্যন্ত বিনা খরচে বাতিল করা যায়; জামানত পুরোটা ফেরত দেওয়া হয়।`,
              )}
            </li>
          ) : null}
          {venue.deliveryEnabled ? (
            <li>
              {t(
                'Sunbed orders: cancel until the kitchen starts preparing.',
                'সানবেড অর্ডার: রান্না শুরুর আগ পর্যন্ত বাতিল করা যায়।',
              )}
            </li>
          ) : null}
          {!venue.reservationsEnabled && !venue.deliveryEnabled ? (
            <li>{t('No bookings are taken in the app.', 'অ্যাপে কোনো বুকিং নেওয়া হয় না।')}</li>
          ) : null}
        </ul>
      </Section>

      <Section title={t('Location and contact', 'অবস্থান ও যোগাযোগ')}>
        <div className="space-y-3">
          <LocationCard
            lang={lang}
            title={venue.name}
            address={venue.address ?? venue.beachPointName}
          />
          {venue.contactPhone ? (
            <Card className="flex items-center gap-3 p-4">
              <Phone aria-hidden className="size-6 flex-none text-primary" />
              <p className="flex-1 text-title-sm">{t('Call the venue', 'প্রতিষ্ঠানে কল করুন')}</p>
              <a href={`tel:${venue.contactPhone}`} className={buttonClass('secondary', 'sm')}>
                {t('Call', 'কল করুন')}
              </a>
            </Card>
          ) : null}
        </div>
      </Section>

      <ListingReviewsSection listingKey={reviewListingKey(id)} />
    </DetailLayout>
    </>
  );
}
