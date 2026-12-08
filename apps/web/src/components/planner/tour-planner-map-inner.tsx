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
import type { LayerSpecification, StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import type {
  GeoJsonLineString,
  TourStopCandidateDto,
  TourStopCategory,
} from '@coastline/api-contracts';
import 'maplibre-gl/dist/maplibre-gl.css';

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
  listingPublicId?: string | null;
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
}

const LIBERTY_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

const CLICKABLE_SYMBOL_LAYERS = [
  'poi_r1',
  'poi_r7',
  'poi_r20',
  'poi_transit',
  'label_other',
  'label_village',
  'label_town',
  'label_city',
  'label_city_capital',
  'water_name_point_label',
  'airport',
];

const SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    satellite: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      minzoom: 1,
      maxzoom: 19,
      attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
    },
    labels: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      minzoom: 1,
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: 'satellite-tiles',
      type: 'raster',
      source: 'satellite',
      paint: { 'raster-saturation': -0.06, 'raster-brightness-max': 0.93 },
    },
    {
      id: 'satellite-labels',
      type: 'raster',
      source: 'labels',
    },
  ],
};

let cachedLibertyStyle: Promise<StyleSpecification> | null = null;

function fetchLibertyStyle(): Promise<StyleSpecification> {
  if (!cachedLibertyStyle) {
    cachedLibertyStyle = fetch(LIBERTY_STYLE_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`Style HTTP ${res.status}`);
        return res.json() as Promise<StyleSpecification>;
      })
      .catch((err) => {
        cachedLibertyStyle = null;
        throw err;
      });
  }
  return cachedLibertyStyle;
}

/**
 * Dynamically re-themes OpenFreeMap Liberty vector layers to harmonize with
 * Coastline's Dark Mode (obsidian land, coastal-teal water, refined roads, crisp labels).
 */
function themeLibertyStyle(
  base: StyleSpecification,
  variant: 'light' | 'dark',
): StyleSpecification {
  const cloned = structuredClone(base);
  if (variant === 'light') {
    return cloned;
  }

  cloned.layers = cloned.layers.map((layer: LayerSpecification) => {
    const id = layer.id;
    const srcLayer = 'source-layer' in layer ? String(layer['source-layer'] ?? '') : '';

    if (layer.type === 'background') {
      return { ...layer, paint: { ...layer.paint, 'background-color': '#0f1517' } };
    }

    if (layer.type === 'fill') {
      if (srcLayer === 'water' || id.includes('water')) {
        return { ...layer, paint: { ...layer.paint, 'fill-color': '#09222a' } };
      }
      if (id === 'landcover_sand') {
        return { ...layer, paint: { ...layer.paint, 'fill-color': '#26241c' } };
      }
      if (
        srcLayer === 'park' ||
        id.includes('wood') ||
        id.includes('grass') ||
        id.includes('wetland')
      ) {
        return {
          ...layer,
          paint: { ...layer.paint, 'fill-color': '#132620', 'fill-opacity': 0.85 },
        };
      }
      if (srcLayer === 'building' || id.includes('building')) {
        return {
          ...layer,
          paint: {
            ...layer.paint,
            'fill-color': '#1a2427',
            'fill-outline-color': '#243136',
          },
        };
      }
      if (srcLayer === 'landuse' || srcLayer === 'aeroway') {
        return { ...layer, paint: { ...layer.paint, 'fill-color': '#141d20' } };
      }
      return { ...layer, paint: { ...layer.paint, 'fill-color': '#131c1f' } };
    }

    if (layer.type === 'fill-extrusion') {
      return {
        ...layer,
        paint: { ...layer.paint, 'fill-extrusion-color': '#1d282c', 'fill-extrusion-opacity': 0.7 },
      };
    }

    if (layer.type === 'line') {
      if (srcLayer === 'waterway') {
        return { ...layer, paint: { ...layer.paint, 'line-color': '#0c2e38' } };
      }
      if (srcLayer === 'boundary') {
        return { ...layer, paint: { ...layer.paint, 'line-color': '#2f4549' } };
      }
      if (srcLayer === 'transportation') {
        if (id.includes('casing')) {
          return { ...layer, paint: { ...layer.paint, 'line-color': '#0c1214' } };
        }
        if (id.includes('motorway') || id.includes('trunk')) {
          return { ...layer, paint: { ...layer.paint, 'line-color': '#38585d' } };
        }
        if (id.includes('primary') || id.includes('secondary') || id.includes('tertiary')) {
          return { ...layer, paint: { ...layer.paint, 'line-color': '#2c4146' } };
        }
        return { ...layer, paint: { ...layer.paint, 'line-color': '#213034' } };
      }
      return { ...layer, paint: { ...layer.paint, 'line-color': '#1f2e32' } };
    }

    if (layer.type === 'symbol') {
      const isPoi = srcLayer === 'poi';
      const isWater = srcLayer === 'water_name' || srcLayer === 'waterway';
      const textColor = isWater ? '#6bb8c9' : isPoi ? '#cdeae7' : '#e6efef';
      return {
        ...layer,
        paint: {
          ...layer.paint,
          'text-color': textColor,
          'text-halo-color': '#0c1315',
          'text-halo-width': 1.4,
        },
      };
    }

    return layer;
  });

  return cloned;
}

function readDocumentTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light';
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'dark') return 'dark';
  if (attr === 'light') return 'light';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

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

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function pointToPolylineMeters(
  lat: number,
  lon: number,
  coords: [number, number][],
): { distanceMeters: number; routeProgress: number } {
  if (coords.length < 2) {
    return { distanceMeters: Number.POSITIVE_INFINITY, routeProgress: 0 };
  }
  const metersPerDegLat = 111_320;
  const metersPerDegLon = 111_320 * Math.cos((lat * Math.PI) / 180);

  let totalLength = 0;
  const segLengths: number[] = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const [lon1, lat1] = coords[i]!;
    const [lon2, lat2] = coords[i + 1]!;
    const len = haversineMeters(lat1, lon1, lat2, lon2);
    segLengths.push(len);
    totalLength += len;
  }

  let minDist = Number.POSITIVE_INFINITY;
  let bestAlong = 0;
  let accumulated = 0;

  for (let i = 0; i < coords.length - 1; i++) {
    const [lon1, lat1] = coords[i]!;
    const [lon2, lat2] = coords[i + 1]!;
    const ax = (lon1 - lon) * metersPerDegLon;
    const ay = (lat1 - lat) * metersPerDegLat;
    const bx = (lon2 - lon) * metersPerDegLon;
    const by = (lat2 - lat) * metersPerDegLat;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, (-ax * dx - ay * dy) / lenSq)) : 0;
    const dist = Math.hypot(ax + t * dx, ay + t * dy);
    if (dist < minDist) {
      minDist = dist;
      bestAlong = accumulated + t * (segLengths[i] ?? 0);
    }
    accumulated += segLengths[i] ?? 0;
  }

  return {
    distanceMeters: Math.round(minDist),
    routeProgress: totalLength > 0 ? Math.max(0, Math.min(1, bestAlong / totalLength)) : 0,
  };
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
    geometry: GeoJSON.Geometry;
    properties?: Record<string, unknown> | null;
    sourceLayer?: string;
    id?: string | number;
  }> = [];

  // 1. All OSM POIs in loaded vector tiles (includes POIs whose labels are hidden by zoom/collision)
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

  // 2. Rendered clickable landmark/place labels currently visible on the map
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

    // Skip generic administrative/country/road labels; focus on real POIs & tourist spots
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

  // Sort by closeness to the road & route progress
  results.sort(
    (a, b) =>
      (a.distanceFromRouteMeters ?? Infinity) - (b.distanceFromRouteMeters ?? Infinity) ||
      a.routeProgress - b.routeProgress,
  );

  return results.slice(0, 50);
}

const ROUTE_SOURCE_ID = 'coastline-planner-route';
const ROUTE_HALO_ID = 'coastline-planner-route-halo';
const ROUTE_LINE_ID = 'coastline-planner-route-line';

function syncRouteLayers(
  map: MapLibreMap,
  geometry: GeoJsonLineString | null,
  isDemoGeometry: boolean,
  isDark: boolean,
) {
  const data = {
    type: 'Feature' as const,
    properties: {},
    geometry: geometry ?? { type: 'LineString' as const, coordinates: [] },
  };
  const routeColor = isDark ? '#5fd0c6' : '#0e6e6a';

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
        'line-opacity': isDark ? 0.28 : 0.2,
      },
    });
  } else {
    map.setPaintProperty(ROUTE_HALO_ID, 'line-color', routeColor);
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
        'line-opacity': 0.96,
        ...(isDemoGeometry ? { 'line-dasharray': [2, 2] } : {}),
      },
    });
  } else {
    map.setPaintProperty(ROUTE_LINE_ID, 'line-color', routeColor);
    map.setPaintProperty(ROUTE_LINE_ID, 'line-dasharray', isDemoGeometry ? [2, 2] : undefined);
  }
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
}: TourPlannerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>(readDocumentTheme);
  const [baseLayer, setBaseLayer] = useState<'vector' | 'satellite'>('vector');
  const [styleLoaded, setStyleLoaded] = useState(false);

  const onClickMapPlaceRef = useRef(onClickMapPlace);
  onClickMapPlaceRef.current = onClickMapPlace;
  const onDiscoverMapPlacesRef = useRef(onDiscoverMapPlaces);
  onDiscoverMapPlacesRef.current = onDiscoverMapPlaces;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  // Observe Coastline light/dark theme attribute
  useEffect(() => {
    const sync = () => setTheme(readDocumentTheme());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  // Initialize MapLibre once
  useEffect(() => {
    if (!containerRef.current) return;
    setWorkerUrl('/maplibre-gl-worker.mjs');

    let disposed = false;
    const initialCenter: [number, number] = flyToTarget
      ? [flyToTarget.longitude, flyToTarget.latitude]
      : origin
        ? [origin.longitude, origin.latitude]
        : [91.978, 21.422];

    const map = new MapLibreMap({
      container: containerRef.current,
      style: SATELLITE_STYLE, // Replaced immediately once Liberty style loads
      center: initialCenter,
      zoom: flyToTarget?.zoom ?? 13.2,
      attributionControl: { compact: true },
    });

    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.on('style.load', () => {
      if (!disposed) setStyleLoaded(true);
    });

    const getExistingClickableLayers = () =>
      CLICKABLE_SYMBOL_LAYERS.filter((id) => Boolean(map.getLayer(id)));

    // Pointer cursor when hovering over any real place name on the vector map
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

    // Click any real place name/icon already drawn on the map -> trigger Action Card
    map.on('click', (e) => {
      if (readOnlyRef.current || !onClickMapPlaceRef.current) return;
      const layers = getExistingClickableLayers();
      if (layers.length === 0) return;

      const hits = map.queryRenderedFeatures(
        [
          [e.point.x - 8, e.point.y - 8],
          [e.point.x + 8, e.point.y + 8],
        ],
        { layers },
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
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Load & apply themed OpenFreeMap Liberty vector style (or Satellite)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    let cancelled = false;
    setStyleLoaded(false);

    if (baseLayer === 'satellite') {
      map.setStyle(SATELLITE_STYLE);
      return;
    }

    fetchLibertyStyle()
      .then((liberty) => {
        if (cancelled) return;
        map.setStyle(themeLibertyStyle(liberty, theme));
      })
      .catch(() => {
        if (!cancelled) map.setStyle(SATELLITE_STYLE);
      });

    return () => {
      cancelled = true;
    };
  }, [theme, baseLayer]);

  // Smooth flyTo when destination tab or search result is chosen
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    map.flyTo({
      center: [flyToTarget.longitude, flyToTarget.latitude],
      zoom: flyToTarget.zoom,
      duration: 650,
    });
  }, [flyToTarget]);

  // Sync route polyline, fit bounds, and harvest real OpenStreetMap POIs along the route from vector tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoaded) return;

    syncRouteLayers(map, geometry, isDemoGeometry, theme === 'dark');

    if (!geometry || geometry.coordinates.length < 2) {
      onDiscoverMapPlacesRef.current?.([]);
      return;
    }

    const bounds = new LngLatBounds();
    for (const [lon, lat] of geometry.coordinates) {
      bounds.extend([lon, lat]);
    }
    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, { padding: 76, maxZoom: 15, duration: 550 });
    }

    if (baseLayer !== 'vector' || !onDiscoverMapPlacesRef.current) return;

    const harvest = () => {
      const places = discoverVectorPlacesAlongRoute(map, geometry);
      if (places.length > 0) {
        onDiscoverMapPlacesRef.current?.(places);
      }
    };

    // Harvest once tiles settle after fitBounds, and again on map idle/zoom so zoomed-in POIs appear too
    map.on('idle', harvest);
    const initialTimer = window.setTimeout(harvest, 750);
    return () => {
      map.off('idle', harvest);
      window.clearTimeout(initialTimer);
    };
  }, [styleLoaded, geometry, isDemoGeometry, theme, baseLayer]);

  // Render ONLY the tourist's chosen route markers (A, 1, 2..., B) + active clicked focus pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const isDark = theme === 'dark' || baseLayer === 'satellite';

    const addPillMarker = (
      badgeText: string,
      title: string,
      bg: string,
      fg: string,
      lon: number,
      lat: number,
      zIndex: number,
    ) => {
      const el = document.createElement('div');
      el.title = title;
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
      el.style.border = `2px solid ${isDark ? '#0f1415' : '#ffffff'}`;
      el.style.boxShadow = '0 8px 22px rgba(6, 20, 19, 0.36)';
      el.style.zIndex = String(zIndex);

      const badge = document.createElement('span');
      badge.textContent = badgeText;
      badge.style.width = '20px';
      badge.style.height = '20px';
      badge.style.borderRadius = '9999px';
      badge.style.display = 'grid';
      badge.style.placeItems = 'center';
      badge.style.fontSize = '11px';
      badge.style.fontWeight = '800';
      badge.style.background = 'rgba(0,0,0,0.22)';
      badge.style.color = '#ffffff';

      const label = document.createElement('span');
      label.textContent = title.length > 22 ? `${title.slice(0, 20)}…` : title;

      el.appendChild(badge);
      el.appendChild(label);
      markersRef.current.push(new Marker({ element: el }).setLngLat([lon, lat]).addTo(map));
    };

    if (origin) {
      addPillMarker('A', origin.name, '#16a34a', '#ffffff', origin.longitude, origin.latitude, 20);
    }

    checkpoints.forEach((cp, index) => {
      addPillMarker(
        String(index + 1),
        cp.name,
        isDark ? '#5fd0c6' : '#0e6e6a',
        isDark ? '#00302d' : '#ffffff',
        cp.longitude,
        cp.latitude,
        18,
      );
    });

    if (destination) {
      addPillMarker(
        'B',
        destination.name,
        '#e11d48',
        '#ffffff',
        destination.longitude,
        destination.latitude,
        20,
      );
    }

    // Subtle focus ring on the currently clicked real map place (if not already A/B/Checkpoint)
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
      ring.style.background = 'rgba(232, 169, 58, 0.25)';
      ring.style.border = '3px solid #e8a93a';
      ring.style.boxShadow = '0 0 0 6px rgba(232, 169, 58, 0.18)';
      markersRef.current.push(
        new Marker({ element: ring })
          .setLngLat([activePlace.longitude, activePlace.latitude])
          .addTo(map),
      );
    }
  }, [origin, checkpoints, destination, activePlace, theme, baseLayer]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-surface-alt">
      <div ref={containerRef} className="h-full w-full" />

      {/* Minimal Coastline Map | Satellite toggle */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 flex items-center gap-2">
        <div className="pointer-events-auto inline-flex rounded-full border border-line bg-surface/90 p-1 text-xs shadow-sm backdrop-blur-md">
          <button
            type="button"
            onClick={() => setBaseLayer('vector')}
            className={`rounded-full px-3 py-1 font-semibold transition ${
              baseLayer === 'vector' ? 'bg-primary text-on-primary' : 'text-fg hover:bg-surface-alt'
            }`}
          >
            Map
          </button>
          <button
            type="button"
            onClick={() => setBaseLayer('satellite')}
            className={`rounded-full px-3 py-1 font-semibold transition ${
              baseLayer === 'satellite'
                ? 'bg-primary text-on-primary'
                : 'text-fg hover:bg-surface-alt'
            }`}
          >
            Satellite
          </button>
        </div>

        {!readOnly ? (
          <span className="hidden rounded-full border border-line bg-surface/90 px-3 py-1.5 text-[11px] font-medium text-muted shadow-sm backdrop-blur-md md:inline-block">
            Click any place name on the map to add it to your route
          </span>
        ) : null}
      </div>
    </div>
  );
}
