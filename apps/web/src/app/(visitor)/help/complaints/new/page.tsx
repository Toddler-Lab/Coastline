import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { COMPLAINT_BOOKING_REF_PATTERN } from '@coastline/api-contracts';
import { Siren } from '@/components/ui/icons';
import { ErrorState, Notice } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { ComplaintForm } from '@/components/complaints/complaint-form';
import { getViewer } from '@/lib/session';
import { currentDestinationSlug, loadDestinations } from '@/lib/places-server';
import { loadPlaceOptions } from '@/lib/lost-found-server';
import { getI18n } from '@/lib/i18n-server';
import { translate } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'complaints.new') };
}

type Query = Record<string, string | string[] | undefined>;

export default async function NewComplaintPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const viewer = await getViewer();
  const { m, t } = await getI18n();
  const [{ destinations }, places] = await Promise.all([
    loadDestinations(viewer.userId),
    loadPlaceOptions(viewer.userId),
  ]);
  const requested = typeof query.destination === 'string' ? query.destination : undefined;
  const destination =
    requested && places.some((place) => place.slug === requested)
      ? requested
      : ((await currentDestinationSlug(destinations)) ?? places[0]?.slug ?? '');
  const rawRef = typeof query.ref === 'string' ? query.ref.trim() : '';
  const bookingRef = COMPLAINT_BOOKING_REF_PATTERN.test(rawRef) ? rawRef : undefined;

  return (
    <div className="page max-w-2xl pb-24">
      <PageHeader
        title={m('complaints.new')}
        backHref={bookingRef ? `/trips/${encodeURIComponent(bookingRef)}` : '/help/complaints'}
        backLabel={m('common.back')}
        className="lg:pt-6"
      />
      <div className="space-y-6">
        <Notice tone="warn" icon={Siren} title={t('In danger right now?', 'এখনই বিপদে আছেন?')}>
          {t(
            'Call 999. Coastline does not dispatch police or rescue.',
            '৯৯৯-এ কল করুন। কোস্টলাইন পুলিশ বা উদ্ধারকারী পাঠায় না।',
          )}{' '}
          <NavLink href="/help/emergency" className="font-semibold text-fg underline">
            {t('Emergency information', 'জরুরি তথ্য')}
          </NavLink>
        </Notice>
        {places.length === 0 ? (
          <ErrorState
            message={t(
              'Coastline could not load destinations. Check your connection and try again.',
              'কোস্টলাইন গন্তব্য লোড করতে পারেনি। সংযোগ দেখে আবার চেষ্টা করুন।',
            )}
            retryHref="/help/complaints/new"
            retryLabel={m('common.retry')}
          />
        ) : (
          <ComplaintForm
            places={places}
            initialDestination={destination}
            initialBookingRef={bookingRef}
          />
        )}
      </div>
    </div>
  );
}
