import type { Metadata } from 'next';
import type { PortalListingSummaryDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { dhakaDateKey } from '@/lib/format';
import { ErrorState } from '@/components/ui/feedback-states';
import { ProviderCalendarClient } from '@/components/workspace/provider-calendar-client';
import {
  ProviderServiceGate,
  SLOT_SERVICE_TYPES,
} from '@/components/workspace/provider-service-gate';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Calendar & Slot Blocking' };

export default async function ProviderCalendarPage() {
  const viewer = await getViewer();
  let listings: PortalListingSummaryDto[];
  try {
    listings = await serverApi<PortalListingSummaryDto[]>('/provider/listings', viewer.userId);
  } catch (error) {
    return (
      <StaffPage title="Calendar">
        <ErrorState message={apiErrorMessage(error)} retryHref="/provider/calendar" />
      </StaffPage>
    );
  }

  return (
    <ProviderServiceGate required={SLOT_SERVICE_TYPES} sectionTitle="Calendar & Slots">
      <StaffPage
        title="Calendar & Slots"
        description="Block or reopen time slots and departures immediately. Both OWNER and STAFF members can manage operational availability."
      >
        <ProviderCalendarClient listings={listings} initialDate={dhakaDateKey()} />
      </StaffPage>
    </ProviderServiceGate>
  );
}
