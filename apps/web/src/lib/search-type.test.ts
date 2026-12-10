import { describe, expect, it } from 'vitest';
import { resolveSearchType } from './search-type';

describe('resolveSearchType (/search?type=, build checklist 44.4)', () => {
  it('accepts every service key and nearby', () => {
    for (const key of ['stay', 'food', 'sunbeds', 'rides', 'things-to-do', 'photographers']) {
      expect(resolveSearchType({ type: key })).toEqual({ kind: 'service', key });
    }
    expect(resolveSearchType({ type: 'nearby' })).toEqual({ kind: 'nearby' });
  });

  it('maps retired keys onto their v3 service', () => {
    expect(resolveSearchType({ type: 'activities' })).toEqual({
      kind: 'service',
      key: 'things-to-do',
    });
  });

  it('sends a destination-scoped service search to the destination list, keeping the spot', () => {
    expect(resolveSearchType({ type: 'stay', d: 'coxs-bazar', spot: 'laboni-beach' })).toEqual({
      kind: 'redirect',
      href: '/d/coxs-bazar/stay?spot=laboni-beach',
    });
  });

  it('is plain search without a known type', () => {
    expect(resolveSearchType({})).toEqual({ kind: 'search' });
    expect(resolveSearchType({ type: 'shopping' })).toEqual({ kind: 'search' });
    expect(resolveSearchType({ type: ['stay', 'food'] })).toEqual({ kind: 'service', key: 'stay' });
  });
});
