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

export const metadata: Metadata = { title: 'Bookings' };

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const today = dhakaDateKey();
  const date = typeof query.date === 'string' && isDateKey(query.date) ? query.date : undefined;
  const viewer = await getViewer();

  let bookings: UnifiedPortalBookingDto[];
  try {
    const search = new URLSearchParams();
    if (date) search.set('date', date);
    bookings = await serverApi<UnifiedPortalBookingDto[]>(
      `/admin/bookings${search.toString() ? `?${search}` : ''}`,
      viewer.userId,
    );
  } catch (error) {
    return (
      <StaffPage title="Bookings">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin/bookings" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="All Bookings & Jobs"
      description="Unified bookings across sunbeds, stays, dining tables, kitchen food orders, activity offerings, photography jobs, and rides. All amounts reflect SANDBOX recorded payments."
      actions={<DateNav base="/admin/bookings" date={date ?? today} today={today} />}
    >
      <UnifiedBookingsBoard mode="admin" initialBookings={bookings} />
    </StaffPage>
  );
}
