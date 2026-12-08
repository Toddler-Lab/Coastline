import { describe, it, expect } from 'vitest';
import type { NearbyItemDto } from '@coastline/api-contracts';
import { emergencyFacilities } from './emergency-facilities';
const item: NearbyItemDto = {
  id: 'hospital',
  publicId: 'FAC-1',
  slug: 'hospital',
  type: 'FACILITY',
  title: 'Hospital',
  titleBn: null,
  summary: 'Public listing',
  destinationSlug: 'test',
  spotSlug: null,
  latitude: 24,
  longitude: 91,
  distanceMeters: 300,
  fromPriceMinor: 0,
  currency: 'BDT',
  featuredImage: null,
  attributes: { facilityKind: 'HOSPITAL' },
};
describe('emergency facility selection', () => {
  it('uses explicit facility categories and sorts by proximity', () => {
    expect(
      emergencyFacilities([
        item,
        { ...item, id: 'aid', distanceMeters: 10, attributes: { facilityKind: 'first-aid' } },
        {
          ...item,
          id: 'guard',
          distanceMeters: 50,
          attributes: { facilityKind: 'LIFEGUARD_POST' },
        },
        { ...item, id: 'pharmacy', attributes: { facilityKind: 'PHARMACY' } },
        { ...item, id: 'name-only', attributes: {} },
        { ...item, id: 'offering', type: 'ACTIVITY' },
      ]).map((i) => i.id),
    ).toEqual(['aid', 'guard', 'hospital']);
  });
  it('keeps initial results in the selected destination', () => {
    expect(
      emergencyFacilities(
        [item, { ...item, id: 'other', destinationSlug: 'elsewhere' }],
        'test',
      ).map((i) => i.id),
    ).toEqual(['hospital']);
  });
});
