'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type {
  ComputeTourRouteResponse,
  PlannerCatalogResponse,
  TourCheckpointDto,
  TourPlacePoint,
  TourStopCandidateDto,
  TourStopCategory,
} from '@coastline/api-contracts';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Car,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  Flag,
  MapPin,
  Plus,
  Route,
  Search,
  Sparkles,
  Trash2,
  Trees,
  Utensils,
  X,
} from 'lucide-react';
import { useLanguage } from '@/components/patterns/language';
import { Button } from '@/components/ui/button';
import { computeTourRoute, geocodeTourPlaces } from '@/lib/tour-planner-api';
import { buildGuideRouteContext } from './guide-route-context';
import { PLANNER_GUIDE_PANEL_ID, PlannerGuidePanel } from './planner-guide-panel';
import { ShareRouteSheet } from './share-route-sheet';
import { TourPlannerMap } from './tour-planner-map';
import type { RealMapPlace } from './tour-planner-map-inner';

const ROUTE_STOP_FILTERS: Array<{
  key: 'ALL' | TourStopCategory;
  labelEn: string;
  labelBn: string;
}> = [
  { key: 'ALL', labelEn: 'All Stops', labelBn: 'সব জায়গা' },
  { key: 'FOOD', labelEn: 'Food & Cafes', labelBn: 'খাবার ও ক্যাফে' },
  { key: 'TOURIST_SPOT', labelEn: 'Tourist Spots', labelBn: 'দর্শনীয় স্থান' },
  { key: 'NATURE', labelEn: 'Parks & Nature', labelBn: 'পার্ক ও প্রকৃতি' },
];

const REGION_FALLBACKS = [
  {
    slug: 'coxs-bazar',
    name: "Cox's Bazar",
    nameBn: 'কক্সবাজার',
    latitude: 21.422,
    longitude: 91.978,
    mapZoom: 13.2,
  },
  {
    slug: 'sylhet',
    name: 'Sylhet',
    nameBn: 'সিলেট',
    latitude: 24.8949,
    longitude: 91.8687,
    mapZoom: 12.5,
  },
  {
    slug: 'rangamati',
    name: 'Rangamati',
    nameBn: 'রাঙামাটি',
    latitude: 22.6533,
    longitude: 92.1789,
    mapZoom: 12.8,
  },
];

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

function toPlacePoint(place: RealMapPlace): TourPlacePoint {
  return {
    name: place.name,
    nameBn: place.nameBn ?? null,
    subtitle: place.subtitle,
    latitude: place.latitude,
    longitude: place.longitude,
    placeRef: place.id,
    source: place.sourceName === 'Coastline' ? 'COASTLINE' : 'OSM',
  };
}

function toCheckpointDto(place: RealMapPlace): TourCheckpointDto {
  return {
    id: place.id,
    name: place.name,
    nameBn: place.nameBn ?? null,
    category: place.category,
    kind: place.listingPublicId ? 'COASTLINE_LISTING' : 'GENERAL_PLACE',
    latitude: place.latitude,
    longitude: place.longitude,
    sourceName: place.sourceName,
    attribution:
      place.sourceName === 'Coastline' ? 'Listed on Coastline' : '© OpenStreetMap contributors',
    listingPublicId: place.listingPublicId ?? null,
  };
}

function candidateToRealPlace(cand: TourStopCandidateDto): RealMapPlace {
  return {
    id: cand.candidateId,
    name: cand.name,
    nameBn: cand.nameBn ?? null,
    category: cand.category,
    subtitle: `${cand.category.replace('_', ' ')} · ${cand.source.name}`,
    latitude: cand.latitude,
    longitude: cand.longitude,
    sourceName: cand.source.name,
    href: cand.source.url,
    listingPublicId: cand.listingPublicId,
  };
}

function CategoryIcon({ category }: { category: TourStopCategory }) {
  switch (category) {
    case 'FOOD':
      return <Utensils className="size-3.5 text-warn" aria-hidden />;
    case 'NATURE':
      return <Trees className="size-3.5 text-success" aria-hidden />;
    default:
      return <Compass className="size-3.5 text-primary" aria-hidden />;
  }
}

export function TourPlannerStudio({ initialCatalog }: { initialCatalog: PlannerCatalogResponse }) {
  const { lang } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const guideOpen = searchParams.get('panel') === 'guide';

  const setGuideOpen = useCallback(
    (next: boolean) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next) params.set('panel', 'guide');
      else params.delete('panel');
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const regions = useMemo(
    () => (initialCatalog.destinations.length > 0 ? initialCatalog.destinations : REGION_FALLBACKS),
    [initialCatalog.destinations],
  );

  const [activeRegion, setActiveRegion] = useState<string>(regions[0]?.slug ?? 'coxs-bazar');
  const [flyToTarget, setFlyToTarget] = useState<{
    latitude: number;
    longitude: number;
    zoom: number;
    nonce: number;
  } | null>(() => {
    const first = regions[0];
    return first
      ? {
          latitude: first.latitude,
          longitude: first.longitude,
          zoom: Math.max(12.5, first.mapZoom),
          nonce: 0,
        }
      : null;
  });

  // Tourist's chosen route points (strictly from real map clicks or real map search)
  const [origin, setOrigin] = useState<RealMapPlace | null>(null);
  const [checkpoints, setCheckpoints] = useState<RealMapPlace[]>([]);
  const [destination, setDestination] = useState<RealMapPlace | null>(null);

  // Currently clicked real place on the map (for the floating Action Card)
  const [activePlace, setActivePlace] = useState<RealMapPlace | null>(null);

  // Real place search bar
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState<RealMapPlace[]>([]);
  const [searching, setSearching] = useState(false);

  // Computed road route & real along-the-way stops
  const routeVersion = useRef(0);
  const [routeData, setRouteData] = useState<ComputeTourRouteResponse | null>(null);
  const [mapDiscoveredStops, setMapDiscoveredStops] = useState<TourStopCandidateDto[]>([]);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [stopFilter, setStopFilter] = useState<'ALL' | TourStopCategory>('ALL');
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  // Stable references: the share sheet resets its approval and saved link whenever these change,
  // so rebuilding them on every render would cancel an approved save mid-request.
  const shareOrigin = useMemo(() => (origin ? toPlacePoint(origin) : null), [origin]);
  const shareDestination = useMemo(
    () => (destination ? toPlacePoint(destination) : null),
    [destination],
  );
  const shareCheckpoints = useMemo(() => checkpoints.map(toCheckpointDto), [checkpoints]);

  const guideRoute = useMemo(
    () =>
      buildGuideRouteContext({
        origin,
        checkpoints,
        destination,
        catalog: initialCatalog.places,
        routeData,
      }),
    [origin, checkpoints, destination, initialCatalog.places, routeData],
  );

  // Match a clicked real map place to an active Coastline spot/listing if names match
  const enrichWithCoastlineMatch = useCallback(
    (place: RealMapPlace): RealMapPlace => {
      const needle = place.name.trim().toLowerCase();
      const matched = initialCatalog.places.find(
        (p) =>
          p.name.trim().toLowerCase() === needle ||
          p.name.trim().toLowerCase().includes(needle) ||
          needle.includes(p.name.trim().toLowerCase()),
      );
      if (!matched) return place;
      return {
        ...place,
        href: matched.href,
        listingPublicId: matched.listingPublicId,
      };
    },
    [initialCatalog.places],
  );

  // Debounced local-only Coastline and fixture place search
  useEffect(() => {
    const q = searchText.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(() => {
      geocodeTourPlaces(q)
        .then((pts) => {
          setSearchResults(
            pts.map((pt, idx) =>
              enrichWithCoastlineMatch({
                id:
                  pt.placeRef ??
                  `search:${idx}:${pt.latitude.toFixed(4)},${pt.longitude.toFixed(4)}`,
                name: pt.name,
                nameBn: pt.nameBn ?? null,
                category: 'TOURIST_SPOT',
                subtitle: pt.subtitle ?? 'Bangladesh',
                latitude: pt.latitude,
                longitude: pt.longitude,
                sourceName: pt.source === 'COASTLINE' ? 'Coastline' : 'OpenStreetMap',
              }),
            ),
          );
        })
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false));
    }, 280);

    return () => clearTimeout(timer);
  }, [searchText, enrichWithCoastlineMatch]);

  // Compute real OSRM road route whenever Start (A) and Destination (B) are both set
  const refreshRoute = useCallback(async () => {
    const version = ++routeVersion.current;
    if (!origin || !destination) {
      setRouteData(null);
      setRouteError(null);
      return;
    }

    setLoadingRoute(true);
    setRouteError(null);
    try {
      const res = await computeTourRoute({
        origin: toPlacePoint(origin),
        destination: toPlacePoint(destination),
        checkpoints: checkpoints.map(toCheckpointDto),
      });
      if (version === routeVersion.current) setRouteData(res);
    } catch (err) {
      if (version === routeVersion.current)
        setRouteError(
          err instanceof Error ? err.message : 'Unable to compute road route right now.',
        );
    } finally {
      if (version === routeVersion.current) setLoadingRoute(false);
    }
  }, [origin, destination, checkpoints]);

  useEffect(() => {
    if (!origin || !destination) {
      routeVersion.current += 1;
      setRouteData(null);
      setMapDiscoveredStops([]);
      setRouteError(null);
      setLoadingRoute(false);
      return;
    }
    const timer = setTimeout(() => {
      void refreshRoute();
    }, 150);
    return () => clearTimeout(timer);
  }, [origin, destination, refreshRoute]);

  const handleFlyRegion = (region: (typeof regions)[number]) => {
    setActiveRegion(region.slug);
    setFlyToTarget({
      latitude: region.latitude,
      longitude: region.longitude,
      zoom: Math.max(12.5, region.mapZoom),
      nonce: Date.now(),
    });
  };

  const handleMapPlaceClick = useCallback(
    (place: RealMapPlace) => {
      setActivePlace(enrichWithCoastlineMatch(place));
    },
    [enrichWithCoastlineMatch],
  );

  const handleSetOrigin = (place: RealMapPlace) => {
    setOrigin(place);
    setCheckpoints((prev) => prev.filter((c) => c.id !== place.id));
    if (destination?.id === place.id) setDestination(null);
    setActivePlace(null);
  };

  const handleSetDestination = (place: RealMapPlace) => {
    setDestination(place);
    setCheckpoints((prev) => prev.filter((c) => c.id !== place.id));
    if (origin?.id === place.id) setOrigin(null);
    setActivePlace(null);
  };

  const handleAddCheckpoint = (place: RealMapPlace) => {
    // Smart default: if Start isn't set yet, set as Start; else if End isn't set, set as Destination; else add intermediate checkpoint
    if (!origin) {
      handleSetOrigin(place);
      return;
    }
    if (!destination && origin.id !== place.id) {
      handleSetDestination(place);
      return;
    }
    if (
      origin.id === place.id ||
      destination?.id === place.id ||
      checkpoints.some((c) => c.id === place.id) ||
      checkpoints.length >= 10
    ) {
      setActivePlace(null);
      return;
    }
    setCheckpoints((prev) => [...prev, place]);
    setActivePlace(null);
  };

  const moveCheckpoint = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= checkpoints.length) return;
    setCheckpoints((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      if (item) next.splice(target, 0, item);
      return next;
    });
  };

  const swapEndpoints = () => {
    setOrigin(destination);
    setDestination(origin);
    setCheckpoints((prev) => [...prev].reverse());
  };

  const clearRoute = () => {
    setOrigin(null);
    setCheckpoints([]);
    setDestination(null);
    setRouteData(null);
    setMapDiscoveredStops([]);
    setActivePlace(null);
  };

  const selectedIds = useMemo(() => {
    const s = new Set<string>();
    if (origin) s.add(origin.id);
    if (destination) s.add(destination.id);
    for (const cp of checkpoints) s.add(cp.id);
    return s;
  }, [origin, destination, checkpoints]);

  const selectedNames = useMemo(() => {
    const s = new Set<string>();
    if (origin) s.add(origin.name.trim().toLowerCase());
    if (destination) s.add(destination.name.trim().toLowerCase());
    for (const cp of checkpoints) s.add(cp.name.trim().toLowerCase());
    return s;
  }, [origin, destination, checkpoints]);

  // Merge real OpenStreetMap vector-map POIs + backend route candidates (deduped, map places first)
  const alongRouteStops = useMemo(() => {
    if (!routeData || !origin || !destination) return [];
    const merged: TourStopCandidateDto[] = [];
    const seen = new Set<string>();

    const addUnique = (c: TourStopCandidateDto) => {
      const norm = c.name.trim().toLowerCase();
      if (selectedIds.has(c.candidateId) || selectedNames.has(norm)) return;
      if (seen.has(norm)) return;
      seen.add(norm);
      merged.push(c);
    };

    // Prioritize real OpenStreetMap places discovered directly on the vector map, plus Coastline/backend places
    for (const c of mapDiscoveredStops) addUnique(c);
    for (const c of routeData.candidates) addUnique(c);

    merged.sort(
      (a, b) =>
        (a.distanceFromRouteMeters ?? Infinity) - (b.distanceFromRouteMeters ?? Infinity) ||
        a.routeProgress - b.routeProgress,
    );

    return merged.filter((c) => stopFilter === 'ALL' || c.category === stopFilter);
  }, [routeData, mapDiscoveredStops, origin, destination, selectedIds, selectedNames, stopFilter]);

  const distanceText = formatDistance(routeData?.distanceMeters ?? null);
  const durationText = formatDuration(routeData?.durationSeconds ?? null);

  return (
    <div className="relative h-[calc(100dvh-7rem)] min-h-[560px] w-full overflow-hidden bg-bg text-fg">
      {/* Full-Bleed Interactive Vector Map */}
      <div className={`absolute inset-y-0 left-0 right-0 ${guideOpen ? 'lg:right-[396px]' : ''}`}>
        <TourPlannerMap
          origin={origin}
          checkpoints={checkpoints}
          destination={destination}
          activePlace={activePlace}
          geometry={routeData?.geometry ?? null}
          isDemoGeometry={routeData?.isDemoGeometry ?? true}
          flyToTarget={flyToTarget}
          onClickMapPlace={handleMapPlaceClick}
          onDiscoverMapPlaces={setMapDiscoveredStops}
        />
      </div>

      {/* Top Floating Region & Action Pills (single row, offset right of the left floating stack on desktop) */}
      <div
        className={`pointer-events-none absolute left-4 right-14 top-4 z-20 hidden items-center justify-between gap-2 lg:left-[392px] lg:flex ${guideOpen ? 'lg:right-[412px]' : ''}`}
      >
        <div
          role="tablist"
          aria-label="Jump map to region"
          className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-line bg-surface/88 p-1 shadow-xl backdrop-blur-xl"
        >
          {regions.map((region) => {
            const active = activeRegion === region.slug;
            return (
              <button
                key={region.slug}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => handleFlyRegion(region)}
                className={`inline-flex h-8 shrink-0 items-center rounded-full px-2.5 text-[11px] font-semibold transition ${
                  active ? 'bg-primary text-on-primary shadow-sm' : 'text-muted hover:text-fg'
                }`}
              >
                {lang === 'bn' && region.nameBn ? region.nameBn : region.name}
              </button>
            );
          })}
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <Button
            variant="primary"
            size="sm"
            disabled={!origin || !destination || !routeData}
            onClick={() => setShareOpen(true)}
            className="h-9 shrink-0 rounded-full px-3.5 shadow-xl"
          >
            <Car className="mr-1.5 size-3.5" aria-hidden />
            {lang === 'bn' ? 'হায়ার করা গাড়িতে শেয়ার করুন' : 'Share with Hired Ride'}
          </Button>
        </div>
      </div>

      {/* Left Floating Glass Stack: Search -> Your Route -> Real Places Along This Route */}
      <aside className="pointer-events-none absolute bottom-4 left-4 top-4 z-20 flex w-[calc(100%-4.5rem)] max-w-[364px] flex-col gap-2.5 sm:w-[364px]">
        {/* 1. Floating Search & Title Pill (higher z-index so dropdown always floats above Your Route) */}
        <div className="pointer-events-auto relative z-30 shrink-0 rounded-2xl border border-line bg-surface/92 p-3 shadow-2xl backdrop-blur-xl">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                <Route className="size-4" aria-hidden />
              </span>
              <h1 className="truncate text-sm font-bold leading-tight text-fg">
                {lang === 'bn' ? 'কোস্টলাইন ট্যুর প্ল্যানার' : 'Coastline Tour Planner'}
              </h1>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setGuideOpen(!guideOpen)}
                aria-expanded={guideOpen}
                aria-controls={PLANNER_GUIDE_PANEL_ID}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface-alt/80 px-2.5 text-xs font-semibold text-fg transition hover:border-primary/50"
              >
                <Sparkles className="size-3.5 text-primary" aria-hidden />
                {lang === 'bn' ? 'গাইড' : 'Guide'}
              </button>
              <button
                type="button"
                onClick={() => setPanelCollapsed((prev) => !prev)}
                aria-label={panelCollapsed ? 'Expand route panel' : 'Collapse route panel'}
                aria-expanded={!panelCollapsed}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-alt/80 text-muted transition hover:text-fg"
              >
                {panelCollapsed ? (
                  <ChevronDown className="size-4" aria-hidden />
                ) : (
                  <ChevronUp className="size-4" aria-hidden />
                )}
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'ম্যাপে যেকোনো জায়গা বা রেস্তোরাঁ খুঁজুন...'
                  : 'Search any real place, beach, or restaurant...'
              }
              aria-label="Search real map places"
              className="w-full rounded-xl border border-line bg-surface-alt/80 py-2 pl-9 pr-3 text-xs text-fg placeholder:text-muted focus:border-primary focus:outline-none"
            />
          </div>

          {searchText.trim().length >= 2 && (searching || searchResults.length > 0) ? (
            <ul className="absolute left-3 right-3 z-40 mt-1.5 max-h-60 overflow-auto rounded-2xl border border-line bg-surface/95 p-1.5 shadow-2xl backdrop-blur-xl">
              {searching && searchResults.length === 0 ? (
                <li className="px-3 py-2 text-xs text-muted">Searching real map…</li>
              ) : (
                searchResults.map((item, idx) => (
                  <li key={`${item.id}:${idx}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePlace(item);
                        setFlyToTarget({
                          latitude: item.latitude,
                          longitude: item.longitude,
                          zoom: 15,
                          nonce: Date.now(),
                        });
                        setSearchText('');
                        setSearchResults([]);
                      }}
                      className="flex w-full flex-col rounded-xl px-3 py-2 text-left transition hover:bg-surface-alt"
                    >
                      <span className="text-xs font-semibold text-fg">{item.name}</span>
                      <span className="truncate text-[11px] text-muted">{item.subtitle}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          ) : null}

          {/* Compact mobile region chips + Share button */}
          {!panelCollapsed ? (
            <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
              {regions.map((region) => {
                const active = activeRegion === region.slug;
                return (
                  <button
                    key={region.slug}
                    type="button"
                    onClick={() => handleFlyRegion(region)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-line bg-surface-alt text-muted'
                    }`}
                  >
                    {lang === 'bn' && region.nameBn ? region.nameBn : region.name}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* 2. Floating Route Timeline Card (A -> Checkpoints -> B) */}
        {!panelCollapsed ? (
          <div className="pointer-events-auto relative z-10 shrink-0 rounded-2xl border border-line bg-surface/90 p-3.5 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                {lang === 'bn' ? 'আপনার রুট' : 'Your Route'}
              </h2>
              <div className="flex items-center gap-2">
                {origin && destination ? (
                  <button
                    type="button"
                    onClick={swapEndpoints}
                    title="Swap Start and Destination"
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-fg"
                  >
                    <ArrowUpDown className="size-3.5" /> Swap
                  </button>
                ) : null}
                {origin || destination || checkpoints.length > 0 ? (
                  <button
                    type="button"
                    onClick={clearRoute}
                    className="text-xs font-medium text-muted hover:text-danger"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            </div>

            {!origin && !destination ? (
              <div className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-dashed border-line bg-surface-alt/50 p-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <p className="text-[11px] leading-relaxed text-muted">
                  {lang === 'bn'
                    ? 'ম্যাপের যেকোনো সৈকত, রেস্তোরাঁ বা স্থানের নামে ক্লিক করে Start (A), চেকপয়েন্ট এবং Destination (B) বেছে নিন।'
                    : 'Click any beach, restaurant, hotel, or landmark label on the map to set Start (A), add checkpoints, and set Destination (B).'}
                </p>
              </div>
            ) : (
              <div className="mt-2.5 space-y-2">
                <ol className="max-h-48 space-y-1.5 overflow-y-auto pr-0.5">
                  {/* Start (A) */}
                  <li className="flex items-center gap-2 rounded-xl border border-line bg-surface/90 px-2.5 py-1.5">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-success text-[11px] font-bold text-on-primary">
                      A
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-fg">
                        {origin ? origin.name : 'Click a map place to set Start'}
                      </p>
                      <p className="text-[10px] text-muted">Start point</p>
                    </div>
                    {origin ? (
                      <button
                        type="button"
                        onClick={() => setOrigin(null)}
                        aria-label={`Remove ${origin.name}`}
                        className="rounded-lg p-1 text-muted hover:text-danger"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    ) : null}
                  </li>

                  {/* Intermediate Checkpoints (1..N) */}
                  {checkpoints.map((cp, index) => (
                    <li
                      key={cp.id}
                      className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary-soft/20 px-2.5 py-1.5"
                    >
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-on-primary">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-fg">{cp.name}</p>
                        <p className="truncate text-[10px] text-muted">{cp.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveCheckpoint(index, -1)}
                          aria-label={`Move ${cp.name} up`}
                          className="rounded-lg p-1 text-muted hover:bg-surface-alt hover:text-fg disabled:opacity-30"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === checkpoints.length - 1}
                          onClick={() => moveCheckpoint(index, 1)}
                          aria-label={`Move ${cp.name} down`}
                          className="rounded-lg p-1 text-muted hover:bg-surface-alt hover:text-fg disabled:opacity-30"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCheckpoints((prev) => prev.filter((c) => c.id !== cp.id))
                          }
                          aria-label={`Remove ${cp.name}`}
                          className="rounded-lg p-1 text-muted hover:text-danger"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}

                  {/* Destination (B) */}
                  <li className="flex items-center gap-2 rounded-xl border border-line bg-surface/90 px-2.5 py-1.5">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-danger text-[11px] font-bold text-on-primary">
                      B
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-fg">
                        {destination ? destination.name : 'Click a map place to set Destination'}
                      </p>
                      <p className="text-[10px] text-muted">Destination</p>
                    </div>
                    {destination ? (
                      <button
                        type="button"
                        onClick={() => setDestination(null)}
                        aria-label={`Remove ${destination.name}`}
                        className="rounded-lg p-1 text-muted hover:text-danger"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    ) : null}
                  </li>
                </ol>

                {origin && destination ? (
                  <div className="space-y-1 pt-0.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-fg">
                        {loadingRoute
                          ? 'Computing real road route…'
                          : distanceText || durationText
                            ? `${distanceText ?? ''}${distanceText && durationText ? ' · ' : ''}${durationText ? `~${durationText} drive` : ''}`
                            : routeData?.isDemoGeometry
                              ? 'Preview line (live road timing unavailable)'
                              : 'Route ready'}
                      </span>
                      <div className="flex items-center gap-2">
                        {routeError ? (
                          <button
                            type="button"
                            onClick={refreshRoute}
                            className="font-semibold text-danger underline"
                          >
                            Retry
                          </button>
                        ) : null}
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={!routeData}
                          onClick={() => setShareOpen(true)}
                          className="lg:hidden"
                        >
                          <Car className="mr-1 size-3.5" aria-hidden />
                          Share
                        </Button>
                      </div>
                    </div>
                    {!loadingRoute &&
                    routeData?.limitations &&
                    routeData.limitations.length > 0 &&
                    !(
                      mapDiscoveredStops.length > 0 &&
                      routeData.limitations.every((l) => l.toLowerCase().includes('openstreetmap'))
                    ) ? (
                      <p className="text-[11px] text-muted">{routeData.limitations[0]}</p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        {/* 3. Floating Real Places Along This Route Glass Card */}
        {!panelCollapsed && origin && destination ? (
          <div className="pointer-events-auto relative z-10 flex min-h-0 flex-1 flex-col rounded-2xl border border-line bg-surface/90 p-3.5 shadow-2xl backdrop-blur-xl">
            <div className="shrink-0 space-y-2.5 pb-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-warn">
                  <Sparkles className="size-3.5" aria-hidden />
                  {lang === 'bn' ? 'এই রুটের পথের জায়গাগুলো' : 'Real Places Along This Route'}
                </h3>
                <span className="text-[11px] text-muted">
                  {loadingRoute ? 'Scanning…' : `${alongRouteStops.length} found`}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ROUTE_STOP_FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStopFilter(f.key)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      stopFilter === f.key
                        ? 'bg-primary text-on-primary'
                        : 'border border-line bg-surface-alt/80 text-muted hover:text-fg'
                    }`}
                  >
                    {lang === 'bn' ? f.labelBn : f.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Focusable so keyboard users can scroll it (WCAG 2.1.1, axe scrollable-region-focusable). */}
            <div
              role="region"
              tabIndex={0}
              aria-label={lang === 'bn' ? 'পথের জায়গাগুলো' : 'Places along the route'}
              className="min-h-0 flex-1 overflow-y-auto pr-0.5"
            >
              {alongRouteStops.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">
                  No places matched this filter along the road. You can also zoom into the route
                  line and click any name directly on the map.
                </p>
              ) : (
                <ul aria-label="Suggested stops" className="space-y-2">
                  {alongRouteStops.map((cand) => {
                    const place = enrichWithCoastlineMatch(candidateToRealPlace(cand));
                    return (
                      <li
                        key={cand.candidateId}
                        onClick={() => {
                          setActivePlace(place);
                          setFlyToTarget({
                            latitude: place.latitude,
                            longitude: place.longitude,
                            zoom: 15,
                            nonce: Date.now(),
                          });
                        }}
                        className="cursor-pointer rounded-xl border border-line bg-surface-alt/65 p-2.5 transition hover:border-primary/40 hover:bg-surface-alt"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <CategoryIcon category={cand.category} />
                              <p className="truncate text-xs font-semibold text-fg">
                                {lang === 'bn' && cand.nameBn ? cand.nameBn : cand.name}
                              </p>
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted">
                              <span
                                className={`mr-1 inline-block rounded-full px-1.5 py-px font-semibold ${
                                  cand.kind === 'COASTLINE_LISTING'
                                    ? 'bg-primary-soft text-primary'
                                    : 'border border-line bg-surface text-muted'
                                }`}
                              >
                                {cand.kind === 'COASTLINE_LISTING'
                                  ? lang === 'bn'
                                    ? 'কোস্টলাইন লিস্টিং'
                                    : 'Coastline listing'
                                  : lang === 'bn'
                                    ? 'সাধারণ জায়গা'
                                    : 'General place'}
                              </span>
                              {cand.source.name}
                              {cand.distanceFromRouteMeters !== null
                                ? ` · ~${cand.distanceFromRouteMeters}m off road`
                                : ''}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddCheckpoint(place);
                            }}
                          >
                            <Plus className="mr-1 size-3" /> Stop
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </aside>

      {/* Bottom-Right Floating Action Card for the clicked real map name */}
      {activePlace ? (
        <div
          className={`pointer-events-auto absolute bottom-16 left-4 right-4 z-30 rounded-2xl border border-line bg-surface/95 p-4 shadow-2xl backdrop-blur-2xl sm:left-auto sm:right-4 sm:w-96 ${guideOpen ? 'lg:right-[412px]' : ''}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <CategoryIcon category={activePlace.category} />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                  {activePlace.subtitle}
                </span>
              </div>
              <h3 className="mt-0.5 text-sm font-bold text-fg">
                {lang === 'bn' && activePlace.nameBn ? activePlace.nameBn : activePlace.name}
              </h3>
              <p className="mt-0.5 font-mono text-[10px] text-muted">
                {activePlace.latitude.toFixed(5)}, {activePlace.longitude.toFixed(5)} ·{' '}
                {activePlace.sourceName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePlace(null)}
              aria-label="Close place actions"
              className="rounded-lg p-1 text-muted hover:bg-surface-alt hover:text-fg"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Action buttons */}
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => handleSetOrigin(activePlace)}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-line bg-surface-alt px-2.5 py-2 text-xs font-semibold text-fg transition hover:border-success hover:text-success"
            >
              <MapPin className="size-3.5" /> Start (A)
            </button>
            <button
              type="button"
              onClick={() => handleAddCheckpoint(activePlace)}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-primary px-2.5 py-2 text-xs font-semibold text-on-primary transition hover:opacity-90"
            >
              <Plus className="size-3.5" /> Checkpoint
            </button>
            <button
              type="button"
              onClick={() => handleSetDestination(activePlace)}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-line bg-surface-alt px-2.5 py-2 text-xs font-semibold text-fg transition hover:border-danger hover:text-danger"
            >
              <Flag className="size-3.5" /> End (B)
            </button>
          </div>

          {activePlace.href && activePlace.href.startsWith('/') ? (
            <div className="mt-2.5 border-t border-line pt-2">
              <Link
                href={activePlace.href}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Book / View on Coastline <ExternalLink className="size-3" />
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      <PlannerGuidePanel open={guideOpen} onClose={() => setGuideOpen(false)} route={guideRoute} />

      {shareOrigin && shareDestination ? (
        <ShareRouteSheet
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          origin={shareOrigin}
          destination={shareDestination}
          checkpoints={shareCheckpoints}
          routeData={routeData}
          lang={lang}
        />
      ) : null}
    </div>
  );
}
