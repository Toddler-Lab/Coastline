import type { Metadata } from 'next';
import type { UnifiedPortalBookingDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { dhakaDateKey, isDateKey } from '@/lib/format';
import { ErrorState } from '@/components/ui/feedback-states';
import { DateNav } from '@/components/workspace/date-nav';
import { StaffPage } from '@/components/workspace/staff-page-shell';
import { TicketScanner } from '@/components/workspace/ticket-scanner';
import { UnifiedBookingsBoard } from '@/components/workspace/unified-bookings-board';

export const metadata: Metadata = { title: 'Bookings' };

export default async function ProviderBookingsPage({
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
      `/provider/bookings${search.toString() ? `?${search}` : ''}`,
      viewer.userId,
    );
  } catch (error) {
    return (
      <StaffPage title="Bookings">
        <ErrorState message={apiErrorMessage(error)} retryHref="/provider/bookings" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Bookings"
      description="All bookings for your business across stays, sunbeds, dining tables, offerings, and jobs. Check guests in, mark no-shows, or cancel."
      actions={<DateNav base="/provider/bookings" date={date ?? today} today={today} />}
    >
      <div className="mb-8">
        <h2 className="mb-3 text-title">Quick ticket check-in</h2>
        <TicketScanner mode="provider" />
      </div>
      <UnifiedBookingsBoard mode="provider" initialBookings={bookings} />
    </StaffPage>
  );
}
