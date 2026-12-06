import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getViewer } from '@/lib/session';
import { apiErrorMessage, loadDestination, loadInventory } from '@/lib/places-server';
import { ErrorState } from '@/components/ui/feedback-states';
import { DestinationDroneView } from '@/components/landing/destination-scenic-view';
import { getI18n } from '@/lib/i18n-server';
import { localizedName } from '@/lib/i18n';

type Params = { destination: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const viewer = await getViewer();
  const rawSlug = (await params).destination;
  let destination = await loadDestination(rawSlug, viewer.userId).catch(() => null);
  if (!destination && rawSlug === 'coxs') {
    destination = await loadDestination('coxs-bazar', viewer.userId).catch(() => null);
  }
  const { lang } = await getI18n();
  return destination
    ? { title: localizedName(destination, lang), description: destination.tagline }
    : { title: 'Destination' };
}

export default async function DestinationPage({ params }: { params: Promise<Params> }) {
  const rawSlug = (await params).destination;
  const viewer = await getViewer();

  let destination;
  try {
    destination = await loadDestination(rawSlug, viewer.userId);
    if (!destination && rawSlug === 'coxs') {
      destination = await loadDestination('coxs-bazar', viewer.userId);
    }
  } catch (error) {
    const { m } = await getI18n();
    return (
      <div className="page py-10">
        <ErrorState
          title={m('destinations.loadError')}
          retryLabel={m('common.retry')}
          message={apiErrorMessage(error)}
          retryHref={`/d/${rawSlug}`}
        />
      </div>
    );
  }
  if (!destination) notFound();

  const inventory = await loadInventory(viewer.userId, destination.slug);

  return <DestinationDroneView destination={destination} inventory={inventory} slug={rawSlug} />;
}
