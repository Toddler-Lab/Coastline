/**
 * The neutral stand-in for a place or listing with no photo of its own. It never shows another
 * place: a hill photo on a sea beach misleads the visitor (DESIGN.md: real place photography only).
 */
export const PLACE_PLACEHOLDER = '/media/places/placeholder.svg';

/**
 * Credited Wikimedia Commons photos of the place itself (`public/media/CREDITS.md`), keyed by
 * destination or spot slug. They stand in until the operator uploads a hero photo; an uploaded
 * `heroMediaId` always wins. A slug without its own photo gets the neutral placeholder.
 */
const LOCAL_PLACE_PHOTOS: Record<string, string> = {
  // Destinations
  'coxs-bazar': 'hero_saintmartin_sunrise',
  sylhet: 'sylhet_ratargul_boats',
  rangamati: 'rangamati_kaptai_islands',
  bandarban: 'bandarban_golden_temple',
  sundarbans: 'sundarbans_aerial',
  // Spots
  'saint-martins-island': 'coxs_saintmartin',
  himchari: 'coxs_himchari_aerial',
  'inani-beach': 'coxs_inani',
  'laboni-beach': 'coxs_laboni',
  'kolatoli-beach': 'coxs_kolatoli',
  'sugandha-beach': 'coxs_sugandha',
  ratargul: 'sylhet_ratargul_aerial',
  jaflong: 'sylhet_jaflong',
  bichanakandi: 'sylhet_bichanakandi',
  'kaptai-lake': 'rangamati_kaptai_lake',
  'hanging-bridge': 'rangamati_hanging_bridge',
  'sajek-valley': 'rangamati_sajek',
  nilgiri: 'bandarban_nilgiri',
  'boga-lake': 'bandarban_boga',
};

type PlaceMediaRef = { slug?: string | null; heroMediaId?: string | null };

/** A photo of this place (uploaded, else its own credited photo), or null when there is none. */
export function placePhoto(place: PlaceMediaRef): string | null {
  if (place.heroMediaId) {
    return `/api/v1/media/${encodeURIComponent(place.heroMediaId)}?size=full`;
  }
  const local = place.slug ? LOCAL_PLACE_PHOTOS[place.slug] : undefined;
  return local ? `/media/places/${local}.webp` : null;
}

/** Places are selected by the API. A place without a photo gets the neutral placeholder. */
export function placeHero(place: PlaceMediaRef): string {
  return placePhoto(place) ?? PLACE_PLACEHOLDER;
}

/**
 * The optional desktop "Watch flyover" clip for a destination (design.md §7.2). Drone video is no
 * longer a backdrop (ADR-004); these local clips stay until each destination's flyover moves to
 * object storage (ux-overhaul-plan.md §5). A destination without a clip shows no button.
 */
const FLYOVERS: Record<string, string> = {
  'coxs-bazar': '/media/video/coxs_bazar.mp4',
  sylhet: '/media/video/sylhet.mp4',
  rangamati: '/media/video/rangamati_lake.mp4',
  bandarban: '/media/video/bandarban.mp4',
  sundarbans: '/media/video/sundarbans.mp4',
};

export function placeFlyover(destinationSlug: string): string | null {
  return FLYOVERS[destinationSlug] ?? null;
}
