import { Map as MapLibreMap, setWorkerUrl, type MapOptions } from 'maplibre-gl';
import {
  DEM_SHADE_SOURCE_ID,
  DEM_SOURCE_ID,
  HILLSHADE_LAYER_ID,
  demSource,
  hillshadeLayer,
  readTerrainPalette,
  terrainStyle,
  terrainTransformRequest,
} from './terrain';

/**
 * Creates a MapLibre map on the shared terrain style (relief, hillshade and 3D terrain). Only the
 * lazily loaded scene chunks import this file. Throws when WebGL cannot start; callers fall back.
 */
export function createSceneMap(
  options: Omit<MapOptions, 'style' | 'transformRequest'> & { exaggeration?: number },
): MapLibreMap {
  const { exaggeration, ...rest } = options;
  setWorkerUrl('/maplibre-gl-worker.mjs');
  const map = new MapLibreMap({
    attributionControl: { compact: true },
    maxPitch: 75,
    ...rest,
    style: terrainStyle({
      origin: window.location.origin,
      palette: readTerrainPalette(),
      exaggeration,
    }),
    transformRequest: terrainTransformRequest,
  });
  // A terrain tile outside the bundled areas cannot load offline; the scene keeps rendering with
  // flat ground there. Listening stops MapLibre logging each miss as a console error.
  map.on('error', () => {});
  return map;
}

/**
 * Adds the DEM, a soft hillshade under the first label layer and 3D terrain to whatever style the
 * map has loaded (the planner's vector or satellite basemap). Safe to call after every
 * `style.load`: it skips what the style already has.
 */
export function addTerrainToStyle(map: MapLibreMap, exaggeration = 1.3): void {
  const origin = window.location.origin;
  if (!map.getSource(DEM_SOURCE_ID)) map.addSource(DEM_SOURCE_ID, demSource(origin));
  if (!map.getSource(DEM_SHADE_SOURCE_ID)) map.addSource(DEM_SHADE_SOURCE_ID, demSource(origin));
  if (!map.getLayer(HILLSHADE_LAYER_ID)) {
    const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    map.addLayer(hillshadeLayer(readTerrainPalette(), 0.3), firstSymbol);
  }
  if (!map.getTerrain()) map.setTerrain({ source: DEM_SOURCE_ID, exaggeration });
}

/** The offline basemap: relief and hillshade from the bundled DEM, no other tiles. */
export function offlineTerrainStyle(exaggeration = 1.3) {
  return terrainStyle({
    origin: window.location.origin,
    palette: readTerrainPalette(),
    exaggeration,
  });
}
