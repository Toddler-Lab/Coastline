import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Umbrella } from '@/components/ui/icons';
import { MAX_ADVANCE_DAYS, type BeachPointSummary } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage, loadDestination, loadInventory } from '@/lib/places-server';
import { addDays, dhakaDateKey, isDateKey } from '@/lib/format';
import { spotInventory } from '@/lib/places';
import { SERVICES, isServiceKey } from '@/lib/services';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';
import { ServiceListView, type ListParams } from '@/components/patterns/service-list';
import { getLanguage } from '@/lib/i18n-server';
import SpotPageContent from '@/components/landing/spot-page-content';
import { ActivitiesMarketplace } from '@/components/activities/marketplace';
import { RidesDirectory } from '@/components/rides/rides-directory';
import { SunbedPicker } from '@/components/flows/sunbed-picker';

type Params = { destination: string; spot: string; service: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { service } = await params;
  return {
    title: isServiceKey(service)
      ? SERVICES[service].label
      : service === 'book'
        ? 'Explore & Book'
        : service === 'know'
          ? 'Before You Go'
          : service === 'help'
            ? 'Help & Safety'
            : 'Not found',
  };
}

export default async function SpotServicePage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<ListParams>;
}) {
  const { destination: slug, spot: spotSlug, service } = await params;
  if (service === 'book' || service === 'know' || service === 'help') {
    return (
      <SpotPageContent
        params={Promise.resolve({ destination: slug, spot: spotSlug })}
        section={service}
      />
    );
  }
  if (!isServiceKey(service)) notFound();
  const viewer = await getViewer();
  let destination;
  try {
    destination = await loadDestination(slug, viewer.userId);
  } catch (error) {
    return (
      <div className="page py-10">
        <ErrorState
          message={apiErrorMessage(error)}
          retryHref={`/d/${slug}/s/${spotSlug}/${service}`}
        />
      </div>
    );
  }
  const spot = destination?.spots.find((item) => item.slug === spotSlug);
  if (!destination || !spot) notFound();
  if (service === 'activities')
    return (
      <ActivitiesMarketplace
        key={`${destination.slug}/${spot.slug}`}
        destination={{ slug: destination.slug, name: destination.name }}
        spotSlug={spot.slug}
      />
    );
  if (service === 'rides')
    return (
      <RidesDirectory
        key={`${destination.slug}/${spot.slug}`}
        destination={{ slug: destination.slug, name: destination.name, accent: destination.accent }}
        spotSlug={spot.slug}
      />
    );
  if (service === 'sunbeds') {
    const query = await searchParams;
    const today = dhakaDateKey();
    const requestedDate = Array.isArray(query.date) ? query.date[0] : query.date;
    const last = addDays(today, MAX_ADVANCE_DAYS);
    const date =
      isDateKey(requestedDate) && requestedDate >= today && requestedDate <= last
        ? requestedDate
        : today;

    let points: BeachPointSummary[];
    try {
      points = await serverApi<BeachPointSummary[]>(`/beach-points?date=${date}`, viewer.userId);
    } catch (error) {
      return (
        <div className="page py-10">
          <ErrorState
            title="Sunbeds could not be loaded"
            message={apiErrorMessage(error)}
            retryHref={`/d/${destination.slug}/s/${spot.slug}/sunbeds`}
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

    const matched = spot.beachPointCode
      ? active.find((point) => point.code === spot.beachPointCode)
      : active.find((point) => point.spotSlug === spot.slug);

    if (!matched) {
      return (
        <div className="page py-12" data-accent={destination.accent}>
          <EmptyState
            icon={Umbrella}
            title={`No sunbeds at ${spot.name} yet`}
            body={`Browse available beach sunbeds across ${destination.name}.`}
            action={{
              label: `Sunbeds in ${destination.name}`,
              href: `/d/${destination.slug}/sunbeds`,
            }}
          />
        </div>
      );
    }

    return (
      <SunbedPicker
        key={`${destination.slug}/${spot.slug}/${matched.code}`}
        points={active}
        code={matched.code}
        initialDate={date}
        today={today}
        destination={{ slug: destination.slug, name: destination.name, accent: destination.accent }}
        spot={{ slug: spot.slug, name: spot.name }}
        routeMode="spot"
      />
    );
  }

  const inventory = await loadInventory(viewer.userId, destination.slug);
  return (
    <ServiceListView
      lang={await getLanguage()}
      destination={destination}
      spot={spot}
      service={service}
      inventory={spotInventory(inventory, spot.slug)}
      params={await searchParams}
      offline={inventory.offline}
    />
  );
}
