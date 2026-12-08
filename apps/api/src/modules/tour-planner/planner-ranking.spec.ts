import { describe, it, expect } from 'vitest';
import type { TourStopCandidateDto } from '@coastline/api-contracts';
import { rankAndSchedule } from './planner-ranking';
const base: TourStopCandidateDto = {
  candidateId: 'a',
  name: 'A',
  category: 'FOOD',
  kind: 'GENERAL_PLACE',
  latitude: 24,
  longitude: 91,
  description: null,
  distanceFromRouteMeters: 10,
  routeProgress: 0.8,
  source: {
    name: 'Fixture',
    ref: 'a',
    url: null,
    attribution: 'Demo',
    retrievedAt: '2026-12-01T00:00:00Z',
  },
  freshness: 'RECENT',
  listingPublicId: null,
};
describe('planner ranking and schedule', () => {
  it('ranks interests first and budgets visits after road travel, scheduling in route order', () => {
    const res = rankAndSchedule(
      [base, { ...base, candidateId: 'b', category: 'NATURE', routeProgress: 0.1 }],
      1800,
      90,
      ['NATURE'],
      30,
    );
    expect(res.candidates.map((c) => c.candidateId)).toEqual(['b', 'a']);
    expect(res.schedule.totalMinutes).toBe(90);
    expect(res.schedule.stops.map((s) => s.arrivalOffsetMinutes)).toEqual([3, 54]);
    expect(res.schedule.stops[0].reasonCode).toBe('MATCHES_INTEREST');
  });
  it('does not invent travel timing for fixtures or stops when travel exceeds the budget', () => {
    expect(rankAndSchedule([base], null, 60).schedule.totalMinutes).toBeNull();
    const res = rankAndSchedule([base], 7200, 60);
    expect(res.schedule.stops).toEqual([]);
    expect(res.schedule.exceedsAvailableTime).toBe(true);
  });
  it('uses stable IDs to break equal-score ties without mutating candidates', () => {
    const rows = [{ ...base, candidateId: 'b' }, base];
    expect(rankAndSchedule(rows, 0).candidates.map((c) => c.candidateId)).toEqual(['a', 'b']);
    expect(rows[0].candidateId).toBe('b');
  });
});
