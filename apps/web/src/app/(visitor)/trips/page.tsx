import { OfflineTickets } from '@/components/trips/offline-tickets';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, Camera } from '@/components/ui/icons';
import { getViewer } from '@/lib/session';
import { loadTrips } from '@/lib/trips-server';
import { isUpcoming, type TripItem } from '@/lib/trips';
import { cn } from '@/lib/cn';
import { dhakaDateKey, localizeDigits, relativeDateLabel } from '@/lib/format';
import { getI18n } from '@/lib/i18n-server';
import { translate, type MessageKey } from '@/lib/i18n';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { SignInPrompt } from '@/components/auth/sign-in-prompt';
import { TripCard } from '@/components/patterns/trip-card';
import { TripsReports } from '@/components/lost-found/trips-reports';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'trips.title') };
}

const TABS = [
  { id: 'upcoming', label: 'trips.upcoming' },
  { id: 'past', label: 'trips.past' },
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
    return (
      <div className="page max-w-4xl pb-16">
        <PageHeader title={m('trips.title')} className="lg:pt-6" />
        <SignInPrompt
          title={lang === 'bn' ? 'আপনার ট্রিপ দেখতে সাইন ইন করুন' : 'Sign in to view your trips'}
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
    );
  }
  const { trips, tickets, failed } = await loadTrips(viewer.userId, lang);
  const today = dhakaDateKey();

  const upcoming = trips
    .filter(isUpcoming)
    // Live items first, then by start.
    .sort((a, b) => Number(b.live) - Number(a.live) || a.startAt.localeCompare(b.startAt));
  const past = trips
    .filter((trip) => !isUpcoming(trip))
    .sort((a, b) => b.startAt.localeCompare(a.startAt));
  const counts: Partial<Record<TabId, number>> = { upcoming: upcoming.length, past: past.length };

  // Live items always group under Today.
  const upcomingGroups = groupByDay(
    upcoming.map((trip) => (trip.live ? { ...trip, dateKey: today } : trip)),
  ).sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  return (
    <div className="page max-w-3xl pb-24">
      <PageHeader
        title={m('trips.pageTitle')}
        subtitle={m('trips.pageSubtitle')}
        className="lg:pt-6"
      />
      <nav aria-label={m('trips.tabs')} className="mt-2 border-b border-line pb-3">
        <ul className="scrollbar-none flex gap-2 overflow-x-auto py-1">
          {TABS.map((item) => (
            <li key={item.id}>
              <Link
                href={item.id === 'upcoming' ? '/trips' : `/trips?tab=${item.id}`}
                aria-current={tab === item.id ? 'page' : undefined}
                className={cn(
                  'inline-flex h-11 items-center gap-2 rounded-full px-4 text-xs font-semibold transition-all',
                  tab === item.id
                    ? 'bg-action-bg text-action-fg shadow-md'
                    : 'glass-tile text-muted hover:bg-[var(--glass-tile-hover)] hover:text-fg',
                )}
              >
                {m(item.label)}
                {counts[item.id] ? (
                  <span
                    className={cn(
                      'tabular rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                      tab === item.id ? 'bg-action-fg text-action-bg' : 'bg-line text-muted',
                    )}
                  >
                    {localizeDigits(counts[item.id] ?? 0, lang)}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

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
                    <ul className="space-y-3">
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
              <ul className="space-y-3">
                {past.map((trip) => (
                  <li key={trip.ref}>
                    <TripCard trip={trip} lang={lang} />
                  </li>
                ))}
              </ul>
            )
          ) : tab === 'requests' ? (
            <EmptyState
              icon={Camera}
              title={m('trips.requestsEmpty')}
              body={m('trips.requestsEmptyBody')}
            />
          ) : (
            <TripsReports userId={viewer.userId} />
          )}
        </div>
      </OfflineTickets>
    </div>
  );
}
