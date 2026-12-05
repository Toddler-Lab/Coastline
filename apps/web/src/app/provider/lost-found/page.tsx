import type { Metadata } from 'next';
import type { LostFoundStaffRowDto } from '@coastline/api-contracts';
import { Card } from '@/components/ui/display';
import { ErrorState, Notice } from '@/components/ui/feedback-states';
import { StaffPage } from '@/components/workspace/staff-page-shell';
import { LogFoundForm } from '@/components/lost-found/log-found-form';
import { StaffItemList } from '@/components/lost-found/staff-views';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { loadPlaceOptions, loadStaffRows } from '@/lib/lost-found-server';

export const metadata: Metadata = { title: 'Lost and found' };

/**
 * Items guests leave at a business. Members log them here; the Coastline desk
 * at that destination verifies claims and hands items over.
 */
export default async function ProviderLostFoundPage() {
  const viewer = await getViewer();
  const isMember = (viewer.user?.providers?.length ?? 0) > 0;
  let rows: LostFoundStaffRowDto[] | null = null;
  let failure: unknown = null;
  try {
    rows = await loadStaffRows(viewer.userId, '/provider/lost-found');
  } catch (error) {
    failure = error;
  }
  const places = isMember ? await loadPlaceOptions(viewer.userId) : [];

  return (
    <StaffPage
      title="Lost and found"
      description="Log items guests leave behind. Owners claim them through Coastline and collect at the desk."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-labelledby="log-title" className="space-y-3">
          <h2 id="log-title" className="text-title">
            Log a found item
          </h2>
          {isMember ? (
            <Card className="p-4">
              <LogFoundForm places={places} mode="provider" />
            </Card>
          ) : (
            <Notice tone="info" title="For provider members">
              Members of a business log items here, at the destination where the business operates.
              The operator account sees every item businesses have logged.
            </Notice>
          )}
        </section>
        <section aria-labelledby="logged-title" className="space-y-3">
          <h2 id="logged-title" className="text-title">
            Logged by {isMember ? 'your business' : 'businesses'}
          </h2>
          {failure || !rows ? (
            <ErrorState message={apiErrorMessage(failure)} retryHref="/provider/lost-found" />
          ) : (
            <StaffItemList rows={rows} hrefBase={null} emptyBody="Nothing logged yet." />
          )}
        </section>
      </div>
    </StaffPage>
  );
}
