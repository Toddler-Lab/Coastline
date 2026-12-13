import { NavLink } from '@/components/ui/progress-line';
import { OfflineTickets } from '@/components/trips/offline-tickets';
import type { Metadata } from 'next';
import { CalendarDays, Camera, Car, ShieldCheck, Ticket } from '@/components/ui/icons';
import { Route } from 'lucide-react';
import { getViewer } from '@/lib/session';
import { loadTrips } from '@/lib/trips-server';
import { isUpcoming, type TripItem } from '@/lib/trips';
import { cn } from '@/lib/cn';
import { dhakaDateKey, localizeDigits, relativeDateLabel } from '@/lib/format';
import { getI18n } from '@/lib/i18n-server';
import { translate, type MessageKey } from '@/lib/i18n';
import { EmptyState, ErrorState, Notice } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { SignInPrompt } from '@/components/auth/sign-in-prompt';
import { TripCard } from '@/components/patterns/trip-card';
import { TripRequestCard } from '@/components/trips/trip-request-card';
import { loadTripRequests, openRequestCount } from '@/lib/trip-requests';
import { listMyTourRoutesServer } from '@/lib/tour-planner-server';
import {
  formatPlannerDistance,
  formatPlannerDuration,
} from '@/components/planner/planner-format';
import { TabLinks } from '@/components/ui/tabs';
import { TripsReports } from '@/components/lost-found/trips-reports';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'trips.title') };
}

const TABS = [
  { id: 'upcoming', label: 'trips.upcoming' },
  { id: 'past', label: 'trips.past' },
  { id: 'plans', label: 'trips.plans' },
  { id: 'requests', label: 'trips.requests' },
  { id: 'reports', label: 'trips.reports' },
] as const satisfies ReadonlyArray<{ id: string; label: MessageKey }>;

type TabId = (typeof TABS)[number]['id'];

function groupByDay(trips: TripItem[]): Array<{ dateKey: string; trips: TripItem[] }> {
  const groups = new Map<string, TripItem[]>();
  for (const trip of trips) {
    const list = groups.get(trip.dateKey) ?? [];
    list.push(trip);
    groups.set(trip.dateKey, list);
  }
  return [...groups.entries()].map(([dateKey, list]) => ({ dateKey, trips: list }));
}

export default async function TripsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const tab: TabId = TABS.some((item) => item.id === query.tab) ? (query.tab as TabId) : 'upcoming';
  const viewer = await getViewer();
  const { lang, m } = await getI18n();
  if (!viewer.user) {
    const highlights = [
      {
        icon: Ticket,
        title: lang === 'bn' ? 'অফলাইন কিউআর টিকিট' : 'Offline QR tickets',
        body:
          lang === 'bn'
            ? 'সৈকতে বা পাহাড়ে ইন্টারনেট না থাকলেও আপনার বুকিং পাস সঙ্গে থাকবে।'
            : 'Keep your sunbed, ferry, and entry passes ready even with weak coastal signal.',
      },
      {
        icon: Camera,
        title: lang === 'bn' ? 'ছবি ও রাইড অফার' : 'Sealed photo & ride bids',
        body:
          lang === 'bn'
            ? 'স্থানীয় ফটোগ্রাফার ও গাড়ির অফার এক জায়গায় তুলনা করে বেছে নিন।'
            : 'Compare sealed offers from verified photographers and drivers side by side.',
      },
      {
        icon: ShieldCheck,
        title: lang === 'bn' ? 'রিপোর্ট ও সহায়তা' : 'Support & lost-found',
        body:
          lang === 'bn'
            ? 'হারানো জিনিস বা অভিযোগের আপডেট সরাসরি আপনার ট্রিপ তালিকা থেকে দেখুন।'
            : 'Track lost-and-found reports and desk updates alongside your active bookings.',
      },
    ];

    return (
      <div className="page pb-16">
        <PageHeader title={m('trips.title')} className="lg:pt-6" />
        <div className="mt-4 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl bg-surface p-5 shadow-1 ring-1 ring-line"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <h2 className="mt-4 text-title-sm text-ink">{item.title}</h2>
                  <p className="mt-1.5 text-body-sm text-muted">{item.body}</p>
                </article>
              );
            })}
          </div>
          <div className="lg:col-span-5">
            <SignInPrompt
              title={
                lang === 'bn' ? 'আপনার ট্রিপ দেখতে সাইন ইন করুন' : 'Sign in to view your trips'
              }
              body={
                lang === 'bn'
                  ? 'আপনার বুকিং, কিউআর টিকিট, ছবি বা রাইড রিকোয়েস্ট এবং রিপোর্ট দেখতে সাইন ইন করুন।'
                  : 'View your bookings, offline QR tickets, photo and ride requests, and support reports.'
              }
              nextPath="/trips"
              signInLabel={lang === 'bn' ? 'সাইন ইন' : 'Sign in'}
              signUpLabel={lang === 'bn' ? 'নতুন অ্যাকাউন্ট' : 'Create account'}
            />
          </div>
        </div>
      </div>
    );
  }
  const [{ trips, tickets, failed }, { requests, failed: failedRequests }, plans] =
    await Promise.all([
      loadTrips(viewer.userId, lang),
      loadTripRequests(viewer.userId),
      listMyTourRoutesServer(viewer.userId).catch(() => []),
    ]);
  const today = dhakaDateKey();

  const upcoming = trips
    .filter(isUpcoming)
    // Live items first, then by start.
    .sort((a, b) => Number(b.live) - Number(a.live) || a.startAt.localeCompare(b.startAt));
  const past = trips
    .filter((trip) => !isUpcoming(trip))
    .sort((a, b) => b.startAt.localeCompare(a.startAt));
  const counts: Partial<Record<TabId, number>> = {
    upcoming: upcoming.length,
    past: past.length,
    plans: plans.length,
    requests: openRequestCount(requests),
  };

  // Live items always group under Today.
  const upcomingGroups = groupByDay(
    upcoming.map((trip) => (trip.live ? { ...trip, dateKey: today } : trip)),
  ).sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  return (
    <div className="page max-w-[1200px] pb-24">
      <PageHeader
        title={m('trips.pageTitle')}
        subtitle={m('trips.pageSubtitle')}
        className="lg:pt-6"
      />
      <TabLinks
        label={m('trips.tabs')}
        className="mt-2 border-b border-line pb-3"
        value={tab}
        items={TABS.map((item) => ({
          id: item.id,
          label: m(item.label),
          href: item.id === 'upcoming' ? '/trips' : `/trips?tab=${item.id}`,
          count: counts[item.id],
        }))}
      />

      <OfflineTickets tickets={tickets} failed={failed}>
        {failed ? (
          <Notice tone="warn" className="mt-4" title={m('trips.failed')}>
            {m('trips.failedBody')}
          </Notice>
        ) : null}

        <div className="mt-6">
          {tab === 'upcoming' ? (
            upcomingGroups.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title={m('trips.empty')}
                body={m('trips.emptyBody')}
                action={{ label: m('trips.emptyAction'), href: '/' }}
              />
            ) : (
              <div className="space-y-8">
                {upcomingGroups.map((group) => (
                  <section key={group.dateKey} aria-labelledby={`day-${group.dateKey}`}>
                    <h2 id={`day-${group.dateKey}`} className="mb-3 text-title-sm">
                      {relativeDateLabel(group.dateKey, today, lang)}
                    </h2>
                    <ul className="grid gap-3 md:grid-cols-2">
                      {group.trips.map((trip) => (
                        <li key={trip.ref}>
                          <TripCard trip={trip} lang={lang} />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )
          ) : tab === 'past' ? (
            past.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title={m('trips.pastEmpty')}
                body={m('trips.pastEmptyBody')}
              />
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {past.map((trip) => (
                  <li key={trip.ref}>
                    <TripCard trip={trip} lang={lang} />
                  </li>
                ))}
              </ul>
            )
          ) : tab === 'plans' ? (
            plans.length === 0 ? (
              <EmptyState
                icon={Route}
                title={lang === 'bn' ? 'এখনো কোনো নিশ্চিত পরিকল্পনা নেই' : 'No tour plans yet'}
                body={
                  lang === 'bn'
                    ? 'ট্যুর প্ল্যানারে রুট তৈরি ও নিশ্চিত করলে এখান থেকে সহজে বুকিং ও রাইড শেয়ার করতে পারবেন।'
                    : 'Build and confirm a route in Tour Planner to book stops, share with drivers, and hire rides from here.'
                }
                action={{
                  label: lang === 'bn' ? 'ট্যুর প্ল্যানার খুলুন' : 'Open Tour Planner',
                  href: '/plan',
                }}
              />
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {plans.map((plan) => {
                  const originName =
                    lang === 'bn' && plan.origin.nameBn ? plan.origin.nameBn : plan.origin.name;
                  const destName =
                    lang === 'bn' && plan.destination.nameBn
                      ? plan.destination.nameBn
                      : plan.destination.name;
                  const stopCount = 2 + plan.checkpointCount;
                  const distanceLabel = formatPlannerDistance(plan.distanceMeters, lang);
                  const durationLabel = formatPlannerDuration(plan.durationSeconds, lang);
                  const rideCount = plan.linkedRideRequestCount + plan.linkedRideJobCount;

                  return (
                    <li key={plan.id}>
                      <NavLink
                        href={`/routes/${encodeURIComponent(plan.shareCode)}`}
                        className="block rounded-2xl border border-line bg-surface p-4 shadow-1 transition hover:border-primary"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-title-sm text-ink">{plan.title}</p>
                            <p className="mt-0.5 truncate text-body-sm text-muted">
                              {originName} → {destName}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-surface-alt px-2.5 py-0.5 font-mono text-xs text-muted">
                            {plan.shareCode}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
                          <span>
                            {localizeDigits(stopCount, lang)}{' '}
                            {lang === 'bn' ? 'টি স্টপ' : 'stops'}
                          </span>
                          {plan.bookableStopCount > 0 && (
                            <span className="text-primary-ink">
                              · {localizeDigits(plan.bookableStopCount, lang)}{' '}
                              {lang === 'bn' ? 'টি বুকযোগ্য' : 'bookable'}
                            </span>
                          )}
                          {distanceLabel && <span>· {distanceLabel}</span>}
                          {durationLabel && <span>· {durationLabel}</span>}
                          {rideCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-fg">
                              · <Car className="size-3" aria-hidden="true" />
                              {localizeDigits(rideCount, lang)}{' '}
                              {lang === 'bn' ? 'রাইড' : 'rides'}
                            </span>
                          )}
                          <span>
                            ·{' '}
                            {relativeDateLabel(
                              dhakaDateKey(new Date(plan.createdAt)),
                              today,
                              lang,
                            )}
                          </span>
                        </div>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            )
          ) : tab === 'requests' ? (
            <div className="space-y-4">
              {failedRequests.map((kind) => (
                <ErrorState
                  key={kind}
                  title={m(
                    kind === 'PHOTO' ? 'trips.request.failedPhoto' : 'trips.request.failedRide',
                  )}
                  message={m('trips.failedBody')}
                  retryHref="/trips?tab=requests"
                  retryLabel={lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Try again'}
                />
              ))}
              {requests.length === 0 ? (
                failedRequests.length === 0 ? (
                  <EmptyState
                    icon={Camera}
                    title={m('trips.requestsEmpty')}
                    body={m('trips.requestsEmptyBody')}
                  />
                ) : null
              ) : (
                <ul className="space-y-3">
                  {requests.map((request) => (
                    <li key={`${request.kind}-${request.ref}`}>
                      <TripRequestCard request={request} lang={lang} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <TripsReports userId={viewer.userId} />
          )}
        </div>
      </OfflineTickets>
    </div>
  );
}
