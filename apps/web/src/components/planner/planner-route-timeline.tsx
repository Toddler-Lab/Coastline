'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import type { TourCheckpointDto } from '@coastline/api-contracts';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Car,
  ExternalLink,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '@/components/patterns/language';
import { localizeDigits } from '@/lib/format';
import { formatPlannerDistance, formatPlannerDuration } from './planner-format';
import { withPlannerReturnQuery } from './planner-session';
import type { RealMapPlace } from './tour-planner-map-inner';

export interface PlannerRouteTimelineProps {
  origin: RealMapPlace | null;
  checkpoints: TourCheckpointDto[];
  destination: RealMapPlace | null;
  distanceMeters: number | null;
  durationSeconds: number | null;
  computingRoute: boolean;
  routeError: string | null;
  limitations: string[];
  clearedUndoAvailable: boolean;
  onUndoClear: () => void;
  onSwapEndpoints: () => void;
  onClearRoute: () => void;
  onRemoveOrigin: () => void;
  onRemoveDestination: () => void;
  onMoveCheckpoint: (idx: number, dir: -1 | 1) => void;
  onRemoveCheckpoint: (id: string) => void;
  onHoverStop: (id: string | null) => void;
  onRetryRoute: () => void;
  onOpenShare: () => void;
  onSelectStarterRoute?: () => void;
  starterRoutesSection?: ReactNode;
  emptyGuidance?: ReactNode;
}

/**
 * Interactive A -> Checkpoints -> B itinerary timeline with localized metrics,
 * 5-second clear undo, Coastline Book links, and a docked Hired Ride share CTA.
 */
export function PlannerRouteTimeline({
  origin,
  checkpoints,
  destination,
  distanceMeters,
  durationSeconds,
  computingRoute,
  routeError,
  limitations,
  clearedUndoAvailable,
  onUndoClear,
  onSwapEndpoints,
  onClearRoute,
  onRemoveOrigin,
  onRemoveDestination,
  onMoveCheckpoint,
  onRemoveCheckpoint,
  onHoverStop,
  onRetryRoute,
  onOpenShare,
  onSelectStarterRoute,
  starterRoutesSection,
  emptyGuidance,
}: PlannerRouteTimelineProps) {
  const { lang, t } = useLanguage();

  const hasAnyStop = Boolean(origin || destination || checkpoints.length > 0);
  const canShare = Boolean(origin && destination);
  const formattedDistance = formatPlannerDistance(distanceMeters, lang);
  const formattedDuration = formatPlannerDuration(durationSeconds, lang);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-[var(--sh-2)]">
      {clearedUndoAvailable && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-alt px-3 py-2"
        >
          <span className="text-body-sm font-medium text-ink">
            {t('Route cleared', 'রুট মুছে ফেলা হয়েছে')}
          </span>
          <button
            type="button"
            onClick={onUndoClear}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-body-sm font-semibold text-primary hover:bg-primary-soft"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{t('Undo', 'পূর্বাবস্থায় ফেরান')}</span>
          </button>
        </div>
      )}

      {hasAnyStop && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {computingRoute ? (
              <span className="text-body-sm font-medium text-muted">
                {t('Calculating route...', 'রুট হিসাব করা হচ্ছে...')}
              </span>
            ) : (
              <>
                {formattedDistance && (
                  <span className="rounded-full bg-surface-alt px-2.5 py-1 text-body-sm font-semibold text-ink">
                    {formattedDistance}
                  </span>
                )}
                {formattedDuration && (
                  <span className="rounded-full bg-surface-alt px-2.5 py-1 text-body-sm font-semibold text-ink">
                    {formattedDuration}
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onSwapEndpoints}
              disabled={!origin && !destination}
              aria-label={t('Swap start and end', 'শুরু ও গন্তব্য বদলান')}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-surface px-2.5 text-body-sm font-medium text-ink hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onClearRoute}
              aria-label={t('Clear route', 'রুট মুছুন')}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-surface px-2.5 text-body-sm font-medium text-muted hover:bg-surface-alt hover:text-ink"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {routeError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-alt px-3 py-2"
        >
          <p className="text-body-sm text-ink">{routeError}</p>
          <button
            type="button"
            onClick={onRetryRoute}
            className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-body-sm font-semibold text-primary hover:bg-primary-soft"
          >
            {t('Retry', 'আবার চেষ্টা করুন')}
          </button>
        </div>
      )}

      {!hasAnyStop ? (
        <div className="space-y-3 py-1">
          {emptyGuidance ?? (
            <p className="text-body-sm text-muted">
              {t(
                'Search for a place or tap anywhere on the map to set your Start (A) and End (B).',
                'শুরু (A) এবং গন্তব্য (B) ঠিক করতে জায়গা খুঁজুন বা ম্যাপে ট্যাপ করুন।',
              )}
            </p>
          )}
          {starterRoutesSection}
          {!starterRoutesSection && onSelectStarterRoute && (
            <button
              type="button"
              onClick={onSelectStarterRoute}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface-alt px-4 text-body-sm font-semibold text-ink hover:bg-primary-soft"
            >
              {t('Try a starter route', 'প্রস্তাবিত রুট দেখুন')}
            </button>
          )}
        </div>
      ) : (
        <ol className="space-y-2" aria-label={t('Route itinerary', 'রুট তালিকা')}>
          {origin && (
            <li
              onMouseEnter={() => onHoverStop(origin.id)}
              onMouseLeave={() => onHoverStop(null)}
              className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-alt px-3 py-2"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-primary">
                  A
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body-sm font-semibold text-ink">
                    {lang === 'bn' && origin.nameBn ? origin.nameBn : origin.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {(origin.sourceName === 'Coastline' || Boolean(origin.listingPublicId)) && (
                      <span className="text-xs font-medium text-primary-ink">
                        {t('On Coastline', 'কোস্টলাইনে তালিকাভুক্ত')}
                      </span>
                    )}
                    {(origin.bookHref ?? origin.href) && (
                      <Link
                        href={withPlannerReturnQuery((origin.bookHref ?? origin.href)!)}
                        className="inline-flex min-h-11 items-center gap-1 text-body-sm font-semibold text-primary underline underline-offset-2"
                      >
                        <span>{t('Book', 'বুক করুন')}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onRemoveOrigin}
                aria-label={t('Remove start point', 'শুরু বিন্দু সরান')}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-surface hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          )}

          {checkpoints.map((cp, idx) => {
            const cpName = lang === 'bn' && cp.nameBn ? cp.nameBn : cp.name;
            const cpBookHref =
              cp.kind === 'COASTLINE_LISTING' && cp.listingPublicId
                ? withPlannerReturnQuery(`/listings/${cp.listingPublicId}`)
                : null;

            return (
              <li
                key={cp.id}
                onMouseEnter={() => onHoverStop(cp.id)}
                onMouseLeave={() => onHoverStop(null)}
                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface-alt text-xs font-bold text-ink">
                    {localizeDigits(idx + 1, lang)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-sm font-semibold text-ink">{cpName}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {cp.kind === 'COASTLINE_LISTING' && (
                        <span className="text-xs font-medium text-primary-ink">
                          {t('On Coastline', 'কোস্টলাইনে তালিকাভুক্ত')}
                        </span>
                      )}
                      {cpBookHref && (
                        <Link
                          href={cpBookHref}
                          className="inline-flex min-h-11 items-center gap-1 text-body-sm font-semibold text-primary underline underline-offset-2"
                        >
                          <span>{t('Book', 'বুক করুন')}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onMoveCheckpoint(idx, -1)}
                    disabled={idx === 0}
                    aria-label={t(`Move ${cp.name} up`, `${cpName} উপরে নিন`)}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-muted hover:bg-surface-alt hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveCheckpoint(idx, 1)}
                    disabled={idx === checkpoints.length - 1}
                    aria-label={t(`Move ${cp.name} down`, `${cpName} নিচে নিন`)}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-muted hover:bg-surface-alt hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveCheckpoint(cp.id)}
                    aria-label={t(`Remove ${cp.name}`, `${cpName} সরান`)}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-muted hover:bg-surface-alt hover:text-ink"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}

          {destination && (
            <li
              onMouseEnter={() => onHoverStop(destination.id)}
              onMouseLeave={() => onHoverStop(null)}
              className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-alt px-3 py-2"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-surface">
                  B
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body-sm font-semibold text-ink">
                    {lang === 'bn' && destination.nameBn ? destination.nameBn : destination.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {(destination.sourceName === 'Coastline' ||
                      Boolean(destination.listingPublicId)) && (
                      <span className="text-xs font-medium text-primary-ink">
                        {t('On Coastline', 'কোস্টলাইনে তালিকাভুক্ত')}
                      </span>
                    )}
                    {(destination.bookHref ?? destination.href) && (
                      <Link
                        href={withPlannerReturnQuery(
                          (destination.bookHref ?? destination.href)!,
                        )}
                        className="inline-flex min-h-11 items-center gap-1 text-body-sm font-semibold text-primary underline underline-offset-2"
                      >
                        <span>{t('Book', 'বুক করুন')}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onRemoveDestination}
                aria-label={t('Remove end point', 'গন্তব্য বিন্দু সরান')}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-surface hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          )}
        </ol>
      )}

      {limitations.length > 0 && (
        <ul className="space-y-1 border-t border-line pt-2 text-body-sm text-muted">
          {limitations.map((item, idx) => (
            <li key={`${idx}-${item}`}>{item}</li>
          ))}
        </ul>
      )}

      <div className="border-t border-line pt-3">
        <button
          type="button"
          onClick={onOpenShare}
          disabled={!canShare}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-body-sm font-semibold text-on-primary transition-colors hover:bg-primary-press disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Car className="h-4 w-4" aria-hidden="true" />
          <span>{t('Share with Hired Ride', 'ভাড়া গাড়ির সাথে শেয়ার করুন')}</span>
        </button>
        {!canShare && (
          <p className="mt-1.5 text-center text-body-sm text-muted">
            {t(
              'Select both a Start (A) and End (B) to share with a hired ride.',
              'ভাড়া গাড়ির সাথে শেয়ার করতে শুরু (A) এবং গন্তব্য (B) দুটিই নির্বাচন করুন।',
            )}
          </p>
        )}
      </div>
    </div>
  );
}
