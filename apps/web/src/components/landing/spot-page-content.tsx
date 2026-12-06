import type { Metadata } from 'next';
import Link from 'next/link';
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
import { apiErrorMessage, loadInventory, loadSpot } from '@/lib/places-server';
import { servicesPresent, spotInventory, spotKindLabel } from '@/lib/places';
import { formatMoney, hoursRange, localizeDigits } from '@/lib/format';
import { getI18n } from '@/lib/i18n-server';
import { localizedName, translate } from '@/lib/i18n';
import { findDroneDestination, findDroneSpot } from '@/lib/scenic-places-data';
import { SpotHero, type SpotHeroSpot } from '@/components/landing/spot-hero';
import { FixedVideoBackdrop } from '@/components/landing/fixed-video-backdrop';
import { buttonClass } from '@/components/ui/button';
import { Card, Section } from '@/components/ui/display';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';
import { AlertList } from '@/components/patterns/alerts';
import { HotelCard, VenueCard } from '@/components/patterns/listing-cards';
import { ActivityCard } from '@/components/activities/activity-card';
import { getActivitiesForSpot } from '@/lib/activities-data';
import {
  EmergencyContacts,
  HelpShortcuts,
  NATIONAL_EMERGENCY,
  NoDispatchNote,
} from '@/components/patterns/help-sections';
import {
  BackLink,
  CardRow,
  CardRowItem,
  ServiceTile,
  ServiceTileGrid,
} from '@/components/patterns/spot-hub-sections';
import { SaveButton } from '@/components/patterns/save-button';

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
  section?: 'book' | 'know' | 'help';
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
  const spotActivities = getActivitiesForSpot(destination.slug, spot.slug);
  const baseServices = servicesPresent(spot.services);
  const services =
    spotActivities.length > 0 ? [...baseServices, 'activities' as const] : baseServices;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${spot.latitude},${spot.longitude}`;
  const firstNumber = spot.emergencyContacts[0] ?? NATIONAL_EMERGENCY;
  const hours = spot.openHours ? hoursRange(spot.openHours.open, spot.openHours.close, lang) : null;
  const spotName =
    lang === 'bn'
      ? spot.nameBn?.trim() || findDroneSpot(destination.slug, spot.slug)?.bn || spot.name
      : spot.name;
  const destinationName =
    lang === 'bn' && droneDestinationBn(destination.slug)
      ? (droneDestinationBn(destination.slug) as string)
      : destination.name;
  const kindLabel = spotKindLabel(spot.kind, lang);
  const phone = (value: string) => localizeDigits(value, lang);

  // Drone media metadata lookup — every spot becomes a nested hero background.
  const droneSpot = findDroneSpot(destination.slug, spot.slug);
  const droneDest = findDroneDestination(destination.slug);
  const heroSpots: SpotHeroSpot[] = (droneDest?.spots ?? []).map((s) => ({
    slug: s === droneSpot ? spot.slug : s.id,
    name: s.name,
    nameBn: s.bn,
    kind: s.kind,
    img: s.img,
  }));
  if (heroSpots.length === 0) {
    heroSpots.push({
      slug: spot.slug,
      name: spot.name,
      nameBn: spot.nameBn,
      kind: spot.kind,
      img: droneSpot?.img ?? 'coxs_laboni',
    });
  }
  const currentHeroIdx = heroSpots.findIndex((s) => s.slug === spot.slug);
  const nextSpotHero =
    heroSpots.length > 1 ? heroSpots[(currentHeroIdx + 1) % heroSpots.length] : null;

  const spotPoster = `/media/places/${droneSpot?.img ?? heroSpots[0].img}.webp`;

  return (
    <div data-accent={destination.accent} className="drone-landing-scope relative w-full text-fg">
      <FixedVideoBackdrop video={droneDest?.video} poster={spotPoster} scrimVariant="destination" />

      <div className="relative z-10 pb-24">
        {/* Full-bleed scenic spot stage */}
        <SpotHero
          destinationSlug={destination.slug}
          destinationName={destination.name}
          destinationNameBn={droneDest?.bn}
          spots={heroSpots}
          currentSlug={spot.slug}
          nameBn={spot.nameBn ?? droneSpot?.bn}
          kindLabel={kindLabel}
          description={spot.description}
          coords={`${spot.latitude.toFixed(2)}°N, ${spot.longitude.toFixed(2)}°E`}
          alt={droneDest?.alt ?? '120'}
          bestTime={droneDest?.best}
          headerAction={
            <SaveButton
              type="SPOT"
              itemKey={`${destination.slug}/${spot.slug}`}
              label={spot.name}
              className="border border-white/22 bg-[#071316]/72 text-white backdrop-blur-md hover:bg-[#071316]/90 shadow-sm"
            />
          }
        />

        <div className="dl-glass-feed mt-6 space-y-6">
          <div className="dl-glass-panel mx-auto max-w-[1280px] overflow-hidden rounded-3xl">
            {/* Interactive Quick-Action HUD Bar */}
            <div className="grid grid-cols-2 divide-x divide-y divide-[var(--glass-edge)] md:grid-cols-4 md:divide-y-0">
              {point && point.totalBeds > 0 ? (
                <Link
                  href={`/d/${destination.slug}/s/${spot.slug}/sunbeds`}
                  className="group flex items-center gap-2.5 p-3 sm:gap-3 sm:p-4 transition-colors hover:bg-primary-soft/30"
                >
                  <div className="grid size-9 sm:size-10 flex-none place-items-center rounded-xl bg-primary/12 text-primary transition-transform group-hover:scale-110">
                    <Umbrella className="size-4 sm:size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-medium text-muted">
                      {m('service.sunbeds')}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold leading-snug text-fg">
                      {m('spot.sunbedsFree', { count: point.freeBeds })} ·{' '}
                      {formatMoney(point.defaultHourlyPriceMinor, point.currency, lang)}
                      {m('common.perHour')}
                    </p>
                  </div>
                </Link>
              ) : (
                <div className="flex items-center gap-2.5 p-3 sm:gap-3 sm:p-4 text-muted">
                  <div className="grid size-9 sm:size-10 flex-none place-items-center rounded-xl bg-surface-alt/70">
                    <Clock className="size-4 sm:size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-medium">{m('spot.openingHours')}</p>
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
                  <p className="text-[11px] sm:text-xs font-medium text-muted">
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
                  <p className="text-[11px] sm:text-xs font-medium text-muted">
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
                  <p className="text-[11px] sm:text-xs font-medium text-danger">
                    {m('spot.emergencyHotline')}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold leading-snug text-danger">
                    {phone(firstNumber.phone)}
                  </p>
                </div>
              </a>
            </div>
          </div>

          <div className="mx-auto max-w-[1280px]">
            <AlertList alerts={spot.alerts} lang={lang} />

            <div className="mt-6 lg:grid lg:grid-cols-12 lg:gap-8">
              <div className="space-y-6 lg:col-span-8">
                {section === 'book' && (
                  <>
                    {/* Section: Book & Services */}
                    <div className="dl-glass-panel rounded-3xl p-6 md:p-8">
                      <Section id="book" title={m('spot.exploreBook')}>
                        {services.length > 0 ? (
                          <div className="space-y-8">
                            <ServiceTileGrid>
                              {services.map((service) => (
                                <ServiceTile
                                  key={service}
                                  service={service}
                                  href={`/d/${destination.slug}/s/${spot.slug}/${service}`}
                                  count={
                                    service === 'sunbeds'
                                      ? (point?.freeBeds ?? 0)
                                      : service === 'activities'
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
                                  <Link
                                    href={`/d/${destination.slug}/s/${spot.slug}/activities`}
                                    className="text-xs font-semibold text-primary hover:underline"
                                  >
                                    {m('spot.seeAllActivities', { count: spotActivities.length })}
                                  </Link>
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
                                  <Link
                                    href={`/d/${destination.slug}/s/${spot.slug}/food`}
                                    className="text-xs font-semibold text-primary hover:underline"
                                  >
                                    {m('spot.seeAllFood', { count: here.venues.length })}
                                  </Link>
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
                                  <Link
                                    href={`/d/${destination.slug}/s/${spot.slug}/stay`}
                                    className="text-xs font-semibold text-primary hover:underline"
                                  >
                                    {m('spot.seeAllStays', { count: here.hotels.length })}
                                  </Link>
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
                {section === 'know' && (
                  <>
                    {/* Section: Know Before You Go */}
                    <div className="dl-glass-panel rounded-3xl p-6 md:p-8">
                      <Section id="know" title={m('know.title')}>
                        <div className="space-y-4">
                          {/* Local tips (scenic guide copy, English only for now) */}
                          {droneSpot && droneSpot.know.length > 0 ? (
                            <KnowCard icon={Sparkles} title={m('know.localTips')}>
                              <ul
                                lang="en"
                                className="grid gap-2.5 sm:grid-cols-2 text-sm text-muted"
                              >
                                {droneSpot.know.map((tip) => (
                                  <li
                                    key={tip}
                                    className="flex items-start gap-2 rounded-xl bg-white/[0.04] border border-white/[0.08] p-3"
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
                    <div className="dl-glass-panel rounded-3xl p-6 md:p-8">
                      <Section id="help" title={m('help.helpSafety')}>
                        <div className="space-y-4">
                          <EmergencyContacts contacts={spot.emergencyContacts} lang={lang} />
                          <HelpShortcuts lang={lang} />
                          <NoDispatchNote lang={lang} />
                        </div>
                      </Section>
                    </div>
                  </>
                )}
              </div>

              {/* Sidebar */}
              <div className="mt-6 lg:col-span-4 lg:mt-0">
                <div className="sticky top-24 space-y-4">
                  <div className="dl-glass-panel rounded-3xl p-6">
                    <h2 className="text-base font-bold">{m('spot.highlights')}</h2>
                    <dl className="mt-4 space-y-3 text-sm">
                      <div className="flex items-center justify-between pb-2 border-b border-[var(--glass-edge)]">
                        <dt className="text-muted">{m('common.destination')}</dt>
                        <dd className="min-w-0 text-end font-semibold text-fg">
                          {destinationName}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between pb-2 border-b border-[var(--glass-edge)]">
                        <dt className="text-muted">{m('spot.kind')}</dt>
                        <dd className="font-semibold text-fg">{kindLabel}</dd>
                      </div>
                      {hours ? (
                        <div className="flex items-center justify-between pb-2 border-b border-[var(--glass-edge)]">
                          <dt className="text-muted">{m('spot.hours')}</dt>
                          <dd className="min-w-0 text-end font-semibold text-fg">{hours}</dd>
                        </div>
                      ) : null}
                      {point && point.totalBeds > 0 ? (
                        <div className="flex items-center justify-between pb-2 border-b border-[var(--glass-edge)]">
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
                        <Link
                          href={`/d/${destination.slug}/s/${spot.slug}/sunbeds`}
                          className={buttonClass(
                            'primary',
                            'md',
                            'w-full justify-center shadow-md',
                          )}
                        >
                          <Umbrella className="size-4 mr-2" /> {m('spot.bookSunbeds')}
                        </Link>
                      ) : null}
                      <a
                        href={directions}
                        target="_blank"
                        rel="noreferrer"
                        className={buttonClass('secondary', 'md', 'w-full justify-center')}
                      >
                        <Navigation className="size-4 mr-2" /> {m('spot.openDirections')}
                      </a>
                      <Link
                        href="/help/lost-found"
                        className={buttonClass(
                          'text',
                          'sm',
                          'w-full justify-center text-muted hover:text-fg',
                        )}
                      >
                        <PackageSearch className="size-4 mr-1.5" /> {m('spot.reportLost')}
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {nextSpotHero ? (
              <Link
                href={`/d/${destination.slug}/s/${nextSpotHero.slug}`}
                data-fly
                data-flyimg={`/media/places/${nextSpotHero.img}.webp`}
                className="glass-card group relative mt-8 block overflow-hidden rounded-3xl"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/media/places/${nextSpotHero.img}.webp`}
                  alt=""
                  loading="lazy"
                  className="h-56 w-full object-cover transition-transform duration-700 group-hover:scale-105 md:h-72"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#071316]/94 via-[#071316]/72 to-[#071316]/25" />
                <div className="absolute inset-y-0 left-0 flex flex-col justify-center p-6 text-white md:p-10">
                  <span className="text-xs font-bold uppercase tracking-widest text-sun">
                    {m('spot.nextSpot')}
                  </span>
                  <span className="mt-2 text-2xl font-extrabold md:text-4xl">
                    {lang === 'bn' && nextSpotHero.nameBn ? nextSpotHero.nameBn : nextSpotHero.name}
                  </span>
                  <span className="mt-2 flex items-center gap-1 text-sm font-semibold text-white/90">
                    {destinationName}{' '}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function droneDestinationBn(slug: string): string | null {
  return findDroneDestination(slug)?.bn ?? null;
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
    <div className="glass-tile rounded-2xl p-5">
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
