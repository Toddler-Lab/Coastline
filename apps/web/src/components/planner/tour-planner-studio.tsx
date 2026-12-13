'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useNavigate } from '@/components/ui/progress-line';
import type {
  ComputeTourRouteResponse,
  PlannerCatalogResponse,
  SharedTourRouteDto,
  TourCheckpointDto,
  TourPlacePoint,
  TourStopCandidateDto,
  TourStopCategory,
} from '@coastline/api-contracts';
import { Compass, FolderClock, MapPin, Route, Sparkles } from 'lucide-react';
import { useLanguage } from '@/components/patterns/language';
import { localizeDigits } from '@/lib/format';
import { useLite } from '@/lib/use-motion';
import { computeTourRoute, geocodeTourPlaces } from '@/lib/tour-planner-api';
import type { PlannerMapFilter } from './coastline-map-style';
import { buildGuideRouteContext } from './guide-route-context';
import { PlannerAlongRouteList } from './planner-along-route-list';
import {
  dedupeSearchResults,
  formatPlannerDistance,
  formatPlannerDuration,
  toRealMapPlace,
} from './planner-format';
import { PLANNER_GUIDE_PANEL_ID, PlannerGuidePanel } from './planner-guide-panel';
import { PlannerMobileSheet, type PlannerMobileSheetState } from './planner-mobile-sheet';
import { PlannerPlaceCard } from './planner-place-card';
import { PlannerRouteTimeline } from './planner-route-timeline';
import { PlannerSearchCombobox } from './planner-search-combobox';
import { ConfirmPlanSheet } from './confirm-plan-sheet';
import { MyPlansDrawer } from './my-plans-drawer';
import { loadPlannerSession, savePlannerSession } from './planner-session';
import { buildStarterRoutes, type StarterDayRoute } from './starter-routes';
import { TourPlannerMap } from './tour-planner-map';
import type { RealMapPlace } from './tour-planner-map-inner';

const DESKTOP_QUERY = '(min-width: 1024px)';

function subscribeDesktop(onChange: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener?.('change', onChange);
  return () => query.removeEventListener?.('change', onChange);
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktop,
    () => Boolean(window.matchMedia?.(DESKTOP_QUERY).matches),
    () => false,
  );
}

const MAP_FILTERS: ReadonlyArray<{
  key: PlannerMapFilter;
  labelEn: string;
  labelBn: string;
}> = [
  { key: 'ALL', labelEn: 'All', labelBn: 'সব' },
  { key: 'COASTLINE', labelEn: 'On Coastline', labelBn: 'কোস্টলাইনে তালিকাভুক্ত' },
  { key: 'SPOTS', labelEn: 'Spots', labelBn: 'দর্শনীয় স্থান' },
  { key: 'FOOD', labelEn: 'Food', labelBn: 'খাবার' },
  { key: 'STAYS', labelEn: 'Stays', labelBn: 'থাকার জায়গা' },
  { key: 'TRANSPORT', labelEn: 'Transport', labelBn: 'যাতায়াত' },
  { key: 'NATURE', labelEn: 'Nature', labelBn: 'প্রকৃতি' },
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

function toPlacePoint(place: RealMapPlace): TourPlacePoint {
  return {
    name: place.name,
    nameBn: place.nameBn ?? null,
    subtitle: place.subtitle,
    latitude: place.latitude,
    longitude: place.longitude,
    placeRef: place.id,
    source: place.sourceName === 'Coastline' ? 'COASTLINE' : 'OSM',
    listingPublicId: place.listingPublicId ?? null,
  };
}

function pointToRealMapPlace(
  point: TourPlacePoint,
  fallbackId: string,
  subtitle: string,
): RealMapPlace {
  return {
    id: point.placeRef ?? fallbackId,
    name: point.name,
    nameBn: point.nameBn ?? null,
    category: 'TOURIST_SPOT',
    subtitle: point.subtitle ?? subtitle,
    latitude: point.latitude,
    longitude: point.longitude,
    sourceName: point.source === 'COASTLINE' ? 'Coastline' : 'OpenStreetMap',
    listingPublicId: point.listingPublicId ?? null,
  };
}

function checkpointDtoToRealMapPlace(cp: TourCheckpointDto): RealMapPlace {
  return {
    id: cp.id,
    name: cp.name,
    nameBn: cp.nameBn ?? null,
    category: cp.category,
    subtitle: `${cp.category.replace('_', ' ')} · ${cp.sourceName}`,
    latitude: cp.latitude,
    longitude: cp.longitude,
    sourceName: cp.sourceName,
    listingPublicId: cp.listingPublicId ?? null,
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

interface UndoSnapshot {
  origin: RealMapPlace | null;
  checkpoints: RealMapPlace[];
  destination: RealMapPlace | null;
}

export function TourPlannerStudio({
  initialCatalog,
  isSignedIn = false,
}: {
  initialCatalog: PlannerCatalogResponse;
  isSignedIn?: boolean;
}) {
  const { lang, t } = useLanguage();
  const lite = useLite();
  const isDesktop = useIsDesktop();
  const nav = useNavigate();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const guideOpen = searchParams.get('panel') === 'guide';
  const workspacePanelId = useId();

  const setGuideOpen = useCallback(
    (next: boolean) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next) params.set('panel', 'guide');
      else params.delete('panel');
      const query = params.toString();
      nav.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, nav, searchParams],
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

  const [origin, setOrigin] = useState<RealMapPlace | null>(null);
  const [checkpoints, setCheckpoints] = useState<RealMapPlace[]>([]);
  const [destination, setDestination] = useState<RealMapPlace | null>(null);
  const [activePlace, setActivePlace] = useState<RealMapPlace | null>(null);

  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState<RealMapPlace[]>([]);
  const [searching, setSearching] = useState(false);

  const routeVersion = useRef(0);
  const [routeData, setRouteData] = useState<ComputeTourRouteResponse | null>(null);
  const [mapDiscoveredStops, setMapDiscoveredStops] = useState<TourStopCandidateDto[]>([]);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [stopFilter, setStopFilter] = useState<'ALL' | TourStopCategory>('ALL');
  const [mapFilter, setMapFilter] = useState<PlannerMapFilter>('ALL');
  const [hoveredStopId, setHoveredStopId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [myPlansOpen, setMyPlansOpen] = useState(false);
  const [myPlansCount, setMyPlansCount] = useState<number | null>(null);
  const [mobileSheetState, setMobileSheetState] = useState<PlannerMobileSheetState>('peek');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const [undoRoute, setUndoRoute] = useState<UndoSnapshot | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [sessionHydrated, setSessionHydrated] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Restore saved route from sessionStorage once on mount.
  useEffect(() => {
    const restored = loadPlannerSession();
    if (restored) {
      const matchedRegion = regions.find((r) => r.slug === restored.activeRegion);
      if (matchedRegion) {
        setActiveRegion(matchedRegion.slug);
        setFlyToTarget({
          latitude: matchedRegion.latitude,
          longitude: matchedRegion.longitude,
          zoom: Math.max(12.5, matchedRegion.mapZoom),
          nonce: Date.now(),
        });
      }
      setOrigin(restored.origin);
      setCheckpoints(restored.checkpoints);
      setDestination(restored.destination);
      if (restored.origin && restored.destination) {
        setMobileSheetState('half');
      }
    }
    setSessionHydrated(true);
  }, [regions]);

  // Persist route updates into sessionStorage after initial hydration commits.
  useEffect(() => {
    if (!sessionHydrated) return;
    savePlannerSession({ activeRegion, origin, checkpoints, destination });
  }, [sessionHydrated, activeRegion, origin, checkpoints, destination]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  const shareOrigin = useMemo(() => (origin ? toPlacePoint(origin) : null), [origin]);
  const shareDestination = useMemo(
    () => (destination ? toPlacePoint(destination) : null),
    [destination],
  );
  const shareCheckpoints = useMemo(() => checkpoints.map(toCheckpointDto), [checkpoints]);
  const timelineCheckpoints = useMemo(
    () =>
      checkpoints.map((cp) => ({
        ...toCheckpointDto(cp),
        bookHref: cp.bookHref ?? null,
      })),
    [checkpoints],
  );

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
        href: matched.href ?? place.href,
        bookHref: matched.bookHref ?? place.bookHref,
        listingPublicId: matched.listingPublicId ?? place.listingPublicId,
        imageUrl: matched.imageUrl ?? place.imageUrl,
        fromPriceMinor: matched.fromPriceMinor ?? place.fromPriceMinor,
        currency: matched.currency ?? place.currency,
        ratingAvg: matched.ratingAvg ?? place.ratingAvg,
        ratingCount: matched.ratingCount ?? place.ratingCount,
        listingType: matched.listingType ?? place.listingType,
      };
    },
    [initialCatalog.places],
  );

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
          const mapped = pts.map((pt, idx) =>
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
          );
          setSearchResults(dedupeSearchResults(mapped));
        })
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false));
    }, 280);

    return () => clearTimeout(timer);
  }, [searchText, enrichWithCoastlineMatch]);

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
      if (version === routeVersion.current) {
        setRouteError(
          err instanceof Error
            ? err.message
            : t('Unable to compute road route right now.', 'এই মুহূর্তে রোড রুট তৈরি করা যাচ্ছে না।'),
        );
      }
    } finally {
      if (version === routeVersion.current) setLoadingRoute(false);
    }
  }, [origin, destination, checkpoints, t]);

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

  const handleFlyRegion = useCallback((region: (typeof regions)[number]) => {
    setActiveRegion(region.slug);
    setFlyToTarget({
      latitude: region.latitude,
      longitude: region.longitude,
      zoom: Math.max(12.5, region.mapZoom),
      nonce: Date.now(),
    });
    const regionName = lang === 'bn' && region.nameBn ? region.nameBn : region.name;
    setLiveAnnouncement(t(`Focused map on ${regionName}`, `ম্যাপ ${regionName}-এ কেন্দ্রীভূত করা হয়েছে`));
  }, [lang, t]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (regions.length === 0) return;
    const currentIndex = Math.max(
      0,
      regions.findIndex((r) => r.slug === activeRegion),
    );
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % regions.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + regions.length) % regions.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = regions.length - 1;
    if (nextIndex < 0) return;

    event.preventDefault();
    const target = regions[nextIndex];
    if (!target) return;
    handleFlyRegion(target);
    tabRefs.current[nextIndex]?.focus();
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
    setUndoRoute(null);
    setLiveAnnouncement(t(`Start set to ${place.name}`, `শুরু নির্ধারণ করা হয়েছে: ${place.name}`));
  };

  const handleSetDestination = (place: RealMapPlace) => {
    setDestination(place);
    setCheckpoints((prev) => prev.filter((c) => c.id !== place.id));
    if (origin?.id === place.id) setOrigin(null);
    setActivePlace(null);
    setUndoRoute(null);
    setLiveAnnouncement(
      t(`Destination set to ${place.name}`, `গন্তব্য নির্ধারণ করা হয়েছে: ${place.name}`),
    );
  };

  const handleAddCheckpoint = (place: RealMapPlace) => {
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
    setUndoRoute(null);
    setLiveAnnouncement(t(`Added stop ${place.name}`, `স্টপ যোগ করা হয়েছে: ${place.name}`));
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
    setLiveAnnouncement(t('Swapped start and destination', 'শুরু ও গন্তব্য অদলবদল করা হয়েছে'));
  };

  const clearRoute = () => {
    if (origin || destination || checkpoints.length > 0) {
      setUndoRoute({ origin, checkpoints, destination });
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => {
        setUndoRoute(null);
      }, 5000);
    }
    setOrigin(null);
    setCheckpoints([]);
    setDestination(null);
    setRouteData(null);
    setMapDiscoveredStops([]);
    setActivePlace(null);
    setLiveAnnouncement(t('Route cleared', 'রুট মুছে ফেলা হয়েছে'));
  };

  const handleUndoClear = () => {
    if (!undoRoute) return;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setOrigin(undoRoute.origin);
    setCheckpoints(undoRoute.checkpoints);
    setDestination(undoRoute.destination);
    setUndoRoute(null);
    setLiveAnnouncement(t('Route restored', 'রুট পুনরুদ্ধার করা হয়েছে'));
  };

  const handleApplyStarterRoute = (starter: StarterDayRoute) => {
    setOrigin(starter.origin);
    setCheckpoints(starter.checkpoints);
    setDestination(starter.destination);
    setActivePlace(null);
    setUndoRoute(null);
    if (!isDesktop) {
      setMobileSheetState('half');
    }
    const title = lang === 'bn' ? starter.titleBn : starter.titleEn;
    setLiveAnnouncement(t(`Loaded starter route: ${title}`, `প্রস্তাবিত রুট লোড হয়েছে: ${title}`));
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

    for (const c of mapDiscoveredStops) addUnique(c);
    for (const c of routeData.candidates) addUnique(c);

    merged.sort(
      (a, b) =>
        (a.distanceFromRouteMeters ?? Infinity) - (b.distanceFromRouteMeters ?? Infinity) ||
        a.routeProgress - b.routeProgress,
    );

    return merged;
  }, [routeData, mapDiscoveredStops, origin, destination, selectedIds, selectedNames]);

  const visibleLimitations = useMemo(() => {
    if (loadingRoute || !routeData?.limitations?.length) return [];
    if (
      mapDiscoveredStops.length > 0 &&
      routeData.limitations.every((l) => l.toLowerCase().includes('openstreetmap'))
    ) {
      return [];
    }
    return routeData.limitations;
  }, [loadingRoute, routeData?.limitations, mapDiscoveredStops.length]);

  const starterRoutes = useMemo(
    () => buildStarterRoutes(activeRegion, initialCatalog.places),
    [activeRegion, initialCatalog.places],
  );

  const quickPickPlaces = useMemo(
    () =>
      initialCatalog.places
        .filter((p) => p.destinationSlug === activeRegion)
        .slice(0, 6)
        .map(toRealMapPlace),
    [initialCatalog.places, activeRegion],
  );

  const distanceText = formatPlannerDistance(routeData?.distanceMeters ?? null, lang);
  const durationText = formatPlannerDuration(routeData?.durationSeconds ?? null, lang);

  const routeSummaryText = useMemo(() => {
    if (loadingRoute) return t('Computing route…', 'রুট হিসাব করা হচ্ছে…');
    if (distanceText || durationText) {
      return [distanceText, durationText].filter(Boolean).join(' · ');
    }
    if (origin && !destination) {
      return t('Pick an end point (B)', 'একটি গন্তব্য (B) বাছুন');
    }
    if (!origin && !destination) {
      return t('Tap a place or starter route', 'জায়গা বা প্রস্তাবিত রুট বাছুন');
    }
    return t('Route ready', 'রুট প্রস্তুত');
  }, [loadingRoute, distanceText, durationText, origin, destination, t]);

  const routeCount = (origin ? 1 : 0) + checkpoints.length + (destination ? 1 : 0);
  const mobileBottomInsetPx =
    mobileSheetState === 'peek' ? 104 : mobileSheetState === 'half' ? 320 : 0;

  const starterRoutesSection =
    starterRoutes.length > 0 ? (
      <div className="space-y-2 pt-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          {t('Starter day routes', 'প্রস্তাবিত দিনের রুট')}
        </p>
        <div className="space-y-2">
          {starterRoutes.map((starter) => (
            <button
              key={starter.id}
              type="button"
              onClick={() => handleApplyStarterRoute(starter)}
              className="flex min-h-11 w-full items-start gap-2.5 rounded-xl border border-line bg-surface-alt px-3 py-2.5 text-left transition-colors hover:border-primary hover:bg-primary-soft"
            >
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-body-sm font-semibold text-ink">
                  {lang === 'bn' ? starter.titleBn : starter.titleEn}
                </p>
                <p className="text-xs text-muted">
                  {lang === 'bn' ? starter.subtitleBn : starter.subtitleEn}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    ) : undefined;

  const emptyGuidance = lite ? (
    <div className="space-y-2.5">
      <p className="text-body-sm text-muted">
        {t(
          'Pick a Coastline spot below or search above to set your Start (A) and End (B).',
          'শুরু (A) এবং গন্তব্য (B) ঠিক করতে নিচের কোস্টলাইন স্পট বেছে নিন বা উপরে খুঁজুন।',
        )}
      </p>
      {quickPickPlaces.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {quickPickPlaces.map((place) => {
            const label = lang === 'bn' && place.nameBn ? place.nameBn : place.name;
            return (
              <button
                key={place.id}
                type="button"
                aria-label={t(`Quick pick ${place.name}`, `দ্রুত বাছুন ${label}`)}
                onClick={() => handleAddCheckpoint(place)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface-alt px-3.5 text-body-sm font-medium text-ink transition-colors hover:border-primary hover:bg-primary-soft"
              >
                <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  ) : undefined;

  const workspaceContent = (
    <>
      <PlannerRouteTimeline
        origin={origin}
        checkpoints={timelineCheckpoints}
        destination={destination}
        distanceMeters={routeData?.distanceMeters ?? null}
        durationSeconds={routeData?.durationSeconds ?? null}
        computingRoute={loadingRoute}
        routeError={routeError}
        limitations={visibleLimitations}
        clearedUndoAvailable={Boolean(undoRoute)}
        onUndoClear={handleUndoClear}
        onSwapEndpoints={swapEndpoints}
        onClearRoute={clearRoute}
        onRemoveOrigin={() => {
          setOrigin(null);
          setLiveAnnouncement(t('Start point removed', 'শুরু বিন্দু সরানো হয়েছে'));
        }}
        onRemoveDestination={() => {
          setDestination(null);
          setLiveAnnouncement(t('Destination removed', 'গন্তব্য সরানো হয়েছে'));
        }}
        onMoveCheckpoint={moveCheckpoint}
        onRemoveCheckpoint={(id) => {
          const target = checkpoints.find((c) => c.id === id);
          setCheckpoints((prev) => prev.filter((c) => c.id !== id));
          if (target) {
            setLiveAnnouncement(t(`Removed ${target.name}`, `${target.name} সরানো হয়েছে`));
          }
        }}
        onHoverStop={setHoveredStopId}
        onRetryRoute={refreshRoute}
        onOpenShare={() => setShareOpen(true)}
        starterRoutesSection={starterRoutesSection}
        emptyGuidance={emptyGuidance}
      />

      {origin && destination && (
        <PlannerAlongRouteList
          candidates={alongRouteStops}
          filter={stopFilter}
          onFilterChange={setStopFilter}
          alreadyAddedIds={selectedIds}
          checkpointCount={checkpoints.length}
          onSelectCandidate={(candidate) => {
            const place = enrichWithCoastlineMatch(candidateToRealPlace(candidate));
            setActivePlace(place);
            setFlyToTarget({
              latitude: place.latitude,
              longitude: place.longitude,
              zoom: 15,
              nonce: Date.now(),
            });
          }}
          onAddCandidate={(candidate) => {
            const place = enrichWithCoastlineMatch(candidateToRealPlace(candidate));
            handleAddCheckpoint(place);
          }}
          onHoverStop={setHoveredStopId}
        />
      )}
    </>
  );

  return (
    <div className="relative h-[calc(100dvh-var(--topbar-h)-12px)] min-h-[520px] w-full overflow-hidden bg-bg text-fg">
      {/* Screen-reader live region for route and destination updates */}
      <div role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Full-bleed interactive map canvas */}
      <div
        className={`absolute inset-y-0 left-0 right-0 ${isDesktop ? 'lg:left-[396px]' : ''} ${guideOpen ? 'lg:right-[396px]' : ''}`}
      >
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
          catalogPlaces={initialCatalog.places}
          mapFilter={mapFilter}
          hoveredStopId={hoveredStopId}
          reducedMotion={lite}
          loadingRoute={loadingRoute}
          leftInsetPx={isDesktop ? 396 : 0}
          rightInsetPx={isDesktop && guideOpen ? 396 : 0}
          bottomInsetPx={!isDesktop ? mobileBottomInsetPx : 0}
        />
      </div>

      {/* Desktop unified solid left sidebar (396px) */}
      {isDesktop && (
        <aside
          aria-label={t('Tour planner workspace', 'ট্যুর প্ল্যানার কর্মক্ষেত্র')}
          className="absolute inset-y-0 left-0 z-20 hidden w-[396px] flex-col border-r border-line bg-surface shadow-[var(--sh-2)] lg:flex"
        >
          <div className="shrink-0 space-y-3 border-b border-line p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Route className="size-4" aria-hidden="true" />
                </span>
                <h1 className="truncate text-base font-bold leading-tight text-ink">
                  {t('Coastline Tour Planner', 'কোস্টলাইন ট্যুর প্ল্যানার')}
                </h1>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMyPlansOpen(true)}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface-alt px-3 text-body-sm font-semibold text-ink transition-colors hover:border-primary hover:bg-primary-soft"
                >
                  <FolderClock className="size-4 text-primary" aria-hidden="true" />
                  <span>
                    {t('My Plans', 'আমার পরিকল্পনা')}
                    {myPlansCount !== null ? ` (${localizeDigits(myPlansCount, lang)})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setGuideOpen(!guideOpen)}
                  aria-expanded={guideOpen}
                  aria-controls={PLANNER_GUIDE_PANEL_ID}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface-alt px-3 text-body-sm font-semibold text-ink transition-colors hover:border-primary hover:bg-primary-soft"
                >
                  <Sparkles className="size-4 text-primary" aria-hidden="true" />
                  <span>{t('Guide', 'গাইড')}</span>
                </button>
              </div>
            </div>

            <div
              role="tablist"
              aria-label={t('Choose destination', 'গন্তব্য বেছে নিন')}
              onKeyDown={handleTabKeyDown}
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none"
            >
              {regions.map((region, idx) => {
                const active = activeRegion === region.slug;
                return (
                  <button
                    key={region.slug}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    aria-controls={workspacePanelId}
                    tabIndex={active ? 0 : -1}
                    onClick={() => handleFlyRegion(region)}
                    className={`inline-flex min-h-9 shrink-0 items-center rounded-full px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-line bg-surface-alt text-muted hover:text-ink'
                    }`}
                  >
                    {lang === 'bn' && region.nameBn ? region.nameBn : region.name}
                  </button>
                );
              })}
            </div>

            <PlannerSearchCombobox
              query={searchText}
              onQueryChange={setSearchText}
              results={searchResults}
              searching={searching}
              onSelectPlace={(item) => {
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
            />
          </div>

          <div
            id={workspacePanelId}
            role="tabpanel"
            className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"
          >
            {workspaceContent}
          </div>
        </aside>
      )}

      {/* Desktop floating glass map filter chips (over map only) */}
      {isDesktop && (
        <div
          className={`pointer-events-none absolute top-4 z-20 hidden items-center lg:left-[412px] lg:flex ${guideOpen ? 'lg:right-[412px]' : 'lg:right-4'}`}
        >
          <div
            role="group"
            aria-label={t('Filter map places', 'ম্যাপের জায়গা ফিল্টার করুন')}
            className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto rounded-full border border-line bg-surface/90 p-1.5 shadow-[var(--sh-2)] backdrop-blur-xl scrollbar-none"
          >
            {MAP_FILTERS.map((f) => {
              const active = mapFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMapFilter(f.key)}
                  className={`inline-flex min-h-9 shrink-0 items-center rounded-full px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-muted hover:bg-surface-alt hover:text-ink'
                  }`}
                >
                  {t(f.labelEn, f.labelBn)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile compact floating glass top bar (<lg) */}
      {!isDesktop && (
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-2 lg:hidden">
          <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-line bg-surface/90 p-2.5 shadow-[var(--sh-2)] backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <PlannerSearchCombobox
                  compact
                  query={searchText}
                  onQueryChange={setSearchText}
                  results={searchResults}
                  searching={searching}
                  onSelectPlace={(item) => {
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
                />
              </div>

              <button
                type="button"
                onClick={() => setMyPlansOpen(true)}
                aria-label={t('My Plans', 'আমার পরিকল্পনা')}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 text-body-sm font-semibold text-ink transition-colors hover:border-primary hover:bg-primary-soft"
              >
                <FolderClock className="size-4 text-primary" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setGuideOpen(!guideOpen)}
                aria-expanded={guideOpen}
                aria-controls={PLANNER_GUIDE_PANEL_ID}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-body-sm font-semibold text-ink transition-colors hover:border-primary hover:bg-primary-soft"
              >
                <Sparkles className="size-4 text-primary" aria-hidden="true" />
                <span>{t('Guide', 'গাইড')}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
              <div
                role="tablist"
                aria-label={t('Choose destination', 'গন্তব্য বেছে নিন')}
                onKeyDown={handleTabKeyDown}
                className="flex shrink-0 items-center gap-1"
              >
                {regions.map((region, idx) => {
                  const active = activeRegion === region.slug;
                  return (
                    <button
                      key={region.slug}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      aria-controls={workspacePanelId}
                      tabIndex={active ? 0 : -1}
                      onClick={() => handleFlyRegion(region)}
                      className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'border border-line bg-surface text-muted hover:text-ink'
                      }`}
                    >
                      {lang === 'bn' && region.nameBn ? region.nameBn : region.name}
                    </button>
                  );
                })}
              </div>

              <span className="h-5 w-px shrink-0 bg-line" aria-hidden="true" />

              <div
                role="group"
                aria-label={t('Filter map places', 'ম্যাপের জায়গা ফিল্টার করুন')}
                className="flex shrink-0 items-center gap-1"
              >
                {MAP_FILTERS.map((f) => {
                  const active = mapFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMapFilter(f.key)}
                      className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'border border-line bg-surface text-muted hover:text-ink'
                      }`}
                    >
                      {t(f.labelEn, f.labelBn)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Selected place solid-surface card */}
      {activePlace && (
        <div
          className={`pointer-events-auto absolute bottom-[calc(var(--bottombar-h)+env(safe-area-inset-bottom)+116px)] left-3 right-3 z-30 lg:bottom-4 lg:left-auto lg:right-4 lg:w-96 ${guideOpen ? 'lg:right-[412px]' : ''}`}
        >
          <PlannerPlaceCard
            place={activePlace}
            hasOrigin={Boolean(origin)}
            hasDestination={Boolean(destination)}
            checkpointCount={checkpoints.length}
            alreadyInRoute={selectedIds.has(activePlace.id)}
            onSetOrigin={handleSetOrigin}
            onSetDestination={handleSetDestination}
            onAddCheckpoint={handleAddCheckpoint}
            onClose={() => setActivePlace(null)}
          />
        </div>
      )}

      {/* Mobile peekable bottom sheet */}
      {!isDesktop && (
        <PlannerMobileSheet
          state={mobileSheetState}
          onStateChange={setMobileSheetState}
          summaryText={routeSummaryText}
          routeCount={routeCount}
          onShare={origin && destination && routeData ? () => setShareOpen(true) : undefined}
        >
          <div id={workspacePanelId} role="tabpanel" className="space-y-3">
            {workspaceContent}
          </div>
        </PlannerMobileSheet>
      )}

      <PlannerGuidePanel open={guideOpen} onClose={() => setGuideOpen(false)} route={guideRoute} />

      {shareOrigin && shareDestination && (
        <ConfirmPlanSheet
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          isSignedIn={isSignedIn}
          origin={shareOrigin}
          destination={shareDestination}
          checkpoints={shareCheckpoints}
          routeData={routeData}
          lang={lang}
        />
      )}

      <MyPlansDrawer
        open={myPlansOpen}
        onClose={() => setMyPlansOpen(false)}
        isSignedIn={isSignedIn}
        lang={lang}
        onCountChange={setMyPlansCount}
        onEditAsNew={(route) => {
          setOrigin(pointToRealMapPlace(route.origin, 'plan-origin', 'Start point'));
          setDestination(pointToRealMapPlace(route.destination, 'plan-destination', 'Destination'));
          setCheckpoints(route.checkpoints.map(checkpointDtoToRealMapPlace));
          setUndoRoute(null);
          setLiveAnnouncement(
            t(`Loaded ${route.title} as a new draft`, `${route.title} নতুন খসড়া হিসেবে লোড হয়েছে`),
          );
        }}
      />
    </div>
  );
}
