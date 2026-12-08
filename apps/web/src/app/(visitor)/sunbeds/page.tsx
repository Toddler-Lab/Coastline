import { getI18n } from '@/lib/i18n-server';
import { translateBookingText } from '@/lib/booking-copy';
import type { Metadata } from 'next';
import { Umbrella } from '@/components/ui/icons';
import { MAX_ADVANCE_DAYS, type BeachPointSummary } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { addDays, dhakaDateKey, isDateKey } from '@/lib/format';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';
import { SunbedPicker } from '@/components/flows/sunbed-picker';

export const metadata: Metadata = {
  title: 'Beach Sunbeds Booking | Coastline',
  description:
    'Reserve front-row beach umbrellas and sunbeds by the hour across Laboni, Sugandha, Kolatoli, and Inani beaches in Cox’s Bazar.',
};

export default async function SunbedsHubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang } = await getI18n();
  const bookingCopy = (text: string) => translateBookingText(text, lang);
  const query = await searchParams;
  const today = dhakaDateKey();
  const requestedDate = Array.isArray(query.date) ? query.date[0] : query.date;
  const last = addDays(today, MAX_ADVANCE_DAYS);
  const date =
    isDateKey(requestedDate) && requestedDate >= today && requestedDate <= last
      ? requestedDate
      : today;
  const requestedPoint = Array.isArray(query.point) ? query.point[0] : query.point;

  const viewer = await getViewer();
  let points: BeachPointSummary[] = [];

  try {
    points = await serverApi<BeachPointSummary[]>(`/beach-points?date=${date}`, viewer.userId);
  } catch (error) {
    return (
      <div className="page py-10">
        <ErrorState
          title={bookingCopy('Beach points could not be loaded')}
          message={apiErrorMessage(error)}
          retryHref="/sunbeds"
        />
      </div>
    );
  }

  const activePoints = points
    .filter((point) => point.isActive && point.totalBeds > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (activePoints.length === 0) {
    return (
      <div className="page py-12">
        <EmptyState
          icon={Umbrella}
          title={bookingCopy('No beach sunbeds available right now')}
          body="Check back soon for shoreline sunbed availability across Bangladesh."
          action={{ label: bookingCopy('Explore destinations'), href: '/destinations' }}
        />
      </div>
    );
  }

  const matched = requestedPoint
    ? activePoints.find((point) => point.code.toLowerCase() === requestedPoint.toLowerCase())
    : undefined;
  const selectedCode = matched?.code ?? activePoints[0].code;

  return (
    <SunbedPicker
      key={selectedCode}
      points={activePoints}
      code={selectedCode}
      initialDate={date}
      today={today}
      routeMode="standalone"
    />
  );
}
