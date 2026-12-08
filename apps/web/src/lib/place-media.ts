/** Places are selected by the API. Missing media gets a neutral platform image. */
export function placeHero(place: { heroMediaId?: string | null }): string {
  return place.heroMediaId
    ? `/api/v1/media/${encodeURIComponent(place.heroMediaId)}?size=full`
    : '/media/places/bd_cinematic_poster.webp';
}
