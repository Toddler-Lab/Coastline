import type { Metadata } from 'next';
import { ErrorState } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { ReportForm } from '@/components/lost-found/report-form';
import { getViewer } from '@/lib/session';
import { currentDestinationSlug, loadDestinations } from '@/lib/places-server';
import { loadPlaceOptions } from '@/lib/lost-found-server';
import { getI18n } from '@/lib/i18n-server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Report an item', 'জিনিসের রিপোর্ট') };
}

type Query = Record<string, string | string[] | undefined>;

export default async function ReportItemPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const viewer = await getViewer();
  const { m, t } = await getI18n();
  const [{ destinations }, places] = await Promise.all([
    loadDestinations(viewer.userId),
    loadPlaceOptions(viewer.userId),
  ]);
  const kind = query.kind === 'found' ? 'FOUND' : 'LOST';
  const requested = typeof query.destination === 'string' ? query.destination : undefined;
  const destination =
    requested && places.some((place) => place.slug === requested)
      ? requested
      : ((await currentDestinationSlug(destinations)) ?? places[0]?.slug ?? '');

  return (
    <div className="page max-w-2xl pb-24">
      <PageHeader
        title={
          kind === 'LOST'
            ? t('Report a lost item', 'হারানো জিনিসের রিপোর্ট')
            : t('Report a found item', 'পাওয়া জিনিসের রিপোর্ট')
        }
        backHref="/help/lost-found"
        backLabel={t('Back to Lost and found', 'হারানো ও প্রাপ্তিতে ফিরে যান')}
        className="lg:pt-6"
      />
      {places.length === 0 ? (
        <ErrorState
          message={t(
            'Coastline could not load destinations. Check your connection and try again.',
            'কোস্টলাইন গন্তব্য লোড করতে পারেনি। সংযোগ দেখে আবার চেষ্টা করুন।',
          )}
          retryHref="/help/lost-found/report"
          retryLabel={m('common.retry')}
        />
      ) : (
        <ReportForm places={places} initialKind={kind} initialDestination={destination} />
      )}
    </div>
  );
}
