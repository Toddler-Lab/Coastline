import { describe, expect, it } from 'vitest';
import {
  SERVICE_KEYS,
  SERVICES,
  getLiveServices,
  listingTypesFor,
  resolveServiceKey,
  serviceHref,
} from './services';

describe('service vocabulary (design.md §5.3)', () => {
  it('has exactly the six v3 services in order', () => {
    expect([...SERVICE_KEYS]).toEqual([
      'stay',
      'food',
      'sunbeds',
      'rides',
      'things-to-do',
      'photographers',
    ]);
    expect(getLiveServices().map((s) => s.key)).toEqual([...SERVICE_KEYS]);
  });

  it('has one English and one Bangla name per service', () => {
    expect(SERVICE_KEYS.map((k) => [SERVICES[k].label, SERVICES[k].labelBn])).toEqual([
      ['Stay', 'থাকা'],
      ['Food', 'খাবার'],
      ['Sunbeds', 'সানবেড'],
      ['Get around', 'যাতায়াত'],
      ['Things to do', 'করণীয়'],
      ['Photographers', 'ফটোগ্রাফার'],
    ]);
  });

  it('maps the retired v2 keys onto things-to-do', () => {
    for (const legacy of ['activities', 'boats', 'tours', 'tickets']) {
      expect(resolveServiceKey(legacy)).toBe('things-to-do');
    }
    expect(resolveServiceKey('stay')).toBe('stay');
    expect(resolveServiceKey('shopping')).toBeNull();
    expect(resolveServiceKey('nope')).toBeNull();
  });

  it('lists the listing types each service covers', () => {
    expect(listingTypesFor('things-to-do')).toEqual(['TOUR', 'ACTIVITY', 'BOAT', 'TICKET']);
    expect(listingTypesFor('rides')).toEqual(['RIDE']);
    expect(listingTypesFor('stay')).toEqual(['STAY']);
  });

  it('links to the destination list with the spot preselected, or to search', () => {
    expect(serviceHref('stay', 'coxs-bazar')).toBe('/d/coxs-bazar/stay');
    expect(serviceHref('stay', 'coxs-bazar', 'laboni-beach')).toBe(
      '/d/coxs-bazar/stay?spot=laboni-beach',
    );
    expect(serviceHref('things-to-do')).toBe('/search?type=things-to-do');
  });
});
