import { describe, expect, it } from 'vitest';
import { V3_REDIRECTS, matchRedirect } from './redirects';

/** design.md §6.2 (v2 → v3), one row per rule. */
const TABLE: Array<[string, string]> = [
  ['/planner', '/plan'],
  ['/guide', '/plan?panel=guide'],
  ['/saved', '/trips'],
  ['/nearby', '/search?type=nearby'],
  ['/profile', '/account'],
  ['/stays', '/search?type=stay'],
  ['/dining', '/search?type=food'],
  ['/activities', '/search?type=things-to-do'],
  ['/rides', '/search?type=rides'],
  ['/photographers', '/search?type=photographers'],
  ['/sunbeds', '/search?type=sunbeds'],
  ['/d/sylhet/activities', '/d/sylhet/things-to-do'],
  ['/d/coxs-bazar/s/laboni-beach/stay', '/d/coxs-bazar/stay?spot=laboni-beach'],
  ['/d/coxs-bazar/s/laboni-beach/sunbeds', '/d/coxs-bazar/sunbeds?spot=laboni-beach'],
  ['/d/rangamati/s/kaptai-lake/things-to-do', '/d/rangamati/things-to-do?spot=kaptai-lake'],
  ['/d/rangamati/s/kaptai-lake/activities', '/d/rangamati/things-to-do?spot=kaptai-lake'],
  ['/d/rangamati/boats', '/d/rangamati/things-to-do'],
];

describe('v3 redirects (design.md §6.2)', () => {
  for (const [from, to] of TABLE) {
    it(`${from} → ${to} (permanent)`, () => {
      const hit = matchRedirect(from);
      expect(hit?.destination).toBe(to);
      expect(hit?.permanent).toBe(true);
    });
  }

  it('leaves spot sections at spot scope', () => {
    for (const section of ['book', 'nearby', 'know', 'help']) {
      expect(matchRedirect(`/d/coxs-bazar/s/laboni-beach/${section}`)).toBeNull();
    }
  });

  it('leaves current routes alone', () => {
    for (const path of ['/plan', '/account', '/search', '/d/coxs-bazar/stay', '/trips']) {
      expect(matchRedirect(path)).toBeNull();
    }
  });

  it('every rule is permanent', () => {
    expect(V3_REDIRECTS.every((rule) => rule.permanent)).toBe(true);
  });
});
