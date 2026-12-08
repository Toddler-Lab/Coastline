'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
  const [sharingApproved, setSharingApproved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedRoute, setSavedRoute] = useState<SharedTourRouteDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<RideJobDto[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [attachingJobRef, setAttachingJobRef] = useState<string | null>(null);
  const [attachedJobRef, setAttachedJobRef] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Reset saved route whenever checkpoints or endpoints change
  useEffect(() => {
    setSavedRoute(null);
    setSharingApproved(false);
    setAttachedJobRef(null);
    setError(null);
  }, [origin, destination, checkpoints]);

  // Auto-save route & load active ride jobs when opened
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
          if (!cancelled) setError(err instanceof Error ? err.message : 'Could not save route.');
        })
        .finally(() => {
          if (!cancelled) setSaving(false);
        });
    }

    setLoadingJobs(true);
    listMyRideJobs()
      .then((list) => {
        if (!cancelled) {
          setJobs(list.filter((j) => j.status !== 'SETTLED' && j.status !== 'CANCELLED'));
        }
      })
      .catch(() => {
        if (!cancelled) setJobs([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingJobs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sharingApproved, open, routeData, savedRoute, origin, destination, checkpoints]);

  const shareUrl =
    savedRoute && typeof window !== 'undefined'
      ? `${window.location.origin}/routes/${savedRoute.shareCode}`
      : savedRoute
        ? `/routes/${savedRoute.shareCode}`
        : '';

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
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
      setError(err instanceof Error ? err.message : 'Failed to attach route to ride.');
    } finally {
      setAttachingJobRef(null);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={lang === 'bn' ? 'ভাড়া করা গাড়ির সাথে রুট শেয়ার করুন' : 'Share Route with Hired Ride'}
      description={
        lang === 'bn'
          ? 'আপনার চেকপয়েন্টসহ রুটটি ড্রাইভারের সাথে শেয়ার করুন বা রাইড বুক করুন।'
          : 'Send your exact origin, checkpoints, and destination to your hired driver.'
      }
    >
      <div className="space-y-5">
        <p className="rounded-xl border border-line bg-surface-alt p-3 text-sm">
          {lang === 'bn'
            ? 'লিংক যাঁর কাছে থাকবে তিনি আপনার রুট, স্থান ও বিরতিগুলো দেখতে পারবেন। ব্যক্তিগত তথ্য লিখবেন না। ৩০ দিন পরে রুট মুছে যাবে; তার আগে আপনি বা অ্যাডমিন মুছতে পারবেন।'
            : 'Anyone with the link can view your route, place labels and stops. Avoid personal details. The route is deleted after 30 days; you or an admin can delete it sooner.'}
        </p>
        {!sharingApproved && (
          <Button onClick={() => setSharingApproved(true)}>
            {lang === 'bn' ? 'প্রকাশ্য লিংক তৈরি করুন' : 'Create public link'}
          </Button>
        )}

        {saving ? <p className="text-body-sm text-muted">Saving shareable route…</p> : null}

        {error ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-body-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        ) : null}

        {/* Route summary */}
        <div className="rounded-2xl border border-line bg-surface-alt p-3.5 text-body-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-fg">
              {origin.name} → {destination.name}
            </span>
            {savedRoute ? (
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-primary">
                {savedRoute.shareCode}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-muted">
            {checkpoints.length === 0
              ? 'Direct route (no intermediate checkpoints)'
              : `${checkpoints.length} checkpoint${checkpoints.length > 1 ? 's' : ''}: ${checkpoints.map((c) => c.name).join(' · ')}`}
          </p>
        </div>

        {/* 1. Attach to an active Coastline hired ride */}
        <section className="space-y-2.5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
            <Car className="size-4 text-primary" />
            {lang === 'bn' ? 'চলমান রাইডে যুক্ত করুন' : 'Attach to an active hired ride'}
          </h3>

          {loadingJobs ? (
            <p className="text-xs text-muted">Checking your active rides…</p>
          ) : jobs.length === 0 ? (
            <p className="text-xs text-muted">
              {lang === 'bn'
                ? 'কোনো সক্রিয় ভাড়া করা রাইড পাওয়া যায়নি।'
                : 'No active hired rides yet on this account.'}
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
                        {job.vehicleLabel} · {job.providerName}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {job.publicRef} · {job.rideDate} ({job.status})
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={isAttached ? 'secondary' : 'primary'}
                      disabled={!savedRoute || attachingJobRef === job.publicRef || isAttached}
                      onClick={() => handleAttachToRide(job.publicRef)}
                    >
                      {isAttached ? (
                        <>
                          <Check className="mr-1 size-3.5" /> Attached
                        </>
                      ) : attachingJobRef === job.publicRef ? (
                        'Attaching…'
                      ) : (
                        'Attach'
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {savedRoute ? (
            <Link
              href={`/rides?route=${encodeURIComponent(savedRoute.shareCode)}`}
              onClick={onClose}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/15"
            >
              <MapPin className="size-4" />
              {lang === 'bn'
                ? 'এই রুটের জন্য নতুন রাইড ভাড়া করুন'
                : 'Hire a new ride for this route'}
            </Link>
          ) : null}
        </section>

        {/* 2. Share link & Google Maps multi-stop link */}
        {savedRoute ? (
          <section className="space-y-2.5 border-t border-line pt-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
              <Share2 className="size-4 text-primary" />
              {lang === 'bn' ? 'ড্রাইভারের ফোনে লিংক পাঠান' : 'Send to driver’s phone'}
            </h3>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label="Shareable route link"
                className="min-w-0 flex-1 rounded-xl border border-line bg-surface-alt px-3 py-2 font-mono text-xs text-fg"
              />
              <Button size="sm" variant="secondary" onClick={handleCopy}>
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                <span className="ml-1">{copied ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <a
                href={savedRoute.externalNavigationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:opacity-90"
              >
                <Navigation className="size-4" />
                Open in Google Maps
              </a>
              <Link
                href={`/routes/${savedRoute.shareCode}`}
                onClick={onClose}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-alt px-4 py-2.5 text-sm font-medium text-fg transition hover:bg-surface"
              >
                <ExternalLink className="size-4" />
                Open Driver View
              </Link>
            </div>
          </section>
        ) : null}
      </div>
    </Sheet>
  );
}
