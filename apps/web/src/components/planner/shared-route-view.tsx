'use client';

import Link from 'next/link';
import { DeleteSharedRouteButton } from './delete-shared-route-button';
import { formatDateTime } from '@/lib/format';
import { useLanguage } from '@/components/patterns/language';
import type { SharedTourRouteDto } from '@coastline/api-contracts';
import { ArrowLeft, Navigation, Route } from 'lucide-react';
import { TourPlannerMap } from './tour-planner-map';

function formatDistance(meters: number | null): string | null {
  if (meters === null) return null;
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDuration(seconds: number | null): string | null {
  if (seconds === null) return null;
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export function SharedRouteView({ route }: { route: SharedTourRouteDto }) {
  const { lang } = useLanguage();
  const distanceText = formatDistance(route.distanceMeters);
  const durationText = formatDuration(route.durationSeconds);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/planner"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-fg"
        >
          <ArrowLeft className="size-4" />
          Back to Tour Planner
        </Link>
        <span className="rounded-full bg-primary/15 px-3 py-1 font-mono text-xs font-semibold text-primary">
          {route.shareCode}
        </span>
      </div>

      <p className="mb-4 text-sm text-muted">
        {lang === 'bn' ? 'প্রকাশ্য লিংক · মুছে যাবে: ' : 'Public link · expires: '}
        {formatDateTime(route.expiresAt, lang)}
      </p>
      <p className="mb-3 text-xs text-muted">{route.attribution}</p>
      {route.canDelete && <DeleteSharedRouteButton shareCode={route.shareCode} />}
      <div className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Route className="size-3.5" />
              Shared Driver &amp; Tour Route
            </span>
            <h1 className="mt-1 font-serif text-2xl font-semibold text-fg sm:text-3xl">
              {route.title}
            </h1>
            {distanceText || durationText ? (
              <p className="mt-1 text-sm text-muted">
                {distanceText ?? ''}
                {distanceText && durationText ? ' · ' : ''}
                {durationText ? `~${durationText} drive` : ''}
              </p>
            ) : route.isDemoGeometry ? (
              <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                Preview geometry (open Google Maps below for turn-by-turn road navigation).
              </p>
            ) : null}
          </div>

          <a
            href={route.externalNavigationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary shadow-sm transition hover:opacity-90"
          >
            <Navigation className="size-4" />
            Open in Google Maps
          </a>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-[380px] overflow-hidden rounded-2xl border border-line sm:h-[440px] lg:col-span-7">
            <TourPlannerMap
              origin={{
                id: 'origin',
                name: route.origin.name,
                category: 'TOURIST_SPOT',
                subtitle: 'Start point',
                latitude: route.origin.latitude,
                longitude: route.origin.longitude,
                sourceName: 'Route',
              }}
              checkpoints={route.checkpoints.map((cp) => ({
                id: cp.id,
                name: cp.name,
                category: cp.category,
                subtitle: cp.category,
                latitude: cp.latitude,
                longitude: cp.longitude,
                sourceName: cp.sourceName,
              }))}
              destination={{
                id: 'destination',
                name: route.destination.name,
                category: 'TOURIST_SPOT',
                subtitle: 'Destination',
                latitude: route.destination.latitude,
                longitude: route.destination.longitude,
                sourceName: 'Route',
              }}
              geometry={route.geometry}
              isDemoGeometry={route.isDemoGeometry}
              readOnly
            />
          </div>

          <div className="rounded-2xl border border-line bg-surface-alt/50 p-4 lg:col-span-5">
            <h2 className="text-sm font-semibold text-fg">
              Ordered Stops ({route.checkpoints.length + 2})
            </h2>
            <ol className="mt-3 space-y-2.5 text-sm">
              <li className="flex items-start gap-2.5 rounded-xl bg-surface p-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#16a34a] text-xs font-bold text-white">
                  A
                </span>
                <div>
                  <p className="font-medium text-fg">{route.origin.name}</p>
                  <p className="text-xs text-muted">Start pickup point</p>
                </div>
              </li>

              {route.checkpoints.map((cp, index) => (
                <li key={cp.id} className="flex items-start gap-2.5 rounded-xl bg-surface p-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#0284c7] text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-fg">{cp.name}</p>
                    <p className="text-xs text-muted">
                      Checkpoint {index + 1} · {cp.category.replace('_', ' ')}
                    </p>
                  </div>
                </li>
              ))}

              <li className="flex items-start gap-2.5 rounded-xl bg-surface p-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#e11d48] text-xs font-bold text-white">
                  B
                </span>
                <div>
                  <p className="font-medium text-fg">{route.destination.name}</p>
                  <p className="text-xs text-muted">Final destination</p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
