'use client';

import type { ReactNode } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { useLanguage } from '@/components/patterns/language';
import { localizeDigits } from '@/lib/format';

export type PlannerMobileSheetState = 'peek' | 'half' | 'full';

export interface PlannerMobileSheetProps {
  state: PlannerMobileSheetState;
  onStateChange: (s: PlannerMobileSheetState) => void;
  summaryText: string;
  routeCount: number;
  onShare?: () => void;
  children: ReactNode;
}

const HEIGHT_BY_STATE: Record<PlannerMobileSheetState, string> = {
  peek: 'h-[104px]',
  half: 'h-[45dvh]',
  full: 'h-[72dvh]',
};

/**
 * Single solid-surface peekable bottom sheet for the mobile tour planner,
 * anchored above `BottomBar` so the map stays open by default.
 */
export function PlannerMobileSheet({
  state,
  onStateChange,
  summaryText,
  routeCount,
  onShare,
  children,
}: PlannerMobileSheetProps) {
  const { lang, t } = useLanguage();

  const nextState: PlannerMobileSheetState =
    state === 'peek' ? 'half' : state === 'half' ? 'full' : 'peek';

  const toggleLabel =
    state === 'peek'
      ? t('Expand route drawer', 'রুট ড্রয়ার প্রসারিত করুন')
      : state === 'half'
        ? t('Expand route drawer to full height', 'রুট ড্রয়ার পূর্ণ উচ্চতায় দেখুন')
        : t('Collapse route drawer', 'রুট ড্রয়ার ছোট করুন');

  return (
    <section
      data-testid="planner-mobile-sheet"
      data-sheet-state={state}
      aria-label={t('Your route drawer', 'আপনার রুট ড্রয়ার')}
      className={`fixed inset-x-0 bottom-[calc(var(--bottombar-h)+env(safe-area-inset-bottom))] z-20 flex flex-col overflow-hidden rounded-t-[var(--r-lg)] border-t border-line bg-surface shadow-[var(--sh-3)] transition-[height] duration-200 lg:hidden ${HEIGHT_BY_STATE[state]}`}
    >
      <div className="flex shrink-0 flex-col border-b border-line px-4 pb-2.5 pt-2">
        <div className="mx-auto mb-1.5 h-1 w-10 rounded-full bg-line" aria-hidden="true" />
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onStateChange(nextState)}
            aria-expanded={state !== 'peek'}
            aria-label={toggleLabel}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 text-left transition-colors hover:bg-surface-alt"
          >
            <span className="inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft px-2 text-xs font-bold text-primary-ink">
              {localizeDigits(routeCount, lang)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-body-sm font-semibold text-ink">
                {t('Your Route', 'আপনার রুট')}
              </p>
              <p className="truncate text-xs text-muted">{summaryText}</p>
            </div>
            <span className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center text-muted">
              {state === 'full' ? (
                <ChevronDown className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
          </button>

          {onShare && (
            <button
              type="button"
              onClick={onShare}
              aria-label={t('Confirm & Create Plan', 'পরিকল্পনা নিশ্চিত ও তৈরি করুন')}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 text-body-sm font-semibold text-on-primary transition-colors hover:bg-primary-press"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{t('Confirm', 'নিশ্চিত করুন')}</span>
            </button>
          )}
        </div>
      </div>

      {state !== 'peek' && (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">{children}</div>
      )}
    </section>
  );
}
