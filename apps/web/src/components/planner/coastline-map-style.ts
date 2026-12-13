import type { ListedPlannerPlaceDto } from '@coastline/api-contracts';
import type {
  FilterSpecification,
  LayerSpecification,
  StyleSpecification,
} from '@maplibre/maplibre-gl-style-spec';
import type { Map as MapLibreMap } from 'maplibre-gl';

export type PlannerMapFilter =
  | 'ALL'
  | 'COASTLINE'
  | 'SPOTS'
  | 'FOOD'
  | 'STAYS'
  | 'TRANSPORT'
  | 'NATURE';

export const COASTLINE_OSM_POI_LAYER_ID = 'coastline-osm-poi';

const OPENFREEMAP_VECTOR_SOURCE_URL = 'https://tiles.openfreemap.org/planet';
const OPENFREEMAP_GLYPHS_URL = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';

const COASTLINE_GROUND = '#F7F8F6';
const COASTLINE_SURFACE = '#FFFFFF';
const COASTLINE_SURFACE_ALT = '#F0F3F1';
const COASTLINE_INK = '#14201B';
const COASTLINE_MUTED = '#56625C';
const COASTLINE_LINE = '#E2E7E4';
const COASTLINE_WATER = '#DCEAE4';
const COASTLINE_NATURE = '#EDF2EE';
const COASTLINE_SAND = '#F3EFE6';
const COASTLINE_BUILDING = '#ECEFE9';
const COASTLINE_ROAD_MAJOR_CASING = '#D5DDD9';

const OSM_POI_CLASSES_BY_FILTER: Record<
  Exclude<PlannerMapFilter, 'ALL' | 'COASTLINE'>,
  readonly string[]
> = {
  SPOTS: ['beach', 'museum', 'monument', 'viewpoint', 'attraction', 'castle'],
  FOOD: ['restaurant', 'cafe', 'fast_food', 'bakery'],
  STAYS: ['hotel', 'lodging', 'guest_house', 'hostel', 'resort'],
  TRANSPORT: [
    'bus_station',
    'ferry_terminal',
    'aerodrome',
    'railway_station',
    'bus',
    'railway',
    'harbor',
  ],
  NATURE: ['park', 'beach', 'garden', 'nature_reserve', 'national_park'],
};

const ALL_TOURIST_OSM_POI_CLASSES: readonly string[] = Array.from(
  new Set(Object.values(OSM_POI_CLASSES_BY_FILTER).flat()),
);

function buildOsmPoiFilter(
  filter: Exclude<PlannerMapFilter, 'COASTLINE'>,
): FilterSpecification {
  const classes =
    filter === 'ALL' ? ALL_TOURIST_OSM_POI_CLASSES : OSM_POI_CLASSES_BY_FILTER[filter];
  return [
    'any',
    ['in', ['get', 'class'], ['literal', [...classes]]],
    ['in', ['get', 'subclass'], ['literal', [...classes]]],
  ];
}

const NAME_TEXT_FIELD: ['coalesce', ...unknown[]] = [
  'coalesce',
  ['get', 'name:en'],
  ['get', 'name'],
  ['get', 'name:latin'],
  '',
];

function buildVectorLayers(): LayerSpecification[] {
  return [
    {
      id: 'background',
      type: 'background',
      paint: {
        'background-color': COASTLINE_GROUND,
      },
    },
    {
      id: 'landuse-residential',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'commercial']]],
      paint: {
        'fill-color': COASTLINE_SURFACE_ALT,
        'fill-opacity': 0.55,
      },
    },
    {
      id: 'landcover-nature',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['wood', 'forest', 'grass', 'wetland']]],
      paint: {
        'fill-color': COASTLINE_NATURE,
        'fill-opacity': 0.85,
      },
    },
    {
      id: 'landcover-sand',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'sand'],
      paint: {
        'fill-color': COASTLINE_SAND,
        'fill-opacity': 0.9,
      },
    },
    {
      id: 'park',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'park',
      paint: {
        'fill-color': COASTLINE_NATURE,
        'fill-opacity': 0.85,
      },
    },
    {
      id: 'landuse-park',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['park', 'cemetery', 'recreation_ground']]],
      paint: {
        'fill-color': COASTLINE_NATURE,
        'fill-opacity': 0.85,
      },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      paint: {
        'fill-color': COASTLINE_WATER,
      },
    },
    {
      id: 'waterway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'waterway',
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': COASTLINE_WATER,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1, 14, 3],
      },
    },
    {
      id: 'building',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 14,
      paint: {
        'fill-color': COASTLINE_BUILDING,
        'fill-outline-color': COASTLINE_LINE,
        'fill-opacity': 0.75,
      },
    },
    {
      id: 'road-minor-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'track', 'path']]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': COASTLINE_LINE,
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1.5, 16, 6],
      },
    },
    {
      id: 'road-minor',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'track', 'path']]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': COASTLINE_SURFACE,
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.8, 16, 4.2],
      },
    },
    {
      id: 'road-secondary-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 9,
      filter: ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary']]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': COASTLINE_LINE,
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.8, 16, 9],
      },
    },
    {
      id: 'road-secondary',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      minzoom: 9,
      filter: ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary']]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': COASTLINE_SURFACE,
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 16, 6.8],
      },
    },
    {
      id: 'road-primary-casing',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': COASTLINE_ROAD_MAJOR_CASING,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.5, 16, 12],
      },
    },
    {
      id: 'road-primary',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': COASTLINE_SURFACE,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.8, 16, 9.2],
      },
    },
    {
      id: 'boundary-admin',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'boundary',
      filter: ['<=', ['get', 'admin_level'], 4],
      paint: {
        'line-color': COASTLINE_ROAD_MAJOR_CASING,
        'line-width': 1,
        'line-dasharray': [3, 2],
      },
    },
    {
      id: 'water-name-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'water_name',
      layout: {
        'text-field': NAME_TEXT_FIELD as never,
        'text-font': ['Noto Sans Italic'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 11, 14, 14],
        'text-max-width': 8,
      },
      paint: {
        'text-color': COASTLINE_INK,
        'text-opacity': 0.72,
        'text-halo-color': COASTLINE_WATER,
        'text-halo-width': 1.5,
      },
    },
    {
      id: 'road-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'transportation_name',
      minzoom: 12,
      layout: {
        'symbol-placement': 'line',
        'text-field': NAME_TEXT_FIELD as never,
        'text-font': ['Noto Sans Regular'],
        'text-size': 10.5,
      },
      paint: {
        'text-color': COASTLINE_MUTED,
        'text-halo-color': COASTLINE_GROUND,
        'text-halo-width': 1.4,
      },
    },
    {
      id: 'place-area-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      minzoom: 10,
      filter: [
        'in',
        ['get', 'class'],
        ['literal', ['village', 'suburb', 'quarter', 'neighbourhood', 'hamlet', 'island']],
      ],
      layout: {
        'text-field': NAME_TEXT_FIELD as never,
        'text-font': ['Noto Sans Regular'],
        'text-size': 11.5,
        'text-max-width': 9,
      },
      paint: {
        'text-color': COASTLINE_MUTED,
        'text-halo-color': COASTLINE_GROUND,
        'text-halo-width': 1.5,
      },
    },
    {
      id: 'place-town-city-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
      layout: {
        'text-field': NAME_TEXT_FIELD as never,
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 6, 12, 13, 16],
        'text-max-width': 9,
      },
      paint: {
        'text-color': COASTLINE_INK,
        'text-halo-color': COASTLINE_GROUND,
        'text-halo-width': 1.8,
      },
    },
    {
      id: COASTLINE_OSM_POI_LAYER_ID,
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'poi',
      minzoom: 12,
      filter: buildOsmPoiFilter('ALL'),
      layout: {
        visibility: 'visible',
        'text-field': NAME_TEXT_FIELD as never,
        'text-font': ['Noto Sans Regular'],
        'text-size': 11,
        'text-anchor': 'top',
        'text-offset': [0, 0.35],
        'text-max-width': 10,
      },
      paint: {
        'text-color': COASTLINE_MUTED,
        'text-halo-color': COASTLINE_GROUND,
        'text-halo-width': 1.5,
      },
    },
  ];
}

/**
 * Builds the flat, Coastline-themed MapLibre vector style using OpenFreeMap tiles
 * and tourist-only OSM POI filtering.
 */
export function buildCoastlinePlannerStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'Coastline Light',
    sources: {
      openmaptiles: {
        type: 'vector',
        url: OPENFREEMAP_VECTOR_SOURCE_URL,
      },
    },
    glyphs: OPENFREEMAP_GLYPHS_URL,
    layers: buildVectorLayers(),
  };
}

/**
 * Builds an offline-safe flat Coastline fallback style with zero external sources
 * or network requests.
 */
export function buildOfflinePlannerStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'Coastline Offline Light',
    sources: {},
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: {
          'background-color': COASTLINE_GROUND,
        },
      },
    ],
  };
}

/**
 * Applies the active planner filter chip to the OSM POI vector layer while keeping
 * orientation layers (towns, areas, roads, water) visible.
 */
export function applyPlannerMapFilter(map: MapLibreMap, filter: PlannerMapFilter): void {
  if (!map.getLayer(COASTLINE_OSM_POI_LAYER_ID)) {
    return;
  }

  if (filter === 'COASTLINE') {
    map.setLayoutProperty(COASTLINE_OSM_POI_LAYER_ID, 'visibility', 'none');
    return;
  }

  map.setLayoutProperty(COASTLINE_OSM_POI_LAYER_ID, 'visibility', 'visible');
  map.setFilter(COASTLINE_OSM_POI_LAYER_ID, buildOsmPoiFilter(filter));
}

/**
 * Predicate deciding whether a Coastline or general catalog place matches the
 * active planner filter chip.
 */
export function matchesPlannerFilter(
  place: Pick<ListedPlannerPlaceDto, 'category' | 'kind' | 'listingType'>,
  filter: PlannerMapFilter,
): boolean {
  switch (filter) {
    case 'ALL':
      return true;
    case 'COASTLINE':
      return place.kind === 'COASTLINE_LISTING';
    case 'STAYS':
      return place.listingType === 'STAY';
    case 'FOOD':
      return place.listingType === 'DINING' || place.category === 'FOOD';
    case 'SPOTS':
      return (
        place.listingType === 'SPOT' ||
        place.listingType === 'ACTIVITY' ||
        place.category === 'TOURIST_SPOT' ||
        place.category === 'VIEWPOINT' ||
        place.category === 'CULTURE'
      );
    case 'NATURE':
      return place.category === 'NATURE';
    case 'TRANSPORT':
      return (
        place.category === 'FACILITY' &&
        place.listingType !== 'STAY' &&
        place.listingType !== 'DINING' &&
        place.listingType !== 'ACTIVITY' &&
        place.listingType !== 'SPOT'
      );
  }
}
