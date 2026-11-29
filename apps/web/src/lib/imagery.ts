/**
 * Real aerial imagery of a place, built from Esri World Imagery tiles (the same
 * source the sunbed map uses). Used when a listing or spot has no local photo.
 */

const VENUE_FALLBACK_BY_CODE: Record<string, string> = {
  'SUG-SEAFOOD': '/media/places/coxs_sugandha.webp',
  'KOL-KITKOT': '/media/places/coxs_kolatoli.webp',
  'LAB-BENGALI': '/media/places/coxs_laboni.webp',
  'MAR-SHUTKI': '/media/places/coxs_himchari_coast.webp',
};

const POINT_FALLBACK_IMAGES: Record<string, string> = {
  LAB: '/media/places/coxs_laboni.webp',
  SUG: '/media/places/coxs_sugandha.webp',
  KOL: '/media/places/coxs_kolatoli.webp',
  HIM: '/media/places/coxs_himchari_aerial.webp',
  INA: '/media/places/coxs_inani.webp',
  TEK: '/media/places/coxs_himchari_coast.webp',
};

/** Local coastal photography fallback when a dining venue has no uploaded imageUrl. */
export function venueFallbackImage(venue: {
  code?: string | null;
  beachPointCode?: string | null;
  spotSlug?: string | null;
}): string {
  if (venue.code && VENUE_FALLBACK_BY_CODE[venue.code]) {
    return VENUE_FALLBACK_BY_CODE[venue.code];
  }
  if (venue.beachPointCode) {
    const key = venue.beachPointCode.toUpperCase();
    if (POINT_FALLBACK_IMAGES[key]) return POINT_FALLBACK_IMAGES[key];
  }
  if (venue.spotSlug) {
    if (venue.spotSlug.includes('sugandha')) return '/media/places/coxs_sugandha.webp';
    if (venue.spotSlug.includes('kolatoli')) return '/media/places/coxs_kolatoli.webp';
    if (venue.spotSlug.includes('laboni')) return '/media/places/coxs_laboni.webp';
    if (venue.spotSlug.includes('inani')) return '/media/places/coxs_inani.webp';
    if (venue.spotSlug.includes('himchari')) return '/media/places/coxs_himchari_aerial.webp';
  }
  return '/media/places/coxs_beach_waves.webp';
}

const TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile';

export interface TileMosaic {
  cols: number;
  rows: number;
  tiles: string[];
}

function lonToTileX(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * 2 ** zoom;
}

function latToTileY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** zoom;
}

/** A cols x rows block of tiles centred on the coordinate. */
export function tileMosaic(
  latitude: number,
  longitude: number,
  zoom: number,
  cols = 4,
  rows = 3,
): TileMosaic {
  const x0 = Math.floor(lonToTileX(longitude, zoom) - cols / 2 + 0.5);
  const y0 = Math.floor(latToTileY(latitude, zoom) - rows / 2 + 0.5);
  const tiles: string[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      tiles.push(`${TILE_URL}/${zoom}/${y0 + row}/${x0 + col}`);
    }
  }
  return { cols, rows, tiles };
}
