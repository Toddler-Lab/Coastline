'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type {
  SharedTourRouteDto,
  TourCheckpointDto,
  TourPlacePoint,
  TourStopCategory,
} from '@coastline/api-contracts';
import { ArrowLeft, Copy, Navigation, Route } from 'lucide-react';
import { useLanguage } from '@/components/patterns/language';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { formatDateTime, localizeDigits } from '@/lib/format';
import { DeleteSharedRouteButton } from './delete-shared-route-button';
import { formatPlannerDistance, formatPlannerDuration } from './planner-format';
import { savePlannerSession } from './planner-session';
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
    href: cp.listingPublicId ? `/listings/${cp.listingPublicId}` : null,
  };
}

export function SharedRouteView({ route }: { route: SharedTourRouteDto }) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const distanceText = formatPlannerDistance(route.distanceMeters, lang);
  const durationText = formatPlannerDuration(route.durationSeconds, lang);

  const originName = lang === 'bn' && route.origin.nameBn ? route.origin.nameBn : route.origin.name;
  const destinationName =
    lang === 'bn' && route.destination.nameBn ? route.destination.nameBn : route.destination.name;
  const defaultTitle = `${route.origin.name} → ${route.destination.name}`;
  const displayTitle =
    lang === 'bn' &&
    route.title === defaultTitle &&
    route.origin.nameBn &&
    route.destination.nameBn
      ? `${route.origin.nameBn} → ${route.destination.nameBn}`
      : route.title;

  const handleCopyToPlanner = () => {
    savePlannerSession({
      activeRegion: inferPlannerRegion(route.origin.latitude, route.origin.longitude),
      origin: placePointToRealMapPlace(route.origin, 'shared-origin', 'Start point'),
      checkpoints: route.checkpoints.map(checkpointToRealMapPlace),
      destination: placePointToRealMapPlace(route.destination, 'shared-destination', 'Destination'),
    });
    router.push('/plan');
  };

  return (
    <Container className="py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/plan"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-body-sm font-medium text-muted transition hover:text-fg"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('Back to Tour Planner', 'ট্যুর প্ল্যানারে ফিরুন')}
        </Link>
        <span className="rounded-full bg-primary-soft px-3 py-1 font-mono text-xs font-semibold text-primary-ink">
          {route.shareCode}
        </span>
      </div>

      <div
        data-testid="shared-route-header-card"
        className="rounded-3xl border border-line bg-surface p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-body-sm font-semibold text-primary-ink">
              <Route className="size-4" aria-hidden="true" />
              {t('Shared Driver & Tour Route', 'শেয়ার করা ড্রাইভার ও ট্যুর রুট')}
            </span>
            <h1 className="mt-1 text-2xl font-semibold text-fg sm:text-3xl">{displayTitle}</h1>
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
              onClick={handleCopyToPlanner}
            >
              <Copy className="size-4" aria-hidden="true" />
              {t('Copy to my planner', 'প্ল্যানারে কপি করুন')}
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
              {t('Public link · expires: ', 'প্রকাশ্য লিংক · মুছে যাবে: ')}
              {formatDateTime(route.expiresAt, lang)}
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

          <div className="rounded-2xl border border-line bg-surface-alt/50 p-4 lg:col-span-5">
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
              <li className="flex items-start gap-2.5 rounded-xl bg-surface p-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success text-xs font-bold text-on-primary">
                  A
                </span>
                <div>
                  <p className="font-medium text-fg">{originName}</p>
                  <p className="text-body-sm text-muted">
                    {t('Start pickup point', 'শুরু পিকআপ পয়েন্ট')}
                  </p>
                </div>
              </li>

              {route.checkpoints.map((cp, index) => {
                const cpName = lang === 'bn' && cp.nameBn ? cp.nameBn : cp.name;
                const cat = CATEGORY_LABELS[cp.category];
                const categoryLabel = cat ? t(cat.en, cat.bn) : cp.category.replace(/_/g, ' ');
                return (
                  <li key={cp.id} className="flex items-start gap-2.5 rounded-xl bg-surface p-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-on-primary">
                      {localizeDigits(index + 1, lang)}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-fg">{cpName}</p>
                      <p className="text-body-sm text-muted">
                        {`${t(`Checkpoint ${index + 1}`, `বিরতি ${localizeDigits(index + 1, lang)}`)} · ${categoryLabel}`}
                      </p>
                    </div>
                  </li>
                );
              })}

              <li className="flex items-start gap-2.5 rounded-xl bg-surface p-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-danger text-xs font-bold text-on-primary">
                  B
                </span>
                <div>
                  <p className="font-medium text-fg">{destinationName}</p>
                  <p className="text-body-sm text-muted">
                    {t('Final destination', 'চূড়ান্ত গন্তব্য')}
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </Container>
  );
}
