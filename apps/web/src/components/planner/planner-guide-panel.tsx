'use client';

import { useRef, useSyncExternalStore } from 'react';
import type { VirtualGuideRouteContext } from '@coastline/api-contracts';
import { VirtualGuideChat } from '@/components/guide/virtual-guide-chat';
import { useLanguage } from '@/components/patterns/language';
import { IconButton } from '@/components/ui/button';
import { X } from '@/components/ui/icons';
import { Sheet } from '@/components/ui/sheet';

export const PLANNER_GUIDE_PANEL_ID = 'planner-guide-panel';

/** Tailwind `lg`: the planner docks the guide beside the map from here up. */
const DESKTOP_QUERY = '(min-width: 1024px)';

function subscribeDesktop(onChange: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener?.('change', onChange);
  return () => query.removeEventListener?.('change', onChange);
}

/** True at desktop width. Server render and jsdom without `matchMedia` assume compact. */
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => Boolean(window.matchMedia?.(DESKTOP_QUERY).matches),
    () => false,
  );
}

/**
 * The Nautix guide inside the route planner: docked right of the map on desktop (the map stays
 * interactive), a bottom sheet on compact screens. The desktop chat stays mounted while closed
 * so the conversation survives; on compact it is restored from the chat's session storage.
 */
export function PlannerGuidePanel({
  open,
  onClose,
  route,
}: {
  open: boolean;
  onClose: () => void;
  route: VirtualGuideRouteContext | null;
}) {
  const { t } = useLanguage();
  const desktop = useIsDesktop();
  // Mounted on first open, then kept so the conversation survives closing.
  const everOpened = useRef(false);
  if (open) everOpened.current = true;
  const title = t('Nautix guide', 'নটিক্স গাইড');

  if (!desktop) {
    return (
      <Sheet open={open} onClose={onClose} title={title}>
        <div id={PLANNER_GUIDE_PANEL_ID}>
          <VirtualGuideChat variant="sheet" route={route} onNavigate={onClose} />
        </div>
      </Sheet>
    );
  }

  return (
    <aside
      id={PLANNER_GUIDE_PANEL_ID}
      aria-label={title}
      aria-hidden={!open}
      inert={!open || undefined}
      className={`absolute bottom-4 right-4 top-4 z-30 w-[380px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--sh-3)] ${open ? 'flex' : 'hidden'}`}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-2">
        <h2 className="text-label">{title}</h2>
        <IconButton label={t('Close Nautix guide', 'নটিক্স গাইড বন্ধ করুন')} onClick={onClose}>
          <X aria-hidden className="size-5" />
        </IconButton>
      </div>
      <div className="min-h-0 flex-1 [&_[role=group]]:scrollbar-none [&_textarea]:min-h-14">
        {everOpened.current ? <VirtualGuideChat variant="panel" route={route} /> : null}
      </div>
    </aside>
  );
}
