'use client';

import { useEffect, useRef, useState } from 'react';
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
} from 'maplibre-gl';
import type { GeoJSONSource } from 'maplibre-gl';
import type {
  GeoJsonLineString,
  ListedPlannerPlaceDto,
  PlannerListingType,
  TourCandidateKind,
  TourStopCandidateDto,
  TourStopCategory,
} from '@coastline/api-contracts';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useLite, useReducedMotion } from '@/lib/use-motion';
import {
  applyPlannerMapFilter,
  buildCoastlinePlannerStyle,
  buildOfflinePlannerStyle,
  COASTLINE_OSM_POI_LAYER_ID,
  matchesPlannerFilter,
  type PlannerMapFilter,
} from './coastline-map-style';
import {
  computeCheckpointProgresses,
  haversineMeters,
  pointToPolylineMeters,
  sliceLineStringByProgress,
} from './route-animation';

const COASTLINE_FLAG_GREEN = '#006A4E';
const COASTLINE_OK_GREEN = '#1C7A43';
const COASTLINE_DANGER_RED = '#B8152E';
const COASTLINE_INK = '#14201B';
const COASTLINE_SURFACE = '#FFFFFF';
const COASTLINE_AMBER_PIN = '#B45309';

export interface RealMapPlace {
  id: string;
  name: string;
  nameBn?: string | null;
  category: TourStopCategory;
  subtitle: string;
  latitude: number;
  longitude: number;
  sourceName: string;
  href?: string | null;
  kind?: TourCandidateKind;
  listingPublicId?: string | null;
  imageUrl?: string | null;
  fromPriceMinor?: number | null;
  currency?: string | null;
  ratingAvg?: number | null;
  ratingCount?: number | null;
  bookHref?: string | null;
  listingType?: PlannerListingType;
}

export interface TourPlannerMapProps {
  /** Start point (A). */
  origin: RealMapPlace | null;
  /** Intermediate ordered checkpoints (1, 2, ...). */
  checkpoints: RealMapPlace[];
  /** Destination point (B). */
  destination: RealMapPlace | null;
  /** Currently clicked/selected real place on the map (for focus ring). */
  activePlace?: RealMapPlace | null;
  /** Computed road route GeoJSON LineString. */
  geometry: GeoJsonLineString | null;
  isDemoGeometry: boolean;
  /** Smoothly flies camera when destination tab or search result is chosen. */
  flyToTarget?: { latitude: number; longitude: number; zoom: number; nonce: number } | null;
  /** Called when the tourist clicks any real place name/icon drawn on the vector map. */
  onClickMapPlace?: (place: RealMapPlace) => void;
  /** Called with real OpenStreetMap POIs discovered from loaded vector tiles along the active route. */
  onDiscoverMapPlaces?: (places: TourStopCandidateDto[]) => void;
  readOnly?: boolean;
  /** Curated Coastline & catalog places rendered as clustered GeoJSON pins. */
  catalogPlaces?: ListedPlannerPlaceDto[];
  /** Active map category filter chip. */
  mapFilter?: PlannerMapFilter;
  /** Stop id currently hovered in the itinerary list. */
  hoveredStopId?: string | null;
  /** Respects user reduced-motion / lite preferences for camera transitions. */
  reducedMotion?: boolean;
  /** True while a route computation is in flight. */
  loadingRoute?: boolean;
  /** Open left sidebar width in pixels (desktop). */
  leftInsetPx?: number;
  /** Open right drawer width in pixels (desktop). */
  rightInsetPx?: number;
  /** Open bottom sheet height in pixels (mobile). */
  bottomInsetPx?: number;
}

/**
 * Computes MapLibre `fitBounds` padding so route endpoints never clip behind open
 * desktop sidebars/Guide drawer or the mobile bottom sheet.
 */
export function computeFitBoundsPadding({
  leftInsetPx = 0,
  rightInsetPx = 0,
  bottomInsetPx = 0,
}: {
  leftInsetPx?: number;
  rightInsetPx?: number;
  bottomInsetPx?: number;
} = {}): { top: number; right: number; bottom: number; left: number } {
  const safeLeft = Math.max(0, Math.round(leftInsetPx));
  const safeRight = Math.max(0, Math.round(rightInsetPx));
  const safeBottom = Math.max(0, Math.round(bottomInsetPx));

  return {
    top: 88,
    right: Math.max(48, safeRight + 24),
    bottom: Math.max(56, safeBottom + 24),
    left: Math.max(48, safeLeft + 24),
  };
}

const CLICKABLE_SYMBOL_LAYERS = [
  COASTLINE_OSM_POI_LAYER_ID,
  'place-area-label',
  'place-town-city-label',
  'water-name-label',
];

const PLACES_SOURCE_ID = 'coastline-places';
const PLACES_CLUSTERS_LAYER_ID = 'coastline-places-clusters';
const PLACES_CLUSTER_COUNT_LAYER_ID = 'coastline-places-cluster-count';
const PLACES_UNCLUSTERED_PIN_LAYER_ID = 'coastline-places-unclustered-pin';
const PLACES_UNCLUSTERED_LABEL_LAYER_ID = 'coastline-places-unclustered-label';

const ROUTE_SOURCE_ID = 'coastline-planner-route';
const ROUTE_HALO_ID = 'coastline-planner-route-halo';
const ROUTE_LINE_ID = 'coastline-planner-route-line';
const ROUTE_GHOST_SOURCE_ID = 'coastline-planner-route-ghost-source';
const ROUTE_GHOST_LAYER_ID = 'coastline-planner-route-ghost';

const ROUTE_DRAW_DURATION_MS = 550;
const HOVER_EASE_DURATION_MS = 350;

function classifyVectorFeature(
  props: Record<string, unknown>,
  sourceLayer: string,
): { category: TourStopCategory; label: string } {
  const cls = String(props.class ?? '').toLowerCase();
  const sub = String(props.subclass ?? '').toLowerCase();
  const combined = `${cls} ${sub}`;

  if (
    combined.includes('restaurant') ||
    combined.includes('cafe') ||
    combined.includes('fast_food') ||
    combined.includes('food') ||
    combined.includes('bakery') ||
    combined.includes('bar')
  ) {
    return { category: 'FOOD', label: sub || cls || 'Food & Dining' };
  }
  if (
    combined.includes('park') ||
    combined.includes('beach') ||
    combined.includes('forest') ||
    combined.includes('garden') ||
    combined.includes('nature') ||
    sourceLayer === 'water_name'
  ) {
    return { category: 'NATURE', label: sub || cls || 'Nature & Waterfront' };
  }
  if (
    combined.includes('museum') ||
    combined.includes('monument') ||
    combined.includes('castle') ||
    combined.includes('place_of_worship') ||
    combined.includes('heritage')
  ) {
    return { category: 'CULTURE', label: sub || cls || 'Heritage & Culture' };
  }
  if (
    combined.includes('hotel') ||
    combined.includes('lodging') ||
    combined.includes('hospital') ||
    combined.includes('atm') ||
    combined.includes('fuel') ||
    combined.includes('bank') ||
    sourceLayer === 'aerodrome_label'
  ) {
    return { category: 'FACILITY', label: sub || cls || 'Stay / Facility' };
  }
  return { category: 'TOURIST_SPOT', label: sub || cls || 'Place on Map' };
}

function discoverVectorPlacesAlongRoute(
  map: MapLibreMap,
  geometry: GeoJsonLineString,
): TourStopCandidateDto[] {
  const coords = geometry.coordinates;
  if (coords.length < 2) return [];

  const first = coords[0]!;
  const last = coords[coords.length - 1]!;
  const spanMeters = haversineMeters(first[1], first[0], last[1], last[0]);
  const corridorMeters = spanMeters < 15_000 ? 1200 : spanMeters < 60_000 ? 2500 : 3500;

  const features: Array<{
    geometry: { type: string; coordinates?: unknown };
    properties?: Record<string, unknown> | null;
    sourceLayer?: string;
    id?: string | number;
  }> = [];

  try {
    const sources = map.getStyle()?.sources ?? {};
    const vectorSourceId = Object.entries(sources).find(([, s]) => s.type === 'vector')?.[0];
    if (vectorSourceId) {
      const poiFeatures = map.querySourceFeatures(vectorSourceId, { sourceLayer: 'poi' });
      features.push(...poiFeatures);
    }
  } catch {
    // Ignore if style/source is transitioning
  }

  try {
    const layers = CLICKABLE_SYMBOL_LAYERS.filter((id) => Boolean(map.getLayer(id)));
    if (layers.length > 0) {
      features.push(...map.queryRenderedFeatures({ layers }));
    }
  } catch {
    // Ignore if style is transitioning
  }

  const retrievedAt = new Date().toISOString();
  const seen: Array<{ norm: string; lat: number; lon: number }> = [];
  const results: TourStopCandidateDto[] = [];

  for (const feat of features) {
    if (!feat.geometry || feat.geometry.type !== 'Point') continue;
    const [lon, lat] = feat.geometry.coordinates as [number, number];
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const props = (feat.properties ?? {}) as Record<string, unknown>;
    const name = String(
      props['name:en'] ?? props['name'] ?? props['name:latin'] ?? props['name_en'] ?? '',
    ).trim();
    if (!name || name.length < 2) continue;

    const sourceLayer = feat.sourceLayer ?? '';
    const cls = String(props.class ?? '').toLowerCase();
    if (
      sourceLayer === 'place' &&
      ['country', 'state', 'province', 'continent', 'ocean', 'sea'].includes(cls)
    ) {
      continue;
    }

    const { distanceMeters, routeProgress } = pointToPolylineMeters(lat, lon, coords);
    if (distanceMeters > corridorMeters) continue;

    const norm = name.toLowerCase();
    const isDuplicate = seen.some(
      (s) => s.norm === norm && haversineMeters(s.lat, s.lon, lat, lon) < 150,
    );
    if (isDuplicate) continue;
    seen.push({ norm, lat, lon });

    const nameBn = props['name:bn'] ? String(props['name:bn']).trim() : null;
    const { category, label } = classifyVectorFeature(props, sourceLayer);
    const cleanLabel = label.replace(/_/g, ' ');
    const refId =
      feat.id !== undefined && feat.id !== null
        ? String(feat.id)
        : `${lat.toFixed(4)},${lon.toFixed(4)}`;

    results.push({
      candidateId: `osm-map:${norm.replace(/[^a-z0-9]+/g, '-').slice(0, 32)}:${lat.toFixed(4)},${lon.toFixed(4)}`,
      name,
      nameBn,
      category,
      kind: 'GENERAL_PLACE',
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lon.toFixed(6)),
      description: cleanLabel.charAt(0).toUpperCase() + cleanLabel.slice(1),
      distanceFromRouteMeters: distanceMeters,
      routeProgress: Number(routeProgress.toFixed(4)),
      source: {
        name: 'OpenStreetMap',
        ref: refId,
        url: null,
        attribution: '© OpenStreetMap contributors',
        retrievedAt,
      },
      freshness: 'RECENT',
      listingPublicId: null,
    });
  }

  results.sort(
    (a, b) =>
      (a.distanceFromRouteMeters ?? Infinity) - (b.distanceFromRouteMeters ?? Infinity) ||
      a.routeProgress - b.routeProgress,
  );

  return results.slice(0, 50);
}

function getCatalogPinColor(place: ListedPlannerPlaceDto): string {
  if (place.listingType === 'DINING' || place.category === 'FOOD') {
    return COASTLINE_AMBER_PIN;
  }
  if (place.category === 'NATURE') {
    return COASTLINE_OK_GREEN;
  }
  if (place.kind === 'COASTLINE_LISTING' || place.listingType === 'STAY') {
    return COASTLINE_FLAG_GREEN;
  }
  return COASTLINE_INK;
}

function buildCatalogFeatureCollection(
  catalogPlaces: ListedPlannerPlaceDto[],
  mapFilter: PlannerMapFilter,
) {
  const filtered = catalogPlaces.filter((place) => matchesPlannerFilter(place, mapFilter));
  return {
    type: 'FeatureCollection' as const,
    features: filtered.map((place) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: [place.longitude, place.latitude] as [number, number],
      },
      properties: {
        id: place.id,
        name: place.name,
        nameBn: place.nameBn ?? null,
        category: place.category,
        kind: place.kind,
        listingType: place.listingType ?? null,
        subtitle: place.subtitle ?? place.destinationName,
        latitude: place.latitude,
        longitude: place.longitude,
        imageUrl: place.imageUrl ?? null,
        href: place.href ?? null,
        bookHref: place.bookHref ?? null,
        listingPublicId: place.listingPublicId ?? null,
        fromPriceMinor: place.fromPriceMinor ?? null,
        currency: place.currency ?? null,
        ratingAvg: place.ratingAvg ?? null,
        ratingCount: place.ratingCount ?? null,
        pinColor: getCatalogPinColor(place),
      },
    })),
  };
}

function syncCatalogPlaceLayers(
  map: MapLibreMap,
  catalogPlaces: ListedPlannerPlaceDto[],
  mapFilter: PlannerMapFilter,
) {
  const data = buildCatalogFeatureCollection(catalogPlaces, mapFilter);
  const existing = map.getSource(PLACES_SOURCE_ID) as GeoJSONSource | undefined;

  if (existing) {
    existing.setData(data);
  } else {
    map.addSource(PLACES_SOURCE_ID, {
      type: 'geojson',
      data,
      cluster: true,
      clusterMaxZoom: 13,
      clusterRadius: 44,
    });
  }

  const hasGlyphs = Boolean(map.getStyle()?.glyphs);

  if (!map.getLayer(PLACES_CLUSTERS_LAYER_ID)) {
    map.addLayer({
      id: PLACES_CLUSTERS_LAYER_ID,
      type: 'circle',
      source: PLACES_SOURCE_ID,
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': COASTLINE_FLAG_GREEN,
        'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 30, 24],
        'circle-stroke-width': 2,
        'circle-stroke-color': COASTLINE_SURFACE,
      },
    });
  }

  if (hasGlyphs && !map.getLayer(PLACES_CLUSTER_COUNT_LAYER_ID)) {
    map.addLayer({
      id: PLACES_CLUSTER_COUNT_LAYER_ID,
      type: 'symbol',
      source: PLACES_SOURCE_ID,
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-font': ['Noto Sans Bold'],
        'text-size': 12,
      },
      paint: {
        'text-color': COASTLINE_SURFACE,
      },
    });
  }

  if (!map.getLayer(PLACES_UNCLUSTERED_PIN_LAYER_ID)) {
    map.addLayer({
      id: PLACES_UNCLUSTERED_PIN_LAYER_ID,
      type: 'circle',
      source: PLACES_SOURCE_ID,
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-color': ['get', 'pinColor'],
        'circle-radius': 7,
        'circle-stroke-width': 2,
        'circle-stroke-color': COASTLINE_SURFACE,
      },
    });
  }

  if (hasGlyphs && !map.getLayer(PLACES_UNCLUSTERED_LABEL_LAYER_ID)) {
    map.addLayer({
      id: PLACES_UNCLUSTERED_LABEL_LAYER_ID,
      type: 'symbol',
      source: PLACES_SOURCE_ID,
      filter: ['!', ['has', 'point_count']],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 11.5,
        'text-anchor': 'left',
        'text-offset': [0.9, 0],
        'text-max-width': 11,
      },
      paint: {
        'text-color': COASTLINE_INK,
        'text-halo-color': COASTLINE_SURFACE,
        'text-halo-width': 1.6,
      },
    });
  }
}

function toLineStringFeature(coordinates: [number, number][]) {
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates },
  };
}

function updateActiveRouteCoords(map: MapLibreMap, coordinates: [number, number][]) {
  const existing = map.getSource(ROUTE_SOURCE_ID) as GeoJSONSource | undefined;
  existing?.setData(toLineStringFeature(coordinates));
}

function syncRouteLayers(
  map: MapLibreMap,
  activeCoords: [number, number][],
  ghostCoords: [number, number][],
  isDemoGeometry: boolean,
  loadingRoute: boolean,
) {
  const routeColor = COASTLINE_FLAG_GREEN;
  const showGhost = loadingRoute && ghostCoords.length >= 2;
  const ghostData = toLineStringFeature(showGhost ? ghostCoords : []);

  const existingGhost = map.getSource(ROUTE_GHOST_SOURCE_ID) as GeoJSONSource | undefined;
  if (existingGhost) {
    existingGhost.setData(ghostData);
  } else {
    map.addSource(ROUTE_GHOST_SOURCE_ID, { type: 'geojson', data: ghostData });
  }

  if (!map.getLayer(ROUTE_GHOST_LAYER_ID)) {
    map.addLayer({
      id: ROUTE_GHOST_LAYER_ID,
      type: 'line',
      source: ROUTE_GHOST_SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': routeColor,
        'line-width': 4,
        'line-dasharray': [2, 2],
        'line-opacity': showGhost ? 0.32 : 0,
      },
    });
  } else {
    map.setPaintProperty(ROUTE_GHOST_LAYER_ID, 'line-color', routeColor);
    map.setPaintProperty(ROUTE_GHOST_LAYER_ID, 'line-dasharray', [2, 2]);
    map.setPaintProperty(ROUTE_GHOST_LAYER_ID, 'line-opacity', showGhost ? 0.32 : 0);
  }

  const data = toLineStringFeature(activeCoords);
  const existing = map.getSource(ROUTE_SOURCE_ID) as GeoJSONSource | undefined;
  if (existing) {
    existing.setData(data);
  } else {
    map.addSource(ROUTE_SOURCE_ID, { type: 'geojson', data });
  }

  if (!map.getLayer(ROUTE_HALO_ID)) {
    map.addLayer({
      id: ROUTE_HALO_ID,
      type: 'line',
      source: ROUTE_SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': routeColor,
        'line-width': 11,
        'line-opacity': loadingRoute ? 0.12 : 0.2,
      },
    });
  } else {
    map.setPaintProperty(ROUTE_HALO_ID, 'line-color', routeColor);
    map.setPaintProperty(ROUTE_HALO_ID, 'line-opacity', loadingRoute ? 0.12 : 0.2);
  }

  if (!map.getLayer(ROUTE_LINE_ID)) {
    map.addLayer({
      id: ROUTE_LINE_ID,
      type: 'line',
      source: ROUTE_SOURCE_ID,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': routeColor,
        'line-width': 4.5,
        'line-opacity': loadingRoute ? 0.55 : 0.96,
        ...(isDemoGeometry ? { 'line-dasharray': [2, 2] } : {}),
      },
    });
  } else {
    map.setPaintProperty(ROUTE_LINE_ID, 'line-color', routeColor);
    map.setPaintProperty(ROUTE_LINE_ID, 'line-opacity', loadingRoute ? 0.55 : 0.96);
    map.setPaintProperty(ROUTE_LINE_ID, 'line-dasharray', isDemoGeometry ? [2, 2] : undefined);
  }
}

function toOptionalString(val: unknown): string | null {
  return typeof val === 'string' && val.length > 0 ? val : null;
}

function toOptionalNumber(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

export default function TourPlannerMapInner({
  origin,
  checkpoints,
  destination,
  activePlace = null,
  geometry,
  isDemoGeometry,
  flyToTarget = null,
  onClickMapPlace,
  onDiscoverMapPlaces,
  readOnly = false,
  catalogPlaces = [],
  mapFilter = 'ALL',
  hoveredStopId = null,
  reducedMotion = false,
  loadingRoute = false,
  leftInsetPx = 0,
  rightInsetPx = 0,
  bottomInsetPx = 0,
}: TourPlannerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const stopMarkersRef = useRef<
    Map<
      string,
      { el: HTMLElement; zIndex: number; isCheckpoint: boolean; lon: number; lat: number }
    >
  >(new Map());
  const fellBackToOfflineRef = useRef(false);
  const [styleLoaded, setStyleLoaded] = useState(false);

  const osReducedMotion = useReducedMotion();
  const liteMode = useLite();
  const effectiveReducedMotion = reducedMotion || osReducedMotion || liteMode;

  const onClickMapPlaceRef = useRef(onClickMapPlace);
  onClickMapPlaceRef.current = onClickMapPlace;
  const onDiscoverMapPlacesRef = useRef(onDiscoverMapPlaces);
  onDiscoverMapPlacesRef.current = onDiscoverMapPlaces;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const reducedMotionRef = useRef(effectiveReducedMotion);
  reducedMotionRef.current = effectiveReducedMotion;
  const checkpointsRef = useRef(checkpoints);
  checkpointsRef.current = checkpoints;
  const hoveredStopIdRef = useRef(hoveredStopId);
  hoveredStopIdRef.current = hoveredStopId;

  const previousGeometryRef = useRef<GeoJsonLineString | null>(null);
  const completedGeometryRef = useRef<GeoJsonLineString | null>(null);
  const drawRafRef = useRef<number | null>(null);
  const drawProgressRef = useRef(1);
  const checkpointProgressesRef = useRef<Record<string, number>>({});

  const applyStopMarkerStyle = (
    id: string,
    entry: { el: HTMLElement; zIndex: number; isCheckpoint: boolean },
    progress: number,
    hoveredId: string | null,
    isReducedMotion: boolean,
  ) => {
    const isHovered = hoveredId === id;
    const cpProgress = entry.isCheckpoint ? checkpointProgressesRef.current[id] : undefined;
    const isRevealed =
      !entry.isCheckpoint ||
      progress >= 1 ||
      cpProgress === undefined ||
      progress >= cpProgress;

    entry.el.dataset.hovered = isHovered ? 'true' : 'false';
    entry.el.dataset.revealed = isRevealed ? 'true' : 'false';
    entry.el.style.opacity = isRevealed ? '1' : '0';
    entry.el.style.pointerEvents = isRevealed ? 'auto' : 'none';
    entry.el.style.transition = isReducedMotion
      ? 'none'
      : 'opacity 150ms ease, transform 180ms ease, box-shadow 180ms ease';
    entry.el.style.boxShadow = isHovered
      ? '0 10px 26px rgba(20, 32, 27, 0.34)'
      : '0 6px 18px rgba(20, 32, 27, 0.24)';
    entry.el.style.transform = !isRevealed
      ? 'scale(0.85)'
      : isHovered
        ? 'scale(1.06)'
        : 'scale(1)';
    entry.el.style.zIndex = String(isHovered ? entry.zIndex + 5 : entry.zIndex);
  };

  const syncAllStopMarkers = () => {
    stopMarkersRef.current.forEach((entry, id) => {
      applyStopMarkerStyle(
        id,
        entry,
        drawProgressRef.current,
        hoveredStopIdRef.current,
        reducedMotionRef.current,
      );
    });
  };

  // Initialize flat Coastline MapLibre instance once
  useEffect(() => {
    if (!containerRef.current) return;
    setWorkerUrl('/maplibre-gl-worker.mjs');

    let disposed = false;
    fellBackToOfflineRef.current = false;

    const initialCenter: [number, number] = flyToTarget
      ? [flyToTarget.longitude, flyToTarget.latitude]
      : origin
        ? [origin.longitude, origin.latitude]
        : [91.978, 21.422];

    const map = new MapLibreMap({
      container: containerRef.current,
      style: buildOfflinePlannerStyle(),
      center: initialCenter,
      zoom: flyToTarget?.zoom ?? 13.2,
      pitch: 0,
      maxPitch: 0,
      attributionControl: { compact: true },
    });

    map.addControl(new NavigationControl({ visualizePitch: false }), 'top-right');

    map.on('style.load', () => {
      if (disposed) return;
      setStyleLoaded(true);
    });

    map.on('error', (event) => {
      if (disposed || fellBackToOfflineRef.current) return;
      const sourceId = (event as { sourceId?: string }).sourceId;
      if (sourceId === 'openmaptiles' || !sourceId) {
        fellBackToOfflineRef.current = true;
        setStyleLoaded(false);
        try {
          map.setStyle(buildOfflinePlannerStyle());
        } catch {
          // Ignore if map is already tearing down
        }
      }
    });

    // Switch to OpenFreeMap Coastline light style; fall back cleanly if unavailable
    try {
      map.setStyle(buildCoastlinePlannerStyle());
    } catch {
      fellBackToOfflineRef.current = true;
      map.setStyle(buildOfflinePlannerStyle());
    }

    const getExistingClickableLayers = () => {
      const candidateLayers = [
        PLACES_CLUSTERS_LAYER_ID,
        PLACES_UNCLUSTERED_PIN_LAYER_ID,
        PLACES_UNCLUSTERED_LABEL_LAYER_ID,
        ...CLICKABLE_SYMBOL_LAYERS,
      ];
      return candidateLayers.filter((id) => Boolean(map.getLayer(id)));
    };

    map.on('mousemove', (e) => {
      if (readOnlyRef.current) return;
      const layers = getExistingClickableLayers();
      if (layers.length === 0) return;
      const hits = map.queryRenderedFeatures(
        [
          [e.point.x - 6, e.point.y - 6],
          [e.point.x + 6, e.point.y + 6],
        ],
        { layers },
      );
      map.getCanvas().style.cursor = hits.length > 0 ? 'pointer' : '';
    });

    map.on('click', (e) => {
      const existingClusters = map.getLayer(PLACES_CLUSTERS_LAYER_ID)
        ? map.queryRenderedFeatures(
            [
              [e.point.x - 8, e.point.y - 8],
              [e.point.x + 8, e.point.y + 8],
            ],
            { layers: [PLACES_CLUSTERS_LAYER_ID] },
          )
        : [];

      const clusterHit = existingClusters[0];
      if (clusterHit && clusterHit.geometry.type === 'Point') {
        const clusterId = Number(clusterHit.properties?.cluster_id);
        const source = map.getSource(PLACES_SOURCE_ID) as GeoJSONSource | undefined;
        if (source && Number.isFinite(clusterId)) {
          const [lon, lat] = clusterHit.geometry.coordinates as [number, number];
          void source
            .getClusterExpansionZoom(clusterId)
            .then((zoom) => {
              if (disposed) return;
              map.easeTo({
                center: [lon, lat],
                zoom,
                duration: reducedMotionRef.current ? 0 : 400,
              });
            })
            .catch(() => {
              // Ignore cluster zoom errors on style transitions
            });
        }
        return;
      }

      if (readOnlyRef.current || !onClickMapPlaceRef.current) return;

      const pinLayers = [
        PLACES_UNCLUSTERED_PIN_LAYER_ID,
        PLACES_UNCLUSTERED_LABEL_LAYER_ID,
      ].filter((id) => Boolean(map.getLayer(id)));

      if (pinLayers.length > 0) {
        const pinHits = map.queryRenderedFeatures(
          [
            [e.point.x - 8, e.point.y - 8],
            [e.point.x + 8, e.point.y + 8],
          ],
          { layers: pinLayers },
        );
        const pinHit = pinHits[0];
        if (pinHit) {
          const props = (pinHit.properties ?? {}) as Record<string, unknown>;
          const geom = pinHit.geometry;
          const [lon, lat] =
            geom.type === 'Point'
              ? (geom.coordinates as [number, number])
              : [e.lngLat.lng, e.lngLat.lat];

          const listingTypeRaw = toOptionalString(props.listingType);
          const listingType =
            listingTypeRaw === 'SPOT' ||
            listingTypeRaw === 'STAY' ||
            listingTypeRaw === 'DINING' ||
            listingTypeRaw === 'ACTIVITY'
              ? listingTypeRaw
              : undefined;

          const place: RealMapPlace = {
            id: String(props.id ?? `coastline:${lat.toFixed(4)},${lon.toFixed(4)}`),
            name: String(props.name ?? 'Coastline Place'),
            nameBn: toOptionalString(props.nameBn),
            category: (toOptionalString(props.category) as TourStopCategory | null) ?? 'TOURIST_SPOT',
            subtitle: toOptionalString(props.subtitle) ?? 'Coastline Place',
            latitude: toOptionalNumber(props.latitude) ?? Number(lat.toFixed(6)),
            longitude: toOptionalNumber(props.longitude) ?? Number(lon.toFixed(6)),
            sourceName: 'Coastline',
            href: toOptionalString(props.href),
            kind:
              props.kind === 'COASTLINE_LISTING' || props.kind === 'GENERAL_PLACE'
                ? props.kind
                : undefined,
            listingPublicId: toOptionalString(props.listingPublicId),
            imageUrl: toOptionalString(props.imageUrl),
            fromPriceMinor: toOptionalNumber(props.fromPriceMinor),
            currency: toOptionalString(props.currency),
            ratingAvg: toOptionalNumber(props.ratingAvg),
            ratingCount: toOptionalNumber(props.ratingCount),
            bookHref: toOptionalString(props.bookHref),
            listingType,
          };
          onClickMapPlaceRef.current(place);
          return;
        }
      }

      const osmLayers = CLICKABLE_SYMBOL_LAYERS.filter((id) => Boolean(map.getLayer(id)));
      if (osmLayers.length === 0) return;

      const hits = map.queryRenderedFeatures(
        [
          [e.point.x - 8, e.point.y - 8],
          [e.point.x + 8, e.point.y + 8],
        ],
        { layers: osmLayers },
      );
      const hit = hits[0];
      if (!hit) return;

      const props = (hit.properties ?? {}) as Record<string, unknown>;
      const name = String(
        props['name:en'] ?? props['name'] ?? props['name:latin'] ?? props['name_en'] ?? '',
      ).trim();
      if (!name) return;

      const nameBn = props['name:bn'] ? String(props['name:bn']).trim() : null;
      const geom = hit.geometry;
      const [lon, lat] =
        geom.type === 'Point'
          ? (geom.coordinates as [number, number])
          : [e.lngLat.lng, e.lngLat.lat];

      const { category, label } = classifyVectorFeature(props, hit.sourceLayer ?? '');
      const cleanLabel = label.replace(/_/g, ' ');
      const place: RealMapPlace = {
        id: `map:${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}:${lat.toFixed(4)},${lon.toFixed(4)}`,
        name,
        nameBn,
        category,
        subtitle: cleanLabel.charAt(0).toUpperCase() + cleanLabel.slice(1),
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lon.toFixed(6)),
        sourceName: 'OpenStreetMap',
      };

      onClickMapPlaceRef.current(place);
    });

    mapRef.current = map;
    return () => {
      disposed = true;
      if (drawRafRef.current !== null) {
        window.cancelAnimationFrame(drawRafRef.current);
        drawRafRef.current = null;
      }
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      stopMarkersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Apply OSM POI filter and sync clustered Coastline GeoJSON pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoaded) return;

    applyPlannerMapFilter(map, mapFilter);
    syncCatalogPlaceLayers(map, catalogPlaces, mapFilter);
  }, [styleLoaded, catalogPlaces, mapFilter]);

  // Smooth flyTo when destination tab or search result is chosen
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    map.flyTo({
      center: [flyToTarget.longitude, flyToTarget.latitude],
      zoom: flyToTarget.zoom,
      pitch: 0,
      duration: effectiveReducedMotion ? 0 : 650,
    });
  }, [flyToTarget, effectiveReducedMotion]);

  // Sync route polyline, dashed ghost line while recomputing, and progressive draw animation
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoaded) return;

    if (drawRafRef.current !== null) {
      window.cancelAnimationFrame(drawRafRef.current);
      drawRafRef.current = null;
    }

    if (loadingRoute) {
      const ghostCoords =
        previousGeometryRef.current?.coordinates ?? geometry?.coordinates ?? [];
      drawProgressRef.current = 1;
      syncAllStopMarkers();
      syncRouteLayers(map, [], ghostCoords, isDemoGeometry, true);
      return;
    }

    if (!geometry || geometry.coordinates.length < 2) {
      previousGeometryRef.current = null;
      completedGeometryRef.current = null;
      checkpointProgressesRef.current = {};
      drawProgressRef.current = 1;
      syncAllStopMarkers();
      syncRouteLayers(map, [], [], isDemoGeometry, false);
      return;
    }

    previousGeometryRef.current = geometry;
    const coords = geometry.coordinates;
    checkpointProgressesRef.current = computeCheckpointProgresses(
      coords,
      checkpointsRef.current,
    );

    if (effectiveReducedMotion || completedGeometryRef.current === geometry) {
      completedGeometryRef.current = geometry;
      drawProgressRef.current = 1;
      syncRouteLayers(map, coords, [], isDemoGeometry, false);
      syncAllStopMarkers();
      return;
    }

    drawProgressRef.current = 0;
    syncRouteLayers(map, [], [], isDemoGeometry, false);
    syncAllStopMarkers();

    let startTime: number | null = null;
    const step = (now: number) => {
      if (startTime === null) startTime = now;
      const raw = Math.min(1, (now - startTime) / ROUTE_DRAW_DURATION_MS);
      const eased = 1 - Math.pow(1 - raw, 3);
      drawProgressRef.current = eased;
      updateActiveRouteCoords(map, sliceLineStringByProgress(coords, eased));
      syncAllStopMarkers();

      if (raw < 1) {
        drawRafRef.current = window.requestAnimationFrame(step);
      } else {
        drawRafRef.current = null;
        drawProgressRef.current = 1;
        completedGeometryRef.current = geometry;
        updateActiveRouteCoords(map, coords);
        syncAllStopMarkers();
      }
    };

    drawRafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (drawRafRef.current !== null) {
        window.cancelAnimationFrame(drawRafRef.current);
        drawRafRef.current = null;
      }
    };
  }, [styleLoaded, geometry, isDemoGeometry, loadingRoute, effectiveReducedMotion]);

  // Fit bounds with drawer-aware padding and harvest OSM POIs along active route
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoaded || loadingRoute) return;

    if (!geometry || geometry.coordinates.length < 2) {
      onDiscoverMapPlacesRef.current?.([]);
      return;
    }

    const bounds = new LngLatBounds();
    for (const [lon, lat] of geometry.coordinates) {
      bounds.extend([lon, lat]);
    }
    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, {
        padding: computeFitBoundsPadding({ leftInsetPx, rightInsetPx, bottomInsetPx }),
        maxZoom: 15,
        pitch: 0,
        duration: effectiveReducedMotion ? 0 : 550,
      });
    }

    if (!onDiscoverMapPlacesRef.current) return;

    const harvest = () => {
      const places = discoverVectorPlacesAlongRoute(map, geometry);
      if (places.length > 0) {
        onDiscoverMapPlacesRef.current?.(places);
      }
    };

    map.on('idle', harvest);
    const initialTimer = window.setTimeout(harvest, 750);
    return () => {
      map.off('idle', harvest);
      window.clearTimeout(initialTimer);
    };
  }, [
    styleLoaded,
    geometry,
    loadingRoute,
    leftInsetPx,
    rightInsetPx,
    bottomInsetPx,
    effectiveReducedMotion,
  ]);

  // Render route markers (A, 1, 2..., B) + active focus ring using Coastline tokens
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    stopMarkersRef.current.clear();

    const addPillMarker = (
      id: string,
      badgeText: string,
      title: string,
      bg: string,
      fg: string,
      lon: number,
      lat: number,
      zIndex: number,
      isCheckpoint: boolean,
    ) => {
      const el = document.createElement('div');
      el.title = title;
      el.dataset.stopId = id;
      el.style.display = 'inline-flex';
      el.style.alignItems = 'center';
      el.style.gap = '6px';
      el.style.padding = '4px 10px 4px 4px';
      el.style.borderRadius = '9999px';
      el.style.background = bg;
      el.style.color = fg;
      el.style.fontSize = '12px';
      el.style.fontWeight = '700';
      el.style.whiteSpace = 'nowrap';
      el.style.border = `2px solid ${COASTLINE_SURFACE}`;

      const badge = document.createElement('span');
      badge.textContent = badgeText;
      badge.style.width = '20px';
      badge.style.height = '20px';
      badge.style.borderRadius = '9999px';
      badge.style.display = 'grid';
      badge.style.placeItems = 'center';
      badge.style.fontSize = '11px';
      badge.style.fontWeight = '800';
      badge.style.background = 'rgba(0, 0, 0, 0.22)';
      badge.style.color = COASTLINE_SURFACE;

      const label = document.createElement('span');
      label.textContent = title.length > 22 ? `${title.slice(0, 20)}…` : title;

      el.appendChild(badge);
      el.appendChild(label);

      const entry = { el, zIndex, isCheckpoint, lon, lat };
      stopMarkersRef.current.set(id, entry);
      applyStopMarkerStyle(
        id,
        entry,
        drawProgressRef.current,
        hoveredStopIdRef.current,
        effectiveReducedMotion,
      );

      markersRef.current.push(new Marker({ element: el }).setLngLat([lon, lat]).addTo(map));
    };

    if (origin) {
      addPillMarker(
        origin.id,
        'A',
        origin.name,
        COASTLINE_FLAG_GREEN,
        COASTLINE_SURFACE,
        origin.longitude,
        origin.latitude,
        20,
        false,
      );
    }

    checkpoints.forEach((cp, index) => {
      addPillMarker(
        cp.id,
        String(index + 1),
        cp.name,
        COASTLINE_OK_GREEN,
        COASTLINE_SURFACE,
        cp.longitude,
        cp.latitude,
        18,
        true,
      );
    });

    if (destination) {
      addPillMarker(
        destination.id,
        'B',
        destination.name,
        COASTLINE_DANGER_RED,
        COASTLINE_SURFACE,
        destination.longitude,
        destination.latitude,
        20,
        false,
      );
    }

    if (
      activePlace &&
      activePlace.id !== origin?.id &&
      activePlace.id !== destination?.id &&
      !checkpoints.some((c) => c.id === activePlace.id)
    ) {
      const ring = document.createElement('div');
      ring.style.width = '22px';
      ring.style.height = '22px';
      ring.style.borderRadius = '9999px';
      ring.style.background = 'rgba(0, 106, 78, 0.2)';
      ring.style.border = `3px solid ${COASTLINE_FLAG_GREEN}`;
      ring.style.boxShadow = '0 0 0 6px rgba(0, 106, 78, 0.14)';
      markersRef.current.push(
        new Marker({ element: ring })
          .setLngLat([activePlace.longitude, activePlace.latitude])
          .addTo(map),
      );
    }
  }, [origin, checkpoints, destination, activePlace, effectiveReducedMotion]);

  // Highlight hovered timeline stop marker and glide camera when motion is enabled
  useEffect(() => {
    const map = mapRef.current;
    syncAllStopMarkers();

    if (!map || !hoveredStopId || effectiveReducedMotion) {
      return;
    }

    const target = stopMarkersRef.current.get(hoveredStopId);
    if (target) {
      map.easeTo({
        center: [target.lon, target.lat],
        duration: HOVER_EASE_DURATION_MS,
      });
    }
  }, [hoveredStopId, effectiveReducedMotion]);

  return (
    <div
      data-loading-route={loadingRoute ? 'true' : 'false'}
      className="relative h-full w-full overflow-hidden bg-surface-alt max-lg:[&_.maplibregl-ctrl-bottom-right]:bottom-[calc(var(--bottombar-h)+16px)] max-lg:[&_.maplibregl-ctrl-bottom-left]:bottom-[calc(var(--bottombar-h)+16px)]"
    >
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
