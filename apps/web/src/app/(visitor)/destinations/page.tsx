import type { Metadata } from 'next';
import { getViewer } from '@/lib/session';
import { loadDestinations } from '@/lib/places-server';
import { getI18n } from '@/lib/i18n-server';
import { DestinationsSection } from '@/components/landing/destinations-section';
import { ErrorState } from '@/components/ui/feedback-states';

export const metadata: Metadata = { title: 'Destinations | Coastline' };
export default async function DestinationsPage() {
  const viewer = await getViewer();
  const [{ destinations, offline }, { lang }] = await Promise.all([
    loadDestinations(viewer.userId),
    getI18n(),
  ]);
  return (
    <div className="page pb-16">
      {offline ? (
        <ErrorState
          message={lang === 'bn' ? 'গন্তব্য লোড করা যায়নি।' : 'Could not load destinations.'}
          retryHref="/destinations"
        />
      ) : (
        <DestinationsSection destinations={destinations} lang={lang} variant="page" />
      )}
    </div>
  );
}
