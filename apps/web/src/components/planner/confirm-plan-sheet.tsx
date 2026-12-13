'use client';

import { useEffect, useState } from 'react';
import { useNavigate, NavLink } from '@/components/ui/progress-line';
import type {
  ComputeTourRouteResponse,
  TourCheckpointDto,
  TourPlacePoint,
} from '@coastline/api-contracts';
import { CheckCircle2, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { localizeDigits } from '@/lib/format';
import { createSharedTourRoute } from '@/lib/tour-planner-api';
import { formatPlannerDistance, formatPlannerDuration } from './planner-format';
import { clearPlannerSession } from './planner-session';

export interface ConfirmPlanSheetProps {
  open: boolean;
  onClose: () => void;
  isSignedIn: boolean;
  origin: TourPlacePoint;
  destination: TourPlacePoint;
  checkpoints: TourCheckpointDto[];
  routeData: ComputeTourRouteResponse | null;
  lang: 'en' | 'bn';
}

export function ConfirmPlanSheet({
  open,
  onClose,
  isSignedIn,
  origin,
  destination,
  checkpoints,
  routeData,
  lang,
}: ConfirmPlanSheetProps) {
  const nav = useNavigate();
  const t = (en: string, bn: string) => (lang === 'bn' ? bn : en);

  const originLabel = lang === 'bn' && origin.nameBn ? origin.nameBn : origin.name;
  const destinationLabel =
    lang === 'bn' && destination.nameBn ? destination.nameBn : destination.name;
  const defaultTitle = `${originLabel} → ${destinationLabel}`;

  const [title, setTitle] = useState(defaultTitle);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle(defaultTitle);
      setError(null);
    }
  }, [open, defaultTitle]);

  const stopCount = 2 + checkpoints.length;
  const distanceLabel = formatPlannerDistance(routeData?.distanceMeters ?? null, lang);
  const durationLabel = formatPlannerDuration(routeData?.durationSeconds ?? null, lang);

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeData || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await createSharedTourRoute({
        title: title.trim() || `${origin.name} → ${destination.name}`,
        origin,
        destination,
        checkpoints,
        geometry: routeData.geometry,
        geometrySource: routeData.geometrySource,
        isDemoGeometry: routeData.isDemoGeometry,
        distanceMeters: routeData.distanceMeters,
        durationSeconds: routeData.durationSeconds,
      });
      clearPlannerSession();
      nav.push(`/routes/${encodeURIComponent(created.shareCode)}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Could not create your plan. Please try again.', 'পরিকল্পনা তৈরি করা যায়নি। আবার চেষ্টা করুন।'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('Confirm & Create Plan', 'পরিকল্পনা নিশ্চিত ও তৈরি করুন')}
      description={t(
        'Save this route to your planning history so you can book stops, share with drivers, and hire a ride anytime.',
        'এই রুটটি আপনার পরিকল্পনা ইতিহাসে সংরক্ষণ করুন, যেন যেকোনো সময় স্টপ বুক করতে, ড্রাইভারের সাথে শেয়ার করতে ও গাড়ি ভাড়া করতে পারেন।',
      )}
    >
      <div className="space-y-5">
        <div className="rounded-xl border border-line bg-surface-alt p-3.5 text-body-sm">
          <p className="font-semibold text-ink">
            {originLabel} → {destinationLabel}
          </p>
          <p className="mt-1 text-muted">
            {localizeDigits(stopCount, lang)} {t('stops', 'টি স্টপ')}
            {distanceLabel ? ` · ${distanceLabel}` : ''}
            {durationLabel ? ` · ${durationLabel}` : ''}
          </p>
        </div>

        {!isSignedIn ? (
          <div className="space-y-3 rounded-xl border border-line bg-surface p-4">
            <p className="text-body-sm text-ink">
              {t(
                'Sign in to save & confirm your plan. Your current draft will stay right here when you return.',
                'পরিকল্পনা সংরক্ষণ ও নিশ্চিত করতে সাইন ইন করুন। ফিরে এলে আপনার বর্তমান খসড়াটি এখানেই থাকবে।',
              )}
            </p>
            <NavLink
              href="/sign-in?next=%2Fplan"
              onClick={onClose}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-body-sm font-semibold text-on-primary transition-colors hover:bg-primary-press"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{t('Sign in to confirm plan', 'সাইন ইন করে নিশ্চিত করুন')}</span>
            </NavLink>
          </div>
        ) : (
          <form onSubmit={handleCreatePlan} className="space-y-4">
            <div>
              <label
                htmlFor="confirm-plan-title"
                className="mb-1.5 block text-body-sm font-semibold text-ink"
              >
                {t('Plan title', 'পরিকল্পনার নাম')}
              </label>
              <input
                id="confirm-plan-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={defaultTitle}
                className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2 text-body-sm text-ink focus:border-primary focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-body-sm text-danger">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button type="button" variant="secondary" className="min-h-11" onClick={onClose}>
                {t('Keep editing', 'সম্পাদনা চালিয়ে যান')}
              </Button>
              <Button
                type="submit"
                className="min-h-11"
                pending={submitting || nav.pending}
                disabled={!routeData}
              >
                <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {submitting
                  ? t('Creating plan…', 'পরিকল্পনা তৈরি হচ্ছে…')
                  : t('Create Plan', 'পরিকল্পনা তৈরি করুন')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Sheet>
  );
}
