import {
  SPOT_PLACE_ID_PATTERN,
  type ComputeTourRouteResponse,
  type ListedPlannerPlaceDto,
  type VirtualGuideRouteContext,
} from '@coastline/api-contracts';
import type { RealMapPlace } from './tour-planner-map-inner';

/** Mirrors the API bounds on the guide route context. */
const MAX_PLACE_IDS = 12;
const MAX_UNLISTED = 12;

export interface BuildGuideRouteContextInput {
  origin: RealMapPlace | null;
  checkpoints: RealMapPlace[];
  destination: RealMapPlace | null;
  catalog: ListedPlannerPlaceDto[];
  routeData: ComputeTourRouteResponse | null;
}

function resolveCatalogueId(place: RealMapPlace, catalog: ListedPlannerPlaceDto[]): string | null {
  if (SPOT_PLACE_ID_PATTERN.test(place.id)) return place.id;
  if (!place.id.startsWith('spot:')) return null;
  const slug = place.id.slice('spot:'.length);
  if (!slug) return null;
  const match = catalog.find(
    (entry) =>
      SPOT_PLACE_ID_PATTERN.test(entry.id) &&
      entry.destinationName === place.subtitle &&
      entry.href.endsWith(`/s/${slug}`),
  );
  return match ? match.id : null;
}

/**
 * Turns the planner state into the guide's route context: catalogue IDs only, in route order
 * (origin, checkpoints, destination). Everything else is only counted.
 */
export function buildGuideRouteContext(
  input: BuildGuideRouteContextInput,
): VirtualGuideRouteContext | null {
  const points = [input.origin, ...input.checkpoints, input.destination].filter(
    (p): p is RealMapPlace => p !== null,
  );
  if (points.length === 0) return null;

  const placeIds: string[] = [];
  let unlisted = 0;
  for (const point of points) {
    const id = resolveCatalogueId(point, input.catalog);
    if (id && placeIds.length < MAX_PLACE_IDS) placeIds.push(id);
    else unlisted += 1;
  }

  const geometry: VirtualGuideRouteContext['geometry'] = input.routeData
    ? input.routeData.isDemoGeometry
      ? 'PREVIEW'
      : 'ROAD'
    : 'NONE';

  return { placeIds, unlistedPointCount: Math.min(unlisted, MAX_UNLISTED), geometry };
}
