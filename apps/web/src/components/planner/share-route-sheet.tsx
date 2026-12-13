'use client';
import { NavLink } from '@/components/ui/progress-line';

import { useEffect, useState } from 'react';
import type {
  ComputeTourRouteResponse,
  RideJobDto,
  SharedTourRouteDto,
  TourCheckpointDto,
  TourPlacePoint,
} from '@coastline/api-contracts';
import { Car, Check, Copy, ExternalLink, MapPin, Navigation, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { localizeDigits } from '@/lib/format';
import { attachRouteToRideJob, listMyRideJobs } from '@/lib/rides-api';
import { createSharedTourRoute } from '@/lib/tour-planner-api';

export interface ShareRouteSheetProps {
  open: boolean;
  onClose: () => void;
  origin: TourPlacePoint;
  destination: TourPlacePoint;
  checkpoints: TourCheckpointDto[];
  routeData: ComputeTourRouteResponse | null;
  lang: 'en' | 'bn';
}

export function ShareRouteSheet({
  open,
  onClose,
  origin,
  destination,
  checkpoints,
  routeData,
  lang,
}: ShareRouteSheetProps) {
  const t = (en: string, bn: string) => (lang === 'bn' ? bn : en);

  const [sharingApproved, setSharingApproved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedRoute, setSavedRoute] = useState<SharedTourRouteDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<RideJobDto[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [jobsLoaded, setJobsLoaded] = useState(false);
  const [jobsError, setJobsError] = useState(false);
  const [attachingJobRef, setAttachingJobRef] = useState<string | null>(null);
  const [attachedJobRef, setAttachedJobRef] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  // Reset saved route whenever checkpoints or endpoints change
  useEffect(() => {
    setSavedRoute(null);
    setSharingApproved(false);
    setAttachedJobRef(null);
    setJobs([]);
    setJobsLoaded(false);
    setJobsError(false);
    setError(null);
    setCopyError(null);
    setCopied(false);
  }, [origin, destination, checkpoints]);

  // Clear transient copy feedback when the sheet closes
  useEffect(() => {
    if (!open) {
      setCopyError(null);
      setCopied(false);
    }
  }, [open]);

  // Auto-save route & load active ride jobs once sharing is approved
  useEffect(() => {
    if (!open || !routeData || !sharingApproved) return;

    let cancelled = false;
    setError(null);

    if (!savedRoute) {
      setSaving(true);
      createSharedTourRoute({
        title: `${origin.name} → ${destination.name}`,
        origin,
        destination,
        checkpoints,
        geometry: routeData.geometry,
        geometrySource: routeData.geometrySource,
        isDemoGeometry: routeData.isDemoGeometry,
        distanceMeters: routeData.distanceMeters,
        durationSeconds: routeData.durationSeconds,
      })
        .then((res) => {
          if (!cancelled) setSavedRoute(res);
        })
        .catch((err) => {
          if (!cancelled) {
            setError(
              err instanceof Error ? err.message : t('Could not save route.', 'রুট সংরক্ষণ করা যায়নি।'),
            );
          }
        })
        .finally(() => {
          if (!cancelled) setSaving(false);
        });
    }

    setLoadingJobs(true);
    setJobsError(false);
    listMyRideJobs()
      .then((list) => {
        if (!cancelled) {
          setJobs(list.filter((j) => j.status !== 'SETTLED' && j.status !== 'CANCELLED'));
          setJobsLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setJobs([]);
          setJobsError(true);
          setJobsLoaded(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingJobs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sharingApproved, open, routeData, savedRoute, origin, destination, checkpoints, lang]);

  const shareUrl =
    savedRoute && typeof window !== 'undefined'
      ? `${window.location.origin}/routes/${savedRoute.shareCode}`
      : savedRoute
        ? `/routes/${savedRoute.shareCode}`
        : '';

  const originLabel = lang === 'bn' && origin.nameBn ? origin.nameBn : origin.name;
  const destinationLabel =
    lang === 'bn' && destination.nameBn ? destination.nameBn : destination.name;

  const handleCopy = async () => {
    if (!shareUrl) return;
    setCopyError(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyError(
        t(
          'Could not copy link. Select and copy the link manually.',
          'লিংক কপি করা যায়নি। অনুগ্রহ করে লিংকটি নির্বাচন করে নিজে কপি করুন।',
        ),
      );
    }
  };

  const handleAttachToRide = async (jobRef: string) => {
    if (!savedRoute) return;
    setAttachingJobRef(jobRef);
    setError(null);
    try {
      await attachRouteToRideJob(jobRef, savedRoute.id);
      setAttachedJobRef(jobRef);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Failed to attach route to ride.', 'রাইডে রুট যুক্ত করা যায়নি।'),
      );
    } finally {
      setAttachingJobRef(null);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('Share Route with Hired Ride', 'ভাড়া করা গাড়ির সাথে রুট শেয়ার করুন')}
      description={t(
        'Send your exact origin, checkpoints, and destination to your hired driver.',
        'আপনার চেকপয়েন্টসহ রুটটি ড্রাইভারের সাথে শেয়ার করুন বা রাইড বুক করুন।',
      )}
    >
      <div className="space-y-5">
        <p className="rounded-xl border border-line bg-surface-alt p-3 text-body-sm text-ink">
          {t(
            'Anyone with the link can view your route, place labels and stops. Avoid personal details. The route is deleted after 30 days; you or an admin can delete it sooner.',
            'লিংক যাঁর কাছে থাকবে তিনি আপনার রুট, স্থান ও বিরতিগুলো দেখতে পারবেন। ব্যক্তিগত তথ্য লিখবেন না। ৩০ দিন পরে রুট মুছে যাবে; তার আগে আপনি বা অ্যাডমিন মুছতে পারবেন।',
          )}
        </p>

        {!sharingApproved && (
          <Button className="min-h-11" onClick={() => setSharingApproved(true)}>
            {t('Create public link', 'প্রকাশ্য লিংক তৈরি করুন')}
          </Button>
        )}

        {saving ? (
          <p className="text-body-sm text-muted">
            {t('Saving shareable route…', 'শেয়ার করার রুট সংরক্ষণ করা হচ্ছে…')}
          </p>
        ) : null}

        {error ? (
          <div role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-body-sm text-danger">
            {error}
          </div>
        ) : null}

        {/* Route summary */}
        <div className="rounded-2xl border border-line bg-surface-alt p-3.5 text-body-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-fg">{`${originLabel} → ${destinationLabel}`}</span>
            {savedRoute ? (
              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 font-mono text-xs font-semibold text-primary-ink">
                {savedRoute.shareCode}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-body-sm text-muted">
            {checkpoints.length === 0
              ? t('Direct route (no intermediate checkpoints)', 'সরাসরি রুট (মাঝে কোনো বিরতি নেই)')
              : lang === 'bn'
                ? `${localizeDigits(checkpoints.length, lang)}টি বিরতি: ${checkpoints.map((c) => (c.nameBn ? c.nameBn : c.name)).join(' · ')}`
                : `${checkpoints.length} checkpoint${checkpoints.length > 1 ? 's' : ''}: ${checkpoints.map((c) => c.name).join(' · ')}`}
          </p>
        </div>

        {/* 1. Attach to an active Coastline hired ride (gated on savedRoute so empty state never flashes prematurely) */}
        {savedRoute ? (
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
              <Car className="size-4 text-primary" aria-hidden="true" />
              {t('Attach to an active hired ride', 'চলমান ভাড়া করা রাইডে যুক্ত করুন')}
            </h3>

            {loadingJobs || !jobsLoaded ? (
              <p className="text-body-sm text-muted">
                {t('Checking your active rides…', 'আপনার সক্রিয় রাইড যাচাই করা হচ্ছে…')}
              </p>
            ) : jobsError ? (
              <p role="alert" className="text-body-sm text-danger">
                {t('Could not load active hired rides.', 'সক্রিয় ভাড়া করা রাইডগুলো লোড করা যায়নি।')}
              </p>
            ) : jobs.length === 0 ? (
              <p className="text-body-sm text-muted">
                {t(
                  'No active hired rides yet on this account.',
                  'এই অ্যাকাউন্টে এখনো কোনো সক্রিয় ভাড়া করা রাইড নেই।',
                )}
              </p>
            ) : (
              <div className="space-y-2">
                {jobs.map((job) => {
                  const isAttached = attachedJobRef === job.publicRef;
                  return (
                    <div
                      key={job.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-fg">
                          {`${job.vehicleLabel} · ${job.providerName}`}
                        </p>
                        <p className="truncate text-body-sm text-muted">
                          {`${job.publicRef} · ${job.rideDate} (${job.status})`}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        className="min-h-11"
                        variant={isAttached ? 'secondary' : 'primary'}
                        disabled={!savedRoute || attachingJobRef === job.publicRef || isAttached}
                        onClick={() => handleAttachToRide(job.publicRef)}
                      >
                        {isAttached ? (
                          <>
                            <Check className="mr-1 size-3.5" aria-hidden="true" />
                            {t('Attached', 'যুক্ত হয়েছে')}
                          </>
                        ) : attachingJobRef === job.publicRef ? (
                          t('Attaching…', 'যুক্ত হচ্ছে…')
                        ) : (
                          t('Attach', 'যুক্ত করুন')
                        )}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            <NavLink
              href={`/search?type=rides&route=${encodeURIComponent(savedRoute.shareCode)}`}
              onClick={onClose}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary-soft px-4 py-2.5 text-sm font-semibold text-primary-ink transition hover:opacity-90"
            >
              <MapPin className="size-4" aria-hidden="true" />
              {t('Hire a new ride for this route', 'এই রুটের জন্য নতুন রাইড ভাড়া করুন')}
            </NavLink>
          </section>
        ) : null}

        {/* 2. Share link & Google Maps multi-stop link */}
        {savedRoute ? (
          <section className="space-y-2.5 border-t border-line pt-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
              <Share2 className="size-4 text-primary" aria-hidden="true" />
              {t('Send to driver’s phone', 'ড্রাইভারের ফোনে লিংক পাঠান')}
            </h3>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label={t('Shareable route link', 'শেয়ার করার রুট লিংক')}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface-alt px-3 py-2 font-mono text-body-sm text-fg"
              />
              <Button size="sm" className="min-h-11" variant="secondary" onClick={handleCopy}>
                {copied ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  <Copy className="size-4" aria-hidden="true" />
                )}
                <span className="ml-1">
                  {copied ? t('Copied', 'কপি হয়েছে') : t('Copy', 'কপি করুন')}
                </span>
              </Button>
            </div>

            {copyError ? (
              <p
                role="alert"
                className="rounded-xl bg-danger-soft px-3 py-2 text-body-sm text-danger"
              >
                {copyError}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <a
                href={savedRoute.externalNavigationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:opacity-90"
              >
                <Navigation className="size-4" aria-hidden="true" />
                {t('Open in Google Maps', 'Google Maps-এ খুলুন')}
              </a>
              <NavLink
                href={`/routes/${savedRoute.shareCode}`}
                onClick={onClose}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface-alt px-4 py-2.5 text-sm font-medium text-fg transition hover:bg-surface"
              >
                <ExternalLink className="size-4" aria-hidden="true" />
                {t('Open Driver View', 'ড্রাইভার ভিউ খুলুন')}
              </NavLink>
            </div>
          </section>
        ) : null}
      </div>
    </Sheet>
  );
}
