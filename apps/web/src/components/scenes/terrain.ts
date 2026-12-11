/**
 * Shared terrain for the three WebGL scenes (design.md §3.6, WP-46): the home 3D map, the
 * destination spot terrain and the planner map.
 *
 * Elevation comes from the AWS Open Data "Terrain Tiles" (Terrarium encoding). A low-resolution
 * set for Bangladesh and the seeded destinations is bundled under `public/terrain`, so scenes
 * render offline and in fixture mode; any other tile is fetched from AWS. The source is capped at
 * TERRAIN_MAX_ZOOM, which also caps tile requests (design.md §12).
 *
 * This module holds no MapLibre runtime code, so it can be imported outside the lazy map chunk.
 */
import type {
  LayerSpecification,
  RasterDEMSourceSpecification,
  StyleSpecification,
} from '@maplibre/maplibre-gl-style-spec';
import { BUNDLED_TERRAIN_TILES } from './terrain-tiles.generated';

export const TERRAIN_MAX_ZOOM = 10;
/**
 * Base URL of the hosted Terrarium tiles used for anything not bundled (`{base}/{z}/{x}/{y}.png`).
 * Set `NEXT_PUBLIC_TERRAIN_TILES_URL` at build time to use another free, attributed source.
 */
export const TERRAIN_REMOTE_URL =
  process.env.NEXT_PUBLIC_TERRAIN_TILES_URL?.replace(/\/+$/, '') ||
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
export const TERRAIN_ATTRIBUTION =
  'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a> (Mapzen, AWS Open Data)';

/** Source for the 3D surface. */
export const DEM_SOURCE_ID = 'coastline-dem';
/** Separate source for relief and hillshade; MapLibre advises against sharing it with terrain. */
export const DEM_SHADE_SOURCE_ID = 'coastline-dem-shade';
export const HILLSHADE_LAYER_ID = 'coastline-hillshade';

const LOCAL_TILE = /\/terrain\/(\d+)\/(\d+)\/(\d+)\.png$/;
const bundled = new Set(BUNDLED_TERRAIN_TILES);

/** A bundled tile keeps its local URL; any other terrain tile goes to AWS. */
export function resolveTerrainTileUrl(url: string): string {
  const match = LOCAL_TILE.exec(url);
  if (!match) return url;
  const key = `${match[1]}/${match[2]}/${match[3]}`;
  return bundled.has(key) ? url : `${TERRAIN_REMOTE_URL}/${key}.png`;
}

/** MapLibre `transformRequest` that applies `resolveTerrainTileUrl`. */
export function terrainTransformRequest(url: string): { url: string } {
  return { url: resolveTerrainTileUrl(url) };
}

export function demSource(origin: string): RasterDEMSourceSpecification {
  return {
    type: 'raster-dem',
    tiles: [`${origin}/terrain/{z}/{x}/{y}.png`],
    encoding: 'terrarium',
    tileSize: 256,
    maxzoom: TERRAIN_MAX_ZOOM,
    attribution: TERRAIN_ATTRIBUTION,
  };
}

/** Colours for the relief, taken from the design tokens at runtime (see `readTerrainPalette`). */
export interface TerrainPalette {
  background: string;
  sea: string;
  shore: string;
  lowland: string;
  hill: string;
  ridge: string;
  shadow: string;
}

/** Blends a `#rrggbb` colour toward white; `amount` 0 keeps it, 1 gives white. */
export function tint(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = Number.parseInt(m[1]!, 16);
  const channel = (shift: number) => {
    const c = (n >> shift) & 255;
    return Math.round(c + (255 - c) * amount)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

/** Light, quiet relief built from the destination accents (design.md §3.2: decoration only). */
export function paletteFromTokens(read: (name: string) => string): TerrainPalette {
  const lake = read('--accent-lake');
  const forest = read('--accent-forest');
  const hill = read('--accent-hill');
  return {
    background: read('--bg'),
    sea: tint(lake, 0.72),
    shore: tint(forest, 0.86),
    lowland: tint(forest, 0.74),
    hill: tint(hill, 0.6),
    ridge: tint(hill, 0.4),
    shadow: read('--accent-neutral'),
  };
}

/** Reads the palette from `:root` custom properties. Browser only. */
export function readTerrainPalette(): TerrainPalette {
  const style = getComputedStyle(document.documentElement);
  return paletteFromTokens((name) => style.getPropertyValue(name).trim());
}

/** Elevation-coloured relief plus hillshade, drawn from the DEM alone (works offline). */
export function reliefLayers(palette: TerrainPalette): LayerSpecification[] {
  return [
    {
      id: 'coastline-relief',
      type: 'color-relief',
      source: DEM_SHADE_SOURCE_ID,
      paint: {
        'color-relief-color': [
          'interpolate',
          ['linear'],
          ['elevation'],
          -50,
          palette.sea,
          -1,
          palette.sea,
          0,
          palette.shore,
          15,
          palette.lowland,
          150,
          palette.hill,
          800,
          palette.ridge,
        ],
      },
    },
    hillshadeLayer(palette, 0.45),
  ];
}

export function hillshadeLayer(palette: TerrainPalette, exaggeration: number): LayerSpecification {
  return {
    id: HILLSHADE_LAYER_ID,
    type: 'hillshade',
    source: DEM_SHADE_SOURCE_ID,
    paint: {
      'hillshade-exaggeration': exaggeration,
      'hillshade-shadow-color': palette.shadow,
      'hillshade-highlight-color': palette.background,
      'hillshade-accent-color': palette.shadow,
    },
  };
}

/** A complete style: relief, hillshade and 3D terrain, with no basemap tiles. */
export function terrainStyle(opts: {
  origin: string;
  palette: TerrainPalette;
  exaggeration?: number;
}): StyleSpecification {
  return {
    version: 8,
    sources: {
      [DEM_SOURCE_ID]: demSource(opts.origin),
      [DEM_SHADE_SOURCE_ID]: demSource(opts.origin),
    },
    layers: [
      { id: 'coastline-bg', type: 'background', paint: { 'background-color': opts.palette.sea } },
      ...reliefLayers(opts.palette),
    ],
    terrain: { source: DEM_SOURCE_ID, exaggeration: opts.exaggeration ?? 1.5 },
  };
}
