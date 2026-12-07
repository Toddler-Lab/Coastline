import type { Metadata } from 'next';
import type { UnifiedPortalBookingDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { dhakaDateKey, isDateKey } from '@/lib/format';
import { ErrorState } from '@/components/ui/feedback-states';
import { DateNav } from '@/components/workspace/date-nav';
import { StaffPage } from '@/components/workspace/staff-page-shell';
import { UnifiedBookingsBoard } from '@/components/workspace/unified-bookings-board';

export const metadata: Metadata = { title: 'Arrivals' };

export default async function DeskArrivalsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const today = dhakaDateKey();
  const date = typeof query.date === 'string' && isDateKey(query.date) ? query.date : today;
  const viewer = await getViewer();

  let arrivals: UnifiedPortalBookingDto[];
  try {
    arrivals = await serverApi<UnifiedPortalBookingDto[]>(
      `/desk/unified-arrivals?date=${encodeURIComponent(date)}`,
      viewer.userId,
    );
  } catch (error) {
    return (
      <StaffPage title="Arrivals">
        <ErrorState message={apiErrorMessage(error)} retryHref="/desk/arrivals" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Arrivals"
      description="All check-in arrivals inside your assigned destination(s) across sunbeds, stays, tables, activities, and photography."
      actions={<DateNav base="/desk/arrivals" date={date} today={today} />}
    >
      <UnifiedBookingsBoard mode="desk" initialBookings={arrivals} />
    </StaffPage>
  );
}
