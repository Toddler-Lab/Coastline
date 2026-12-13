import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  ExternalLink,
  Flame,
  Info,
  Lightbulb,
  MapPin,
  MapPinned,
  Navigation,
  PackageSearch,
  Phone,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Ticket,
  Umbrella,
  UtensilsCrossed,
} from '@/components/ui/icons';
import {
  CANCEL_CUTOFF_MINUTES,
  MAX_ADVANCE_DAYS,
  MAX_HOURS_PER_ITEM,
} from '@coastline/api-contracts';
import { getViewer } from '@/lib/session';
import {
  apiErrorMessage,
  loadDestination,
  loadInventory,
  loadNearby,
  loadSpot,
} from '@/lib/places-server';
import { NearbyExplorer } from '@/components/patterns/nearby-explorer';
import { servicesPresent, spotInventory, spotKindLabel } from '@/lib/places';
import { serviceHref } from '@/lib/services';
import { formatMoney, hoursRange, localizeDigits } from '@/lib/format';
import { getI18n } from '@/lib/i18n-server';
import { localizedName, translate } from '@/lib/i18n';
import { placeHero } from '@/lib/place-media';
import { SpotHero, type SpotHeroSpot } from '@/components/landing/spot-hero';
import { buttonClass } from '@/components/ui/button';
import { Card, Section } from '@/components/ui/display';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';
import { AlertList } from '@/components/patterns/alerts';
import { HotelCard, VenueCard } from '@/components/patterns/listing-cards';
import { ActivityCard } from '@/components/activities/activity-card';
import { listingSummaryToActivityItem } from '@/lib/activities-data';
import { NATIONAL_EMERGENCY } from '@/components/patterns/help-sections';
import {
  BackLink,
  CardRow,
  CardRowItem,
  ServiceTile,
  ServiceTileGrid,
} from '@/components/patterns/spot-hub-sections';
import { HelpHub } from '@/components/help/help-hub';
import { Container } from '@/components/ui/container';
import { PlaceBar } from '@/components/shell/place-bar';
import { ServiceNavBar } from '@/components/shell/service-nav-bar';

type Params = { destination: string; spot: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { destination, spot } = await params;
  const viewer = await getViewer();
  const found = await loadSpot(destination, spot, viewer.userId).catch(() => null);
  const { lang } = await getI18n();
  return {
    title: found
      ? `${localizedName(found, lang)} — ${found.destination.name} | Coastline`
      : `${translate(lang, 'common.spot')} | Coastline`,
    description: found?.description ?? undefined,
  };
}

export default async function SpotPageContent({
  params,
  section,
}: {
  params: Promise<Params>;
  section?: 'book' | 'nearby' | 'know' | 'help';
}) {
  const { destination: destinationSlug, spot: spotSlug } = await params;
  const viewer = await getViewer();
  const { lang, m } = await getI18n();
  let spot;
  try {
    spot = await loadSpot(destinationSlug, spotSlug, viewer.userId);
  } catch (error) {
    return (
      <div className="page py-10">
        <ErrorState
          title={m('spot.loadError')}
          retryLabel={m('common.retry')}
          message={apiErrorMessage(error)}
          retryHref={`/d/${destinationSlug}/s/${spotSlug}`}
        />
      </div>
    );
  }
  if (!spot) notFound();

  const destination = spot.destination;
  const inventory = await loadInventory(viewer.userId, destination.slug);
  const here = spotInventory(inventory, spot.slug);
  const point = here.spots[0] ?? null;
  const destinationDetail = await loadDestination(destination.slug, viewer.userId).catch(
    () => null,
  );
  const spotActivities = (here.offerings ?? []).map(listingSummaryToActivityItem);
  const baseServices = servicesPresent(spot.services);
  const services =
    spotActivities.length > 0 ? [...baseServices, 'things-to-do' as const] : baseServices;
  const nearby =
    section === 'nearby'
      ? (await loadNearby(spot.latitude, spot.longitude, viewer.userId)).items
      : null;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${spot.latitude},${spot.longitude}`;
  const firstNumber = spot.emergencyContacts[0] ?? NATIONAL_EMERGENCY;
  const hours = spot.openHours ? hoursRange(spot.openHours.open, spot.openHours.close, lang) : null;
  const spotName = localizedName(spot, lang);
  const destinationName = destinationDetail
    ? localizedName(destinationDetail, lang)
    : destination.name;
  const kindLabel = spotKindLabel(spot.kind, lang);
  const phone = (value: string) => localizeDigits(value, lang);

  const heroSpots: SpotHeroSpot[] = (destinationDetail?.spots ?? [spot]).map((s) => ({
    slug: s.slug,
    name: s.name,
    nameBn: s.nameBn,
    kind: s.kind,
    img: placeHero(s),
  }));
  const currentHeroIdx = Math.max(
    0,
    heroSpots.findIndex((s) => s.slug === spot.slug),
  );
  const nextSpotHero =
    heroSpots.length > 1 ? heroSpots[(currentHeroIdx + 1) % heroSpots.length] : null;

  return (
    <div data-accent={destination.accent} className="relative w-full text-fg">
      <div className="relative z-10 pb-24">
        {/* Full-bleed scenic spot stage */}
        <SpotHero
          destinationSlug={destination.slug}
          destinationName={destination.name}
          destinationNameBn={destinationDetail?.nameBn}
          spots={heroSpots}
          currentSlug={spot.slug}
          nameBn={spot.nameBn}
          kindLabel={kindLabel}
          description={spot.description}
          status={{
            alert: spot.alerts[0] ?? null,
            entry: spot.entryInfo ?? m('spot.freeEntry'),
            hours,
          }}
          compact={Boolean(section)}
        />

        <div className="mt-6 space-y-6 px-4 sm:px-6 lg:px-8">
          <PlaceBar
            destination={
              destinationDetail ?? { slug: destination.slug, name: destination.name, spots: [spot] }
            }
          />
          {section === 'book' && (
            <ServiceNavBar
              destinationSlug={destination.slug}
              spotSlug={spot.slug}
              activeService="all"
            />
          )}
          <div className="bg-surface shadow-1 ring-1 ring-line mx-auto max-w-[1440px] overflow-hidden rounded-lg">
            {/* Quick actions: sunbeds or hours, entry, directions, emergency (design.md §7.3). */}
            <div className="grid grid-cols-2 divide-x divide-y divide-line md:grid-cols-4 md:divide-y-0">
              {point && point.totalBeds > 0 ? (
                <NavLink
                  href={serviceHref('sunbeds', destination.slug, spot.slug)}
                  className="group flex items-center gap-2.5 p-3 sm:gap-3 sm:p-4 transition-colors hover:bg-primary-soft/30"
                >
                  <div className="grid size-9 sm:size-10 flex-none place-items-center rounded-xl bg-primary/12 text-primary transition-transform group-hover:scale-110">
                    <Umbrella className="size-4 sm:size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted">
                      {m('service.sunbeds')}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold leading-snug text-fg">
                      {m('spot.sunbedsFree', { count: point.freeBeds })} ·{' '}
                      {formatMoney(point.defaultHourlyPriceMinor, point.currency, lang)}
                      {m('common.perHour')}
                    </p>
                  </div>
                </NavLink>
              ) : (
                <div className="flex items-center gap-2.5 p-3 sm:gap-3 sm:p-4 text-muted">
                  <div className="grid size-9 sm:size-10 flex-none place-items-center rounded-xl bg-surface-alt/70">
                    <Clock className="size-4 sm:size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium">{m('spot.openingHours')}</p>
                    <p className="text-xs sm:text-sm font-semibold leading-snug">
                      {hours ?? m('common.openDaily')}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5 p-3 sm:gap-3 sm:p-4">
                <div className="grid size-9 sm:size-10 flex-none place-items-center rounded-xl bg-surface-alt/70 text-fg">
                  <Ticket className="size-4 sm:size-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted">
                    {m('spot.entryFee')}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold leading-snug text-fg">
                    {spot.entryInfo ?? m('spot.freeEntry')}
                  </p>
                </div>
              </div>

              <a
                href={directions}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-2.5 p-3 sm:gap-3 sm:p-4 transition-colors hover:bg-surface-alt/40"
              >
                <div className="grid size-9 sm:size-10 flex-none place-items-center rounded-xl bg-surface-alt/70 text-fg transition-transform group-hover:scale-110">
                  <Navigation className="size-4 sm:size-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted">
                    {m('common.directions')}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold leading-snug text-fg group-hover:text-primary flex items-center gap-1">
                    {m('common.openInMaps')} <ExternalLink className="size-3 flex-none" />
                  </p>
                </div>
              </a>

              <a
                href={`tel:${firstNumber.phone}`}
                className="group flex items-center gap-2.5 p-3 sm:gap-3 sm:p-4 transition-colors hover:bg-danger/10"
              >
                <div className="grid size-9 sm:size-10 flex-none place-items-center rounded-xl bg-danger/15 text-danger transition-transform group-hover:scale-110">
                  <Phone className="size-4 sm:size-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-danger">
                    {m('spot.emergencyHotline')}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold leading-snug text-danger">
                    {phone(firstNumber.phone)}
                  </p>
                </div>
              </a>
            </div>
          </div>

          <Container className="px-0 sm:px-0 lg:px-0">
            <AlertList alerts={spot.alerts} lang={lang} />

            <div className="mt-6 lg:grid lg:grid-cols-12 lg:gap-8">
              <div className="space-y-6 lg:col-span-8">
                {/* Overview and Book tab: the bookable services here, then popular listings. */}
                {(!section || section === 'book') && (
                  <>
                    {/* Section: Book & Services */}
                    <div className="bg-surface shadow-1 ring-1 ring-line rounded-lg p-6 md:p-8">
                      <Section id="book" title={m('spot.exploreBook')}>
                        {services.length > 0 ? (
                          <div className="space-y-8">
                            <ServiceTileGrid>
                              {services.map((service) => (
                                <ServiceTile
                                  key={service}
                                  service={service}
                                  href={serviceHref(service, destination.slug, spot.slug)}
                                  count={
                                    service === 'sunbeds'
                                      ? (point?.freeBeds ?? 0)
                                      : service === 'things-to-do'
                                        ? spotActivities.length
                                        : spot.services[service]
                                  }
                                  countLabel={service === 'sunbeds' ? m('spot.freeNow') : undefined}
                                  lang={lang}
                                />
                              ))}
                            </ServiceTileGrid>

                            {spotActivities.length > 0 ? (
                              <div>
                                <div className="mb-3 flex items-center justify-between">
                                  <h3 className="text-lg font-bold">
                                    {m('spot.activitiesAt', { name: spotName })}
                                  </h3>
                                  <NavLink
                                    href={serviceHref('things-to-do', destination.slug, spot.slug)}
                                    className="text-xs font-semibold text-primary hover:underline"
                                  >
                                    {m('spot.seeAllActivities', { count: spotActivities.length })}
                                  </NavLink>
                                </div>
                                <CardRow label={m('spot.activitiesAt', { name: spotName })}>
                                  {spotActivities.map((activity, idx) => (
                                    <CardRowItem key={activity.slug}>
                                      <ActivityCard activity={activity} index={idx} />
                                    </CardRowItem>
                                  ))}
                                </CardRow>
                              </div>
                            ) : null}

                            {here.venues.length > 0 ? (
                              <div>
                                <div className="mb-3 flex items-center justify-between">
                                  <h3 className="text-lg font-bold">
                                    {m('spot.diningAt', { name: spotName })}
                                  </h3>
                                  <NavLink
                                    href={serviceHref('food', destination.slug, spot.slug)}
                                    className="text-xs font-semibold text-primary hover:underline"
                                  >
                                    {m('spot.seeAllFood', { count: here.venues.length })}
                                  </NavLink>
                                </div>
                                <CardRow label={m('spot.diningAt', { name: spotName })}>
                                  {here.venues.map((venue) => (
                                    <CardRowItem key={venue.id}>
                                      <VenueCard venue={venue} lang={lang} />
                                    </CardRowItem>
                                  ))}
                                </CardRow>
                              </div>
                            ) : null}

                            {here.hotels.length > 0 ? (
                              <div>
                                <div className="mb-3 flex items-center justify-between">
                                  <h3 className="text-lg font-bold">
                                    {m('spot.staysNear', { name: spotName })}
                                  </h3>
                                  <NavLink
                                    href={serviceHref('stay', destination.slug, spot.slug)}
                                    className="text-xs font-semibold text-primary hover:underline"
                                  >
                                    {m('spot.seeAllStays', { count: here.hotels.length })}
                                  </NavLink>
                                </div>
                                <CardRow label={m('spot.staysNear', { name: spotName })}>
                                  {here.hotels.map((hotel) => (
                                    <CardRowItem key={hotel.id}>
                                      <HotelCard hotel={hotel} spotName={spotName} lang={lang} />
                                    </CardRowItem>
                                  ))}
                                </CardRow>
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <EmptyState
                            title={m('spot.nothingToBook')}
                            body={m('spot.seeAcross', { name: destinationName })}
                            action={{
                              label: m('spot.exploreDestination', { name: destinationName }),
                              href: `/d/${destination.slug}`,
                            }}
                          />
                        )}
                      </Section>
                    </div>
                  </>
                )}
                {!section ? (
                  <nav aria-label={m('spot.moreHere')} className="grid gap-3 sm:grid-cols-3">
                    {(
                      [
                        ['nearby', MapPinned, m('spot.moreNearby'), m('spot.moreNearbyHint')],
                        ['know', ScrollText, m('know.title'), m('spot.moreKnowHint')],
                        ['help', ShieldAlert, m('spot.moreHelp'), m('spot.moreHelpHint')],
                      ] as const
                    ).map(([key, Icon, title, hint]) => (
                      <NavLink
                        key={key}
                        href={`/d/${destination.slug}/s/${spot.slug}/${key}`}
                        className="flex min-h-16 items-start gap-3 rounded-lg bg-surface p-4 shadow-1 ring-1 ring-line transition-transform duration-[var(--t-fast)] hover:-translate-y-0.5 active:scale-[0.97]"
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-primary-soft text-primary">
                          <Icon aria-hidden className="size-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-label text-ink">{title}</span>
                          <span className="block text-caption text-muted">{hint}</span>
                        </span>
                      </NavLink>
                    ))}
                  </nav>
                ) : null}

                {section === 'nearby' && nearby ? (
                  <div className="bg-surface shadow-1 ring-1 ring-line rounded-lg p-6 md:p-8">
                    <NearbyExplorer
                      initialItems={nearby}
                      defaultLat={spot.latitude}
                      defaultLng={spot.longitude}
                      placeLabel={spotName}
                    />
                  </div>
                ) : null}

                {section === 'know' && (
                  <>
                    {/* Section: Know Before You Go */}
                    <div className="bg-surface shadow-1 ring-1 ring-line rounded-lg p-6 md:p-8">
                      <Section id="know" title={m('know.title')}>
                        <div className="space-y-4">
                          {/* Local tips (scenic guide copy, English only for now) */}
                          {spot.content.tips.length > 0 ? (
                            <KnowCard icon={Sparkles} title={m('know.localTips')}>
                              <ul
                                lang="en"
                                className="grid gap-2.5 sm:grid-cols-2 text-sm text-muted"
                              >
                                {spot.content.tips.map((tip) => (
                                  <li
                                    key={tip}
                                    className="flex items-start gap-2 rounded-sm bg-surface-alt p-3"
                                  >
                                    <span className="size-1.5 rounded-full bg-accent mt-2 flex-none" />
                                    <span className="min-w-0 break-words">{tip}</span>
                                  </li>
                                ))}
                              </ul>
                            </KnowCard>
                          ) : null}

                          {/* Operator-written rules and tips, shown as entered */}
                          {spot.content.rules.length > 0 ? (
                            <KnowCard icon={ScrollText} title={m('know.rules')}>
                              <BulletList items={spot.content.rules} />
                            </KnowCard>
                          ) : null}
                          {spot.content.tips.length > 0 ? (
                            <KnowCard icon={Lightbulb} title={m('know.operatorTips')}>
                              <BulletList items={spot.content.tips} />
                            </KnowCard>
                          ) : null}

                          {/* General visitor guidance from the catalogue, in both languages */}
                          <KnowCard icon={ShieldAlert} title={m('know.safety')}>
                            <BulletList
                              items={[m('know.safety.1'), m('know.safety.2'), m('know.safety.3')]}
                            />
                          </KnowCard>
                          <KnowCard icon={MapPinned} title={m('know.transport')}>
                            <BulletList items={[m('know.transport.1'), m('know.transport.2')]} />
                          </KnowCard>
                          <KnowCard icon={Info} title={m('know.conditions')}>
                            <BulletList items={[m('know.conditions.1'), m('know.conditions.2')]} />
                          </KnowCard>

                          {point ? (
                            <KnowCard icon={Umbrella} title={m('know.sunbedPolicy')}>
                              <BulletList
                                items={[
                                  m('know.sunbedPolicy.advance', {
                                    days: MAX_ADVANCE_DAYS,
                                    hours: MAX_HOURS_PER_ITEM,
                                  }),
                                  m('know.sunbedPolicy.cancel', { minutes: CANCEL_CUTOFF_MINUTES }),
                                  m('know.sunbedPolicy.ticket'),
                                ]}
                              />
                            </KnowCard>
                          ) : null}
                          <p className="text-caption text-muted">{m('know.source')}</p>
                        </div>
                      </Section>
                    </div>
                  </>
                )}
                {section === 'help' && (
                  <>
                    {/* Section: Help & Safety */}
                    <div className="bg-surface shadow-1 ring-1 ring-line rounded-lg p-6 md:p-8">
                      <Section id="help" title={m('help.helpSafety')}>
                        <HelpHub
                          lang={lang}
                          place={{ destination: destination.slug, spot: spot.slug, name: spotName }}
                          contacts={spot.emergencyContacts}
                        />
                      </Section>
                    </div>
                  </>
                )}
              </div>

              {/* Sidebar */}
              <div className="mt-6 lg:col-span-4 lg:mt-0">
                <div className="sticky top-24 space-y-4">
                  <div className="bg-surface shadow-1 ring-1 ring-line rounded-lg p-6">
                    <h2 className="text-base font-bold">{m('spot.highlights')}</h2>
                    <dl className="mt-4 space-y-3 text-sm">
                      <div className="flex items-center justify-between pb-2 border-b border-line">
                        <dt className="text-muted">{m('common.destination')}</dt>
                        <dd className="min-w-0 text-end font-semibold text-fg">
                          {destinationName}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between pb-2 border-b border-line">
                        <dt className="text-muted">{m('spot.kind')}</dt>
                        <dd className="font-semibold text-fg">{kindLabel}</dd>
                      </div>
                      {hours ? (
                        <div className="flex items-center justify-between pb-2 border-b border-line">
                          <dt className="text-muted">{m('spot.hours')}</dt>
                          <dd className="min-w-0 text-end font-semibold text-fg">{hours}</dd>
                        </div>
                      ) : null}
                      {point && point.totalBeds > 0 ? (
                        <div className="flex items-center justify-between pb-2 border-b border-line">
                          <dt className="text-muted">{m('spot.beachSunbeds')}</dt>
                          <dd className="font-semibold text-primary">
                            {m('spot.bedsFreeOf', { free: point.freeBeds, total: point.totalBeds })}
                          </dd>
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between">
                        <dt className="text-muted">{m('help.emergency')}</dt>
                        <dd>
                          <a
                            href={`tel:${firstNumber.phone}`}
                            className="font-bold text-danger hover:underline"
                          >
                            {phone(firstNumber.phone)}
                          </a>
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-6 flex flex-col gap-2">
                      {point && point.totalBeds > 0 ? (
                        <NavLink pendingStyle="button"
                          href={serviceHref('sunbeds', destination.slug, spot.slug)}
                          className={buttonClass(
                            'primary',
                            'md',
                            'w-full justify-center shadow-md',
                          )}
                        >
                          <Umbrella className="size-4 mr-2" /> {m('spot.bookSunbeds')}
                        </NavLink>
                      ) : null}
                      <a
                        href={directions}
                        target="_blank"
                        rel="noreferrer"
                        className={buttonClass('secondary', 'md', 'w-full justify-center')}
                      >
                        <Navigation className="size-4 mr-2" /> {m('spot.openDirections')}
                      </a>
                      <NavLink pendingStyle="button"
                        href="/help/lost-found"
                        className={buttonClass(
                          'text',
                          'sm',
                          'w-full justify-center text-muted hover:text-fg',
                        )}
                      >
                        <PackageSearch className="size-4 mr-1.5" /> {m('spot.reportLost')}
                      </NavLink>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {nextSpotHero ? (
              <NavLink
                href={`/d/${destination.slug}/s/${nextSpotHero.slug}`}
                className="bg-surface shadow-1 ring-1 ring-line group relative mt-8 block overflow-hidden rounded-3xl"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={nextSpotHero.img}
                  alt=""
                  loading="lazy"
                  className="h-56 w-full object-cover transition-transform duration-700 group-hover:scale-105 md:h-72"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-photo-shade/90 via-photo-shade/65 to-photo-shade/20" />
                <div className="absolute inset-y-0 left-0 flex flex-col justify-center p-6 text-on-media md:p-10">
                  <span className="text-caption font-bold uppercase tracking-widest">
                    {m('spot.nextSpot')}
                  </span>
                  <span className="mt-2 text-2xl font-extrabold md:text-4xl">
                    {lang === 'bn' && nextSpotHero.nameBn ? nextSpotHero.nameBn : nextSpotHero.name}
                  </span>
                  <span className="mt-2 flex items-center gap-1 text-sm font-semibold">
                    {destinationName}{' '}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </NavLink>
            ) : null}
          </Container>
        </div>
      </div>
    </div>
  );
}

function KnowCard({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-surface-alt rounded-2xl p-5">
      <div className="mb-3 flex items-center gap-2">
        <Icon className="size-5 flex-none text-primary" />
        <h3 className="text-base font-semibold">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
      {items.map((item) => (
        <li key={item} className="break-words">
          {item}
        </li>
      ))}
    </ul>
  );
}
