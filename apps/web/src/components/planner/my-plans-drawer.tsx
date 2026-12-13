'use client';
import { NavLink } from '@/components/ui/progress-line';

import { useEffect, useState } from 'react';
import type { SharedTourRouteDto, TourRouteHistoryItemDto } from '@coastline/api-contracts';
import { ArrowRight, Car, FolderClock, LogIn, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { dhakaDateKey, localizeDigits, relativeDateLabel } from '@/lib/format';
import { getSharedTourRouteClient, listMyTourRoutes } from '@/lib/tour-planner-api';
import { formatPlannerDistance, formatPlannerDuration } from './planner-format';

export interface MyPlansDrawerProps {
  open: boolean;
  onClose: () => void;
  isSignedIn: boolean;
  lang: 'en' | 'bn';
  onEditAsNew: (route: SharedTourRouteDto) => void;
  onCountChange?: (count: number) => void;
}

export function MyPlansDrawer({
  open,
  onClose,
  isSignedIn,
  lang,
  onEditAsNew,
  onCountChange,
}: MyPlansDrawerProps) {
  const t = (en: string, bn: string) => (lang === 'bn' ? bn : en);
  const [plans, setPlans] = useState<TourRouteHistoryItemDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingShareCode, setLoadingShareCode] = useState<string | null>(null);

  const loadPlans = async () => {
    if (!isSignedIn) return;
    setLoading(true);
    setError(null);
    try {
      const items = await listMyTourRoutes();
      setPlans(items);
      onCountChange?.(items.length);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Could not load your plans.', 'আপনার পরিকল্পনাগুলো লোড করা যায়নি।'),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && isSignedIn) {
      void loadPlans();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isSignedIn]);

  const handleEditAsNew = async (shareCode: string) => {
    setLoadingShareCode(shareCode);
    setError(null);
    try {
      const full = await getSharedTourRouteClient(shareCode);
      onEditAsNew(full);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Could not load this plan into planner.', 'এই পরিকল্পনাটি প্ল্যানারে লোড করা যায়নি।'),
      );
    } finally {
      setLoadingShareCode(null);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('My Plans', 'আমার পরিকল্পনা')}
      description={t(
        'Reopen a confirmed route to book stops, share with a driver, or branch into a new draft.',
        'নিশ্চিত করা রুট পুনরায় খুলে স্টপ বুক করুন, ড্রাইভারের সাথে শেয়ার করুন বা নতুন খসড়া তৈরি করুন।',
      )}
    >
      {!isSignedIn ? (
        <div className="space-y-3 rounded-xl border border-line bg-surface-alt p-4">
          <p className="text-body-sm text-ink">
            {t(
              'Sign in to view your confirmed tour plans across sessions.',
              'যেকোনো সময় আপনার নিশ্চিত করা ভ্রমণ পরিকল্পনা দেখতে সাইন ইন করুন।',
            )}
          </p>
          <NavLink
            href="/sign-in?next=%2Fplan"
            onClick={onClose}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-body-sm font-semibold text-on-primary transition-colors hover:bg-primary-press"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>{t('Sign in', 'সাইন ইন')}</span>
          </NavLink>
        </div>
      ) : loading ? (
        <div className="space-y-3" aria-busy="true" aria-label={t('Loading plans', 'পরিকল্পনা লোড হচ্ছে')}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-line bg-surface-alt" />
          ))}
        </div>
      ) : error ? (
        <div className="space-y-3 rounded-xl border border-line bg-danger-soft p-4">
          <p role="alert" className="text-body-sm text-danger">
            {error}
          </p>
          <Button type="button" variant="secondary" className="min-h-11" onClick={() => void loadPlans()}>
            {t('Retry', 'আবার চেষ্টা করুন')}
          </Button>
        </div>
      ) : plans.length === 0 ? (
        <div className="space-y-2 rounded-xl border border-line bg-surface-alt p-5 text-center">
          <FolderClock className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
          <p className="text-body-sm font-semibold text-ink">
            {t('No confirmed plans yet', 'এখনো কোনো নিশ্চিত পরিকল্পনা নেই')}
          </p>
          <p className="text-body-sm text-muted">
            {t(
              'Pick Start (A) and End (B) in the planner, then tap Confirm & Create Plan.',
              'প্ল্যানারে শুরু (A) ও গন্তব্য (B) বেছে নিয়ে পরিকল্পনা নিশ্চিত ও তৈরি করুন।',
            )}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {plans.map((plan) => {
            const originName = lang === 'bn' && plan.origin.nameBn ? plan.origin.nameBn : plan.origin.name;
            const destName =
              lang === 'bn' && plan.destination.nameBn
                ? plan.destination.nameBn
                : plan.destination.name;
            const stopCount = 2 + plan.checkpointCount;
            const distanceLabel = formatPlannerDistance(plan.distanceMeters, lang);
            const durationLabel = formatPlannerDuration(plan.durationSeconds, lang);
            const rideCount = plan.linkedRideRequestCount + plan.linkedRideJobCount;

            return (
              <li
                key={plan.id}
                className="rounded-xl border border-line bg-surface p-3.5 shadow-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-sm font-semibold text-ink">{plan.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {originName} → {destName}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-surface-alt px-2 py-0.5 font-mono text-xs text-muted">
                    {plan.shareCode}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
                  <span>
                    {localizeDigits(stopCount, lang)} {t('stops', 'টি স্টপ')}
                  </span>
                  {distanceLabel && <span>· {distanceLabel}</span>}
                  {durationLabel && <span>· {durationLabel}</span>}
                  {rideCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-primary-ink">
                      · <Car className="h-3 w-3" aria-hidden="true" />
                      {localizeDigits(rideCount, lang)} {t('rides', 'রাইড')}
                    </span>
                  )}
                  <span>
                    · {relativeDateLabel(dhakaDateKey(new Date(plan.createdAt)), dhakaDateKey(), lang)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <NavLink
                    href={`/routes/${encodeURIComponent(plan.shareCode)}`}
                    onClick={onClose}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-body-sm font-semibold text-on-primary transition-colors hover:bg-primary-press"
                  >
                    <span>{t('Open plan', 'পরিকল্পনা খুলুন')}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </NavLink>
                  <button
                    type="button"
                    onClick={() => void handleEditAsNew(plan.shareCode)}
                    disabled={loadingShareCode === plan.shareCode}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-alt px-3 text-body-sm font-medium text-ink transition-colors hover:bg-surface disabled:opacity-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {loadingShareCode === plan.shareCode
                        ? t('Loading…', 'লোড হচ্ছে…')
                        : t('Edit as new', 'নতুন খসড়া')}
                    </span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
