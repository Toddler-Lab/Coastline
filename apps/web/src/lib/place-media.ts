/** Places are selected by the API. Missing media gets a neutral platform image. */
export function placeHero(place: { heroMediaId?: string | null }): string {
  return place.heroMediaId
    ? `/api/v1/media/${encodeURIComponent(place.heroMediaId)}?size=full`
    : '/media/places/bd_cinematic_poster.webp';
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
