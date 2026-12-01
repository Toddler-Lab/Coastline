import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getViewer } from '@/lib/session';
import { apiErrorMessage, loadDestination, loadInventory } from '@/lib/places-server';
import { SERVICES, isServiceKey } from '@/lib/services';
import { ErrorState } from '@/components/ui/feedback-states';
import { ServiceListView, type ListParams } from '@/components/patterns/service-list';
import { DestinationDroneView } from '@/components/landing/destination-scenic-view';
import { PhotographerMarketplace } from '@/components/photographers/marketplace';
import { ActivitiesMarketplace } from '@/components/activities/marketplace';
import { RidesDirectory } from '@/components/rides/rides-directory';

type Params = { destination: string; service: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { service } = await params;
  return {
    title: isServiceKey(service)
      ? SERVICES[service].label
      : service === 'spots'
        ? 'Spots'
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
  const section = service === 'spots' || service === 'know' || service === 'help' ? service : null;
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
  if (service === 'activities')
    return (
      <ActivitiesMarketplace
        key={destination.slug}
        destination={{ slug: destination.slug, name: destination.name }}
      />
    );
  if (service === 'photographers')
    return (
      <PhotographerMarketplace
        key={destination.slug}
        destination={{ slug: destination.slug, name: destination.name }}
      />
    );
  if (service === 'rides')
    return (
      <RidesDirectory
        key={destination.slug}
        destination={{ slug: destination.slug, name: destination.name }}
      />
    );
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
      destination={destination}
      spot={null}
      service={service}
      inventory={inventory}
      params={await searchParams}
      offline={inventory.offline}
    />
  );
}
