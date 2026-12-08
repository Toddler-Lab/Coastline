import type {
  TourStopCandidateDto,
  TourStopCategory,
  TourScheduleDto,
} from '@coastline/api-contracts';
/** All estimates use visitor-specified visit time; unknown road travel time stays unknown. */
export function rankAndSchedule(
  candidates: TourStopCandidateDto[],
  travelSeconds: number | null,
  availableMinutes = 240,
  interests: TourStopCategory[] = [],
  visitMinutes = 30,
): { candidates: TourStopCandidateDto[]; schedule: TourScheduleDto } {
  const ranked = [...candidates].sort(
    (a, b) =>
      Number(interests.includes(b.category)) - Number(interests.includes(a.category)) ||
      (a.distanceFromRouteMeters ?? Infinity) - (b.distanceFromRouteMeters ?? Infinity) ||
      Number(b.freshness === 'RECENT') - Number(a.freshness === 'RECENT') ||
      a.routeProgress - b.routeProgress ||
      a.candidateId.localeCompare(b.candidateId),
  );
  const travelMinutes = travelSeconds === null ? null : Math.ceil(travelSeconds / 60);
  const slots = Math.max(
    0,
    Math.min(8, Math.floor((availableMinutes - (travelMinutes ?? 0)) / visitMinutes)),
  );
  const chosen = ranked
    .slice(0, slots)
    .sort(
      (a, b) => a.routeProgress - b.routeProgress || a.candidateId.localeCompare(b.candidateId),
    );
  return {
    candidates: ranked,
    schedule: {
      availableMinutes,
      travelMinutes,
      visitMinutes,
      totalMinutes: travelMinutes === null ? null : travelMinutes + chosen.length * visitMinutes,
      exceedsAvailableTime: travelMinutes === null ? null : travelMinutes > availableMinutes,
      stops: chosen.map((c, i) => ({
        candidateId: c.candidateId,
        arrivalOffsetMinutes:
          travelMinutes === null
            ? null
            : Math.round(c.routeProgress * travelMinutes) + i * visitMinutes,
        visitMinutes,
        reasonCode: interests.includes(c.category) ? 'MATCHES_INTEREST' : 'ALONG_ROUTE',
      })),
    },
  };
}
