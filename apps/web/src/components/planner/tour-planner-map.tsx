'use client';

import dynamic from 'next/dynamic';
import { useRef } from 'react';
import { Route } from 'lucide-react';
import { useLanguage } from '@/components/patterns/language';
import { useSceneGate } from '@/components/scenes/use-scene-gate';
import type { TourPlannerMapProps } from './tour-planner-map-inner';

function MapLoading() {
  const { t } = useLanguage();
  return (
    <div className="grid h-full w-full place-items-center rounded-2xl border border-line bg-surface-alt">
      <div className="flex flex-col items-center gap-2" role="status">
        <span
          aria-hidden
          className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p className="text-body-sm text-muted">{t('Loading route map…', 'রুট ম্যাপ লোড হচ্ছে…')}</p>
      </div>
    </div>
  );
}

const TourPlannerMapInner = dynamic(() => import('./tour-planner-map-inner'), {
  ssr: false,
  loading: () => <MapLoading />,
});

/**
 * The planner's flat Coastline route map. It loads after first paint and never in `lite` mode
 * or without WebGL; then the ordered stop list beside it is the whole route.
 */
export function TourPlannerMap(props: TourPlannerMapProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const gate = useSceneGate(ref, { rootMargin: '0px' });
  const { t } = useLanguage();

  return (
    <div ref={ref} className="h-full w-full" data-scene-state={gate}>
      {gate === 'ready' ? (
        <TourPlannerMapInner {...props} />
      ) : gate === 'off' ? (
        <div className="grid h-full w-full place-items-center bg-surface-alt p-6 text-center">
          <div className="max-w-sm space-y-2">
            <Route aria-hidden className="mx-auto size-6 text-muted" />
            <p className="text-body-sm text-muted">
              {t(
                'The interactive map is off to save data on this device. The ordered stop list shows the whole route.',
                'এই ডিভাইসে ডেটা বাঁচাতে ইন্টারঅ্যাক্টিভ ম্যাপ বন্ধ আছে। ক্রমানুসারে স্টপের তালিকায় পুরো রুট দেখা যাবে।',
              )}
            </p>
          </div>
        </div>
      ) : (
        <MapLoading />
      )}
    </div>
  );
}
