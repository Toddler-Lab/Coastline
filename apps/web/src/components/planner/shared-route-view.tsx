'use client';

import { useEffect, useState } from 'react';
import { useNavigate, NavLink } from '@/components/ui/progress-line';
import type {
  RideJobDto,
  SharedTourRouteDto,
  TourCheckpointDto,
  TourPlacePoint,
  TourStopCategory,
} from '@coastline/api-contracts';
import {
  ArrowLeft,
  Car,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Navigation,
  Pencil,
  Route,
  Share2,
  X,
} from 'lucide-react';
import { useLanguage } from '@/components/patterns/language';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { formatDateTime, localizeDigits } from '@/lib/format';
import { attachRouteToRideJob, listMyRideJobs } from '@/lib/rides-api';
import { renameTourRoute } from '@/lib/tour-planner-api';
import { DeleteSharedRouteButton } from './delete-shared-route-button';
import { formatPlannerDistance, formatPlannerDuration } from './planner-format';
import { savePlannerSession, withPlannerReturnQuery } from './planner-session';
import { TourPlannerMap } from './tour-planner-map';
import type { RealMapPlace } from './tour-planner-map-inner';

const CATEGORY_LABELS: Record<TourStopCategory, { en: string; bn: string }> = {
  FOOD: { en: 'Food', bn: 'খাবার' },
  TOURIST_SPOT: { en: 'Tourist Spot', bn: 'দর্শনীয় স্থান' },
  VIEWPOINT: { en: 'Viewpoint', bn: 'ভিউপয়েন্ট' },
  NATURE: { en: 'Nature', bn: 'প্রকৃতি' },
  CULTURE: { en: 'Culture', bn: 'সংস্কৃতি' },
  FACILITY: { en: 'Facility', bn: 'সুবিধা' },
};

const REGION_CENTERS: ReadonlyArray<{ slug: string; latitude: number; longitude: number }> = [
  { slug: 'coxs-bazar', latitude: 21.422, longitude: 91.978 },
  { slug: 'sylhet', latitude: 24.8949, longitude: 91.8687 },
  { slug: 'rangamati', latitude: 22.6533, longitude: 92.1789 },
  { slug: 'bandarban', latitude: 22.1953, longitude: 92.2184 },
  { slug: 'sundarbans', latitude: 22.25, longitude: 89.85 },
];

function inferPlannerRegion(latitude: number, longitude: number): string {
  let bestSlug = 'coxs-bazar';
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (const region of REGION_CENTERS) {
    const dLat = latitude - region.latitude;
    const dLng = longitude - region.longitude;
    const distSq = dLat * dLat + dLng * dLng;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestSlug = region.slug;
    }
  }
  return bestSlug;
}

function placePointToRealMapPlace(
  point: TourPlacePoint,
  fallbackId: string,
  fallbackSubtitle: string,
): RealMapPlace {
  return {
    id: point.placeRef?.trim() || fallbackId,
    name: point.name,
    nameBn: point.nameBn ?? null,
    category: 'TOURIST_SPOT',
    subtitle: point.subtitle?.trim() || fallbackSubtitle,
    latitude: point.latitude,
    longitude: point.longitude,
    sourceName:
      point.source === 'COASTLINE'
        ? 'Coastline'
        : point.source === 'OSM'
          ? 'OpenStreetMap'
          : 'Route',
    listingPublicId: point.listingPublicId ?? null,
    bookHref: point.bookHref ?? null,
  };
}

function checkpointToRealMapPlace(cp: TourCheckpointDto): RealMapPlace {
  return {
    id: cp.id,
    name: cp.name,
    nameBn: cp.nameBn ?? null,
    category: cp.category,
    subtitle: cp.category.replace(/_/g, ' '),
    latitude: cp.latitude,
    longitude: cp.longitude,
    sourceName: cp.sourceName?.trim() || 'Route',
    listingPublicId: cp.listingPublicId ?? null,
    bookHref: cp.bookHref ?? null,
    href: cp.listingPublicId ? `/listings/${cp.listingPublicId}` : null,
  };
}

export function SharedRouteView({ route }: { route: SharedTourRouteDto }) {
  const { lang, t } = useLanguage();
  const nav = useNavigate();
  const distanceText = formatPlannerDistance(route.distanceMeters, lang);
  const durationText = formatPlannerDuration(route.durationSeconds, lang);

  const originName = lang === 'bn' && route.origin.nameBn ? route.origin.nameBn : route.origin.name;
  const destinationName =
    lang === 'bn' && route.destination.nameBn ? route.destination.nameBn : route.destination.name;
  const defaultTitle = `${route.origin.name} → ${route.destination.name}`;

  const [currentTitle, setCurrentTitle] = useState(route.title);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(route.title);
  const [savingTitle, setSavingTitle] = useState(false);
  const [titleError, setTitleError] = useState<string | null>(null);

  const [jobs, setJobs] = useState<RideJobDto[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [jobsError, setJobsError] = useState(false);
  const [attachingJobRef, setAttachingJobRef] = useState<string | null>(null);
  const [attachedJobRef, setAttachedJobRef] = useState<string | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    setCurrentTitle(route.title);
    setTitleDraft(route.title);
  }, [route.title]);

  useEffect(() => {
    if (!route.isOwner) return;
    let cancelled = false;
    setLoadingJobs(true);
    setJobsError(false);
    listMyRideJobs()
      .then((list) => {
        if (!cancelled) {
          setJobs(list.filter((j) => j.status !== 'SETTLED' && j.status !== 'CANCELLED'));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setJobs([]);
          setJobsError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingJobs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [route.isOwner]);

  const displayTitle =
    lang === 'bn' &&
    currentTitle === defaultTitle &&
    route.origin.nameBn &&
    route.destination.nameBn
      ? `${route.origin.nameBn} → ${route.destination.nameBn}`
      : currentTitle;

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/routes/${route.shareCode}`
      : `/routes/${route.shareCode}`;

  const handleCopyToPlanner = () => {
    savePlannerSession({
      activeRegion: inferPlannerRegion(route.origin.latitude, route.origin.longitude),
      origin: placePointToRealMapPlace(route.origin, 'shared-origin', 'Start point'),
      checkpoints: route.checkpoints.map(checkpointToRealMapPlace),
      destination: placePointToRealMapPlace(route.destination, 'shared-destination', 'Destination'),
    });
    nav.push('/plan');
  };

  const handleSaveTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setTitleError(t('Plan title cannot be empty.', 'পরিকল্পনার নাম খালি রাখা যাবে না।'));
      return;
    }
    setSavingTitle(true);
    setTitleError(null);
    try {
      const updated = await renameTourRoute(route.shareCode, trimmed);
      setCurrentTitle(updated.title);
      setTitleDraft(updated.title);
      setEditingTitle(false);
    } catch (err) {
      setTitleError(
        err instanceof Error
          ? err.message
          : t('Could not rename plan.', 'পরিকল্পনার নাম পরিবর্তন করা যায়নি।'),
      );
    } finally {
      setSavingTitle(false);
    }
  };

  const handleAttachToRide = async (jobRef: string) => {
    setAttachingJobRef(jobRef);
    setAttachError(null);
    try {
      await attachRouteToRideJob(jobRef, route.id);
      setAttachedJobRef(jobRef);
    } catch (err) {
      setAttachError(
        err instanceof Error
          ? err.message
          : t('Failed to attach route to ride.', 'রাইডে রুট যুক্ত করা যায়নি।'),
      );
    } finally {
      setAttachingJobRef(null);
    }
  };

  const handleCopyShareLink = async () => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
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

  const originBookHref =
    route.isOwner && route.origin.bookHref
      ? withPlannerReturnQuery(route.origin.bookHref, route.shareCode)
      : null;
  const destinationBookHref =
    route.isOwner && route.destination.bookHref
      ? withPlannerReturnQuery(route.destination.bookHref, route.shareCode)
      : null;

  const linkedRequests = route.isOwner ? (route.linkedRides?.rideRequests ?? []) : [];
  const linkedJobs = route.isOwner ? (route.linkedRides?.rideJobs ?? []) : [];

  return (
    <Container className="py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <NavLink
            href="/plan"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-body-sm font-medium text-muted transition hover:text-fg"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t('Back to Tour Planner', 'ট্যুর প্ল্যানারে ফিরুন')}
          </NavLink>
          {route.isOwner && (
            <NavLink
              href="/trips?tab=plans"
              className="inline-flex min-h-11 items-center rounded-xl px-2 text-body-sm font-medium text-primary hover:underline"
            >
              {t('All plans', 'সব পরিকল্পনা')}
            </NavLink>
          )}
        </div>
        <span className="rounded-full bg-primary-soft px-3 py-1 font-mono text-xs font-semibold text-primary-ink">
          {route.shareCode}
        </span>
      </div>

      <div
        data-testid="shared-route-header-card"
        className="rounded-3xl border border-line bg-surface p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 text-body-sm font-semibold text-primary-ink">
              <Route className="size-4" aria-hidden="true" />
              {route.isOwner
                ? t('Confirmed Tour Plan', 'নিশ্চিত ভ্রমণ পরিকল্পনা')
                : t('Shared Driver & Tour Route', 'শেয়ার করা ড্রাইভার ও ট্যুর রুট')}
            </span>

            {editingTitle && route.canEdit ? (
              <form onSubmit={handleSaveTitle} className="mt-2 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={120}
                    aria-label={t('Plan title', 'পরিকল্পনার নাম')}
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface-alt px-3 py-2 text-base font-semibold text-fg focus:border-primary focus:outline-none"
                  />
                  <Button type="submit" size="sm" className="min-h-11" disabled={savingTitle}>
                    {savingTitle ? t('Saving…', 'সংরক্ষণ হচ্ছে…') : t('Save', 'সংরক্ষণ')}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTitle(false);
                      setTitleDraft(currentTitle);
                      setTitleError(null);
                    }}
                    aria-label={t('Cancel rename', 'নাম পরিবর্তন বাতিল')}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-surface-alt text-muted hover:text-fg"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
                {titleError && (
                  <p role="alert" className="text-body-sm text-danger">
                    {titleError}
                  </p>
                )}
              </form>
            ) : (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold text-fg sm:text-3xl">{displayTitle}</h1>
                {route.canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setTitleDraft(currentTitle);
                      setTitleError(null);
                      setEditingTitle(true);
                    }}
                    aria-label={t('Rename plan', 'পরিকল্পনার নাম বদলান')}
                    className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-line bg-surface-alt px-2.5 text-xs font-semibold text-muted hover:text-fg"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    <span>{t('Rename', 'নাম বদলান')}</span>
                  </button>
                )}
              </div>
            )}

            {distanceText || durationText ? (
              <p className="mt-1 text-body-sm text-muted">
                {distanceText ?? ''}
                {distanceText && durationText ? ' · ' : ''}
                {durationText
                  ? t(`~${durationText} drive`, `আনুমানিক ${durationText} ড্রাইভ`)
                  : ''}
              </p>
            ) : route.isDemoGeometry ? (
              <p className="mt-1 text-body-sm text-warn">
                {t(
                  'Preview geometry (open Google Maps below for turn-by-turn road navigation).',
                  'প্রিভিউ রুট (টার্ন-বাই-টার্ন নেভিগেশনের জন্য নিচে Google Maps খুলুন)।',
                )}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 shrink-0"
              pending={nav.pending}
              onClick={handleCopyToPlanner}
            >
              <Copy className="size-4" aria-hidden="true" />
              {route.isOwner
                ? t('Edit as new plan', 'নতুন পরিকল্পনা হিসেবে সম্পাদনা')
                : t('Copy to my planner', 'প্ল্যানারে কপি করুন')}
            </Button>

            <a
              href={route.externalNavigationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary shadow-sm transition hover:opacity-90"
            >
              <Navigation className="size-4" aria-hidden="true" />
              {t('Open in Google Maps', 'Google Maps-এ খুলুন')}
            </a>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-alt px-4 py-3">
          <div className="space-y-1 text-body-sm text-muted">
            <p>
              {route.expiresAt
                ? `${t('Public link · expires: ', 'প্রকাশ্য লিংক · মুছে যাবে: ')}${formatDateTime(route.expiresAt, lang)}`
                : t(
                    'Saved plan · shareable driver link',
                    'সংরক্ষিত পরিকল্পনা · ড্রাইভারের জন্য শেয়ারযোগ্য লিংক',
                  )}
            </p>
            <p>{route.attribution}</p>
          </div>
          {route.canDelete && (
            <div className="[&>div]:mb-0">
              <DeleteSharedRouteButton shareCode={route.shareCode} />
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-[380px] overflow-hidden rounded-2xl border border-line sm:h-[440px] lg:col-span-7">
            <TourPlannerMap
              origin={{
                id: route.origin.placeRef?.trim() || 'origin',
                name: originName,
                nameBn: route.origin.nameBn,
                category: 'TOURIST_SPOT',
                subtitle: t('Start point', 'শুরু বিন্দু'),
                latitude: route.origin.latitude,
                longitude: route.origin.longitude,
                sourceName: t('Route', 'রুট'),
              }}
              checkpoints={route.checkpoints.map((cp) => {
                const cat = CATEGORY_LABELS[cp.category];
                return {
                  id: cp.id,
                  name: lang === 'bn' && cp.nameBn ? cp.nameBn : cp.name,
                  nameBn: cp.nameBn,
                  category: cp.category,
                  subtitle: cat ? t(cat.en, cat.bn) : cp.category.replace(/_/g, ' '),
                  latitude: cp.latitude,
                  longitude: cp.longitude,
                  sourceName: cp.sourceName,
                };
              })}
              destination={{
                id: route.destination.placeRef?.trim() || 'destination',
                name: destinationName,
                nameBn: route.destination.nameBn,
                category: 'TOURIST_SPOT',
                subtitle: t('Destination', 'গন্তব্য'),
                latitude: route.destination.latitude,
                longitude: route.destination.longitude,
                sourceName: t('Route', 'রুট'),
              }}
              geometry={route.geometry}
              isDemoGeometry={route.isDemoGeometry}
              readOnly
            />
          </div>

          <div className="space-y-4 lg:col-span-5">
            <section className="rounded-2xl border border-line bg-surface-alt/50 p-4">
              <h2 className="text-sm font-semibold text-fg">
                {t(
                  `Ordered Stops (${route.checkpoints.length + 2})`,
                  `নির্ধারিত বিরতিসমূহ (${localizeDigits(route.checkpoints.length + 2, lang)})`,
                )}
              </h2>
              <ol
                aria-label={t('Ordered Stops', 'নির্ধারিত বিরতিসমূহ')}
                className="mt-3 space-y-2.5 text-sm"
              >
                <li className="flex items-center justify-between gap-2.5 rounded-xl bg-surface p-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success text-xs font-bold text-on-primary">
                      A
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-fg">{originName}</p>
                      <p className="text-body-sm text-muted">
                        {t('Start pickup point', 'শুরু পিকআপ পয়েন্ট')}
                      </p>
                    </div>
                  </div>
                  {originBookHref && (
                    <NavLink
                      href={originBookHref}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-line bg-surface-alt px-3 text-body-sm font-semibold text-primary hover:bg-primary-soft"
                    >
                      <span>{t('Book', 'বুক করুন')}</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </NavLink>
                  )}
                </li>

                {route.checkpoints.map((cp, index) => {
                  const cpName = lang === 'bn' && cp.nameBn ? cp.nameBn : cp.name;
                  const cat = CATEGORY_LABELS[cp.category];
                  const categoryLabel = cat ? t(cat.en, cat.bn) : cp.category.replace(/_/g, ' ');
                  const cpBookHref =
                    route.isOwner && cp.bookHref
                      ? withPlannerReturnQuery(cp.bookHref, route.shareCode)
                      : null;

                  return (
                    <li
                      key={cp.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl bg-surface p-3"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-on-primary">
                          {localizeDigits(index + 1, lang)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-fg">{cpName}</p>
                          <p className="text-body-sm text-muted">
                            {`${t(`Checkpoint ${index + 1}`, `বিরতি ${localizeDigits(index + 1, lang)}`)} · ${categoryLabel}`}
                          </p>
                        </div>
                      </div>
                      {cpBookHref && (
                        <NavLink
                          href={cpBookHref}
                          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-line bg-surface-alt px-3 text-body-sm font-semibold text-primary hover:bg-primary-soft"
                        >
                          <span>{t('Book', 'বুক করুন')}</span>
                          <ExternalLink className="size-3.5" aria-hidden="true" />
                        </NavLink>
                      )}
                    </li>
                  );
                })}

                <li className="flex items-center justify-between gap-2.5 rounded-xl bg-surface p-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-danger text-xs font-bold text-on-primary">
                      B
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-fg">{destinationName}</p>
                      <p className="text-body-sm text-muted">
                        {t('Final destination', 'চূড়ান্ত গন্তব্য')}
                      </p>
                    </div>
                  </div>
                  {destinationBookHref && (
                    <NavLink
                      href={destinationBookHref}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-line bg-surface-alt px-3 text-body-sm font-semibold text-primary hover:bg-primary-soft"
                    >
                      <span>{t('Book', 'বুক করুন')}</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </NavLink>
                  )}
                </li>
              </ol>
            </section>

            {route.isOwner && (
              <section
                data-testid="plan-driver-hub"
                className="space-y-4 rounded-2xl border border-line bg-surface-alt/50 p-4"
              >
                <div className="space-y-2.5">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
                    <Car className="size-4 text-primary" aria-hidden="true" />
                    {t('Hired Ride & Driver Share', 'রাইড ভাড়া ও ড্রাইভার শেয়ার')}
                  </h2>

                  <NavLink
                    href={`/search?type=rides&route=${encodeURIComponent(route.shareCode)}`}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:opacity-90"
                  >
                    <MapPin className="size-4" aria-hidden="true" />
                    {t('Create Ride Hire Post', 'রাইড ভাড়ার পোস্ট তৈরি করুন')}
                  </NavLink>
                </div>

                {(linkedRequests.length > 0 || linkedJobs.length > 0) && (
                  <div className="space-y-2 border-t border-line pt-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                      {t('Linked Rides', 'যুক্ত রাইডসমূহ')}
                    </h3>
                    <ul className="space-y-2">
                      {linkedRequests.map((req) => (
                        <li key={req.id}>
                          <NavLink
                            href="/trips?tab=requests"
                            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface p-2.5 text-body-sm hover:border-primary"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-fg">
                                {req.publicRef} · {req.vehicleType}
                              </p>
                              <p className="text-xs text-muted">
                                {req.rideDate} · {localizeDigits(req.bidCount, lang)}{' '}
                                {t('bids', 'বিড')}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary-ink">
                              {req.status}
                            </span>
                          </NavLink>
                        </li>
                      ))}
                      {linkedJobs.map((job) => (
                        <li key={job.id}>
                          <NavLink
                            href={`/trips/${encodeURIComponent(job.publicRef)}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface p-2.5 text-body-sm hover:border-primary"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-fg">
                                {job.vehicleLabel} · {job.providerName}
                              </p>
                              <p className="text-xs text-muted">
                                {job.publicRef} · {job.rideDate}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-surface-alt px-2 py-0.5 text-xs font-semibold text-fg">
                              {job.status}
                            </span>
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-2 border-t border-line pt-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                    {t('Attach to an active hired ride', 'চলমান ভাড়া করা রাইডে যুক্ত করুন')}
                  </h3>
                  {attachError && (
                    <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-body-sm text-danger">
                      {attachError}
                    </p>
                  )}
                  {loadingJobs ? (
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
                              disabled={attachingJobRef === job.publicRef || isAttached}
                              onClick={() => void handleAttachToRide(job.publicRef)}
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
                </div>

                <div className="space-y-2 border-t border-line pt-3">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                    <Share2 className="size-3.5 text-primary" aria-hidden="true" />
                    {t('Send to driver’s phone', 'ড্রাইভারের ফোনে লিংক পাঠান')}
                  </h3>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      aria-label={t('Shareable route link', 'শেয়ার করার রুট লিংক')}
                      className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 py-2 font-mono text-body-sm text-fg"
                    />
                    <Button
                      size="sm"
                      className="min-h-11"
                      variant="secondary"
                      onClick={() => void handleCopyShareLink()}
                    >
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
                  {copyError && (
                    <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-body-sm text-danger">
                      {copyError}
                    </p>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </Container>
  );
}
