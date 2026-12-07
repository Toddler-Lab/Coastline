import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/feedback-states';
import { StaffPage } from '@/components/workspace/staff-page-shell';
import { LogFoundForm } from '@/components/lost-found/log-found-form';
import { getViewer } from '@/lib/session';
import { loadPlaceOptions } from '@/lib/lost-found-server';

export const metadata: Metadata = { title: 'Log found item' };

export default async function DeskLogFoundPage() {
  const viewer = await getViewer();
  const places = await loadPlaceOptions(viewer.userId);
  // Desk staff log only at their assigned destinations; the operator logs anywhere.
  const allowed =
    viewer.user?.role === 'ADMIN'
      ? places
      : places.filter((place) => viewer.user?.deskDestinations?.includes(place.slug));

  return (
    <StaffPage
      title="Log found item"
      description="It is listed on the public board with the general description only."
    >
      <div className="max-w-2xl">
        {allowed.length === 0 ? (
          <EmptyState
            title="No destination assigned"
            body="Ask the operator to assign you to a destination desk."
          />
        ) : (
          <LogFoundForm places={allowed} mode="desk" />
        )}
      </div>
    </StaffPage>
  );
}
