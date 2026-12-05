'use client';

import dynamic from 'next/dynamic';
import type { TourPlannerMapProps } from './tour-planner-map-inner';

const TourPlannerMapInner = dynamic(() => import('./tour-planner-map-inner'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center rounded-2xl border border-line bg-surface-alt">
      <div className="flex flex-col items-center gap-2">
        <span
          aria-hidden
          className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p className="text-body-sm text-muted">Loading route map…</p>
      </div>
    </div>
  ),
});

export function TourPlannerMap(props: TourPlannerMapProps) {
  return <TourPlannerMapInner {...props} />;
}
