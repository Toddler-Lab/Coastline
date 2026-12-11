import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Umbrella } from '@/components/ui/icons';
import { MAX_ADVANCE_DAYS, type BeachPointSummary } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage, loadDestination, loadInventory } from '@/lib/places-server';
import { addDays, dhakaDateKey, isDateKey } from '@/lib/format';
import { SERVICES, isServiceKey } from '@/lib/services';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';
import { ServiceListView, type ListParams } from '@/components/patterns/service-list';
import { DestinationServiceShell } from '@/components/patterns/destination-service-shell';
import { getLanguage } from '@/lib/i18n-server';
import { DestinationDroneView } from '@/components/landing/destination-scenic-view';
import { PhotographerMarketplace } from '@/components/photographers/marketplace';
import { RidesDirectory } from '@/components/rides/rides-directory';
import { SunbedPicker } from '@/components/flows/sunbed-picker';

type Params = { destination: string; service: string };

/** `?request=<ref>`: a public reference, never free text. */
function requestRefParam(value: unknown): string | undefined {
  return typeof value === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(value) ? value : undefined;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { service } = await params;
  return {
    title: isServiceKey(service)
      ? SERVICES[service].label
      : service === 'spots'
        ? 'Spots'
        : service === 'book'
          ? 'Book'
          : service === 'know'
            ? 'Know before you go'
            : service === 'help'
              ? 'Help'
              : 'Not found',
  };
}

export default async function DestinationServicePage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<ListParams>;
}) {
  const { destination: slug, service } = await params;
  const section =
    service === 'spots' || service === 'book' || service === 'know' || service === 'help'
      ? service
      : null;
  if (!section && !isServiceKey(service)) notFound();
  const viewer = await getViewer();
  let destination;
  try {
    destination = await loadDestination(slug, viewer.userId);
  } catch (error) {
    return (
      <div className="page py-10">
        <ErrorState message={apiErrorMessage(error)} retryHref={`/d/${slug}/${service}`} />
      </div>
    );
  }
  if (!destination) notFound();
  if (service === 'photographers') {
    // `?tab=bids&request=<ref>` (Trips → Requests) opens one of the visitor's requests.
    const { tab, request } = await searchParams;
    const initialRequestRef = requestRefParam(request);
    return (
      <DestinationServiceShell
        destination={destination}
        service="photographers"
        subtitle={`Book verified local photographers in ${destination.name}, or post a shoot brief for sealed bids.`}
      >
        <PhotographerMarketplace
          key={destination.slug}
          destination={{ slug: destination.slug, name: destination.name }}
          embeddedInShell
          initialTab={tab === 'bids' ? 'bids' : 'discover'}
          initialRequestRef={initialRequestRef}
        />
      </DestinationServiceShell>
    );
  }
  if (service === 'rides') {
    // `/rides?route=<code>` (the planner's "Hire a new ride for this route") redirects here.
    const { route, tab, request, package: packageSlug } = await searchParams;
    const initialRouteCode = typeof route === 'string' && route ? route : undefined;
    return (
      <DestinationServiceShell
        destination={destination}
        service="rides"
        subtitle={`Hire bikes, TomToms, cars, Hiace & jeeps in ${destination.name} with clear fares or custom bids.`}
      >
        <RidesDirectory
          initialPackageSlug={typeof packageSlug === 'string' ? packageSlug : undefined}
          key={destination.slug}
          destination={{
            slug: destination.slug,
            name: destination.name,
            accent: destination.accent,
          }}
          initialRouteCode={initialRouteCode}
          initialTab={tab === 'request' ? 'request' : 'fixed'}
          initialRequestRef={requestRefParam(request)}
          embeddedInShell
        />
      </DestinationServiceShell>
    );
  }
  if (service === 'sunbeds') {
    const query = await searchParams;
    const today = dhakaDateKey();
    const requestedDate = Array.isArray(query.date) ? query.date[0] : query.date;
    const last = addDays(today, MAX_ADVANCE_DAYS);
    const date =
      isDateKey(requestedDate) && requestedDate >= today && requestedDate <= last
        ? requestedDate
        : today;
    // `?spot=` preselects the spot's beach point (v3); `?point=` is the v2 code, still accepted.
    const requestedSpot = Array.isArray(query.spot) ? query.spot[0] : query.spot;
    const requestedPoint = Array.isArray(query.point) ? query.point[0] : query.point;

    let points: BeachPointSummary[];
    try {
      points = await serverApi<BeachPointSummary[]>(`/beach-points?date=${date}`, viewer.userId);
    } catch (error) {
      return (
        <div className="page py-10">
          <ErrorState
            title="Sunbeds could not be loaded"
            message={apiErrorMessage(error)}
            retryHref={`/d/${destination.slug}/sunbeds`}
          />
        </div>
      );
    }

    const active = points
      .filter(
        (point) =>
          point.isActive && point.totalBeds > 0 && point.destinationSlug === destination.slug,
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);

    if (active.length === 0) {
      return (
        <div className="page py-12" data-accent={destination.accent}>
          <EmptyState
            icon={Umbrella}
            title={`No sunbeds in ${destination.name} yet`}
            body="Beach sunbeds are currently available across Cox's Bazar shoreline points."
            action={{ label: `Back to ${destination.name}`, href: `/d/${destination.slug}` }}
          />
        </div>
      );
    }

    const matched =
      (requestedSpot ? active.find((point) => point.spotSlug === requestedSpot) : undefined) ??
      (requestedPoint
        ? active.find((point) => point.code.toLowerCase() === requestedPoint.toLowerCase())
        : undefined);
    const selectedCode = matched?.code ?? active[0].code;

    return (
      <DestinationServiceShell
        destination={destination}
        service="sunbeds"
        countLabel={`${active.length} beach ${active.length === 1 ? 'point' : 'points'}`}
        subtitle={`Pick exact shoreline sunbeds by the hour across ${destination.name}.`}
      >
        <SunbedPicker
          key={`${destination.slug}-${selectedCode}`}
          points={active}
          code={selectedCode}
          initialDate={date}
          today={today}
          destination={{
            slug: destination.slug,
            name: destination.name,
            accent: destination.accent,
          }}
          routeMode="destination"
          embeddedInShell
        />
      </DestinationServiceShell>
    );
  }
  const inventory = await loadInventory(viewer.userId, destination.slug);
  if (section)
    return (
      <DestinationDroneView
        destination={destination}
        inventory={inventory}
        slug={destination.slug}
        section={section}
      />
    );
  if (!isServiceKey(service)) notFound();
  return (
    <ServiceListView
      lang={await getLanguage()}
      destination={destination}
      spot={null}
      service={service}
      inventory={inventory}
      params={await searchParams}
      offline={inventory.failed.includes(
        service === 'stay'
          ? 'hotels'
          : service === 'food'
            ? 'venues'
            : service === 'sunbeds'
              ? 'spots'
              : 'offerings',
      )}
    />
  );
}
