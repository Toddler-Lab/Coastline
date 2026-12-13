import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { describe, expect, it, vi } from 'vitest';
import {
  applyPlannerMapFilter,
  buildCoastlinePlannerStyle,
  buildOfflinePlannerStyle,
  matchesPlannerFilter,
  type PlannerMapFilter,
} from './coastline-map-style';

describe('coastline-map-style', () => {
  it('buildCoastlinePlannerStyle uses Coastline light palette, OpenFreeMap tiles, and tourist-only POIs', () => {
    const style = buildCoastlinePlannerStyle();

    expect(validateStyleMin(style)).toEqual([]);
    expect(style.sources).toHaveProperty('openmaptiles');
    expect(style.sources.openmaptiles).toMatchObject({
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
    });

    const bg = style.layers.find((l) => l.id === 'background');
    expect(bg && 'paint' in bg ? bg.paint : null).toMatchObject({
      'background-color': '#F7F8F6',
    });

    const water = style.layers.find((l) => l.id === 'water');
    expect(water && 'paint' in water ? water.paint : null).toMatchObject({
      'fill-color': '#DCEAE4',
    });

    const serialized = JSON.stringify(style.layers);
    expect(serialized).toContain('#14201B');
    expect(serialized).toContain('#56625C');
    expect(serialized).toContain('#EDF2EE');
    expect(serialized).toContain('#E2E7E4');

    const poiLayer = style.layers.find((l) => l.id === 'coastline-osm-poi');
    expect(poiLayer).toBeDefined();
    const poiFilterText = JSON.stringify(poiLayer && 'filter' in poiLayer ? poiLayer.filter : '');
    for (const clutter of ['atm', 'bank', 'shop', 'clinic', 'office']) {
      expect(poiFilterText).not.toContain(clutter);
    }
    for (const touristClass of ['restaurant', 'cafe', 'hotel', 'beach', 'museum', 'viewpoint']) {
      expect(poiFilterText).toContain(touristClass);
    }
  });

  it('buildOfflinePlannerStyle has zero external tile sources and uses #F7F8F6 ground', () => {
    const style = buildOfflinePlannerStyle();

    expect(validateStyleMin(style)).toEqual([]);
    expect(Object.keys(style.sources)).toHaveLength(0);
    expect(style.glyphs).toBeUndefined();
    expect(style.sprite).toBeUndefined();

    const bg = style.layers.find((l) => l.id === 'background');
    expect(bg && 'paint' in bg ? bg.paint : null).toMatchObject({
      'background-color': '#F7F8F6',
    });
  });

  it('matchesPlannerFilter filters places by chip accurately', () => {
    const stay = { category: 'FACILITY', kind: 'COASTLINE_LISTING', listingType: 'STAY' } as const;
    const dining = { category: 'FOOD', kind: 'COASTLINE_LISTING', listingType: 'DINING' } as const;
    const activity = {
      category: 'TOURIST_SPOT',
      kind: 'COASTLINE_LISTING',
      listingType: 'ACTIVITY',
    } as const;
    const spot = { category: 'TOURIST_SPOT', kind: 'GENERAL_PLACE', listingType: 'SPOT' } as const;
    const nature = { category: 'NATURE', kind: 'COASTLINE_LISTING', listingType: 'SPOT' } as const;
    const viewpoint = { category: 'VIEWPOINT', kind: 'GENERAL_PLACE' } as const;
    const culture = { category: 'CULTURE', kind: 'GENERAL_PLACE' } as const;
    const transit = { category: 'FACILITY', kind: 'GENERAL_PLACE' } as const;

    expect(matchesPlannerFilter(stay, 'ALL')).toBe(true);
    expect(matchesPlannerFilter(spot, 'ALL')).toBe(true);

    expect(matchesPlannerFilter(stay, 'COASTLINE')).toBe(true);
    expect(matchesPlannerFilter(spot, 'COASTLINE')).toBe(false);

    expect(matchesPlannerFilter(stay, 'STAYS')).toBe(true);
    expect(matchesPlannerFilter(dining, 'STAYS')).toBe(false);
    expect(matchesPlannerFilter(transit, 'STAYS')).toBe(false);

    expect(matchesPlannerFilter(dining, 'FOOD')).toBe(true);
    expect(matchesPlannerFilter(stay, 'FOOD')).toBe(false);

    expect(matchesPlannerFilter(spot, 'SPOTS')).toBe(true);
    expect(matchesPlannerFilter(activity, 'SPOTS')).toBe(true);
    expect(matchesPlannerFilter(viewpoint, 'SPOTS')).toBe(true);
    expect(matchesPlannerFilter(culture, 'SPOTS')).toBe(true);
    expect(matchesPlannerFilter(stay, 'SPOTS')).toBe(false);

    expect(matchesPlannerFilter(nature, 'NATURE')).toBe(true);
    expect(matchesPlannerFilter(spot, 'NATURE')).toBe(false);

    expect(matchesPlannerFilter(transit, 'TRANSPORT')).toBe(true);
    expect(matchesPlannerFilter(stay, 'TRANSPORT')).toBe(false);
  });

  it('applyPlannerMapFilter safely no-ops when coastline-osm-poi layer is missing', () => {
    const map = {
      getLayer: vi.fn().mockReturnValue(undefined),
      setLayoutProperty: vi.fn(),
      setFilter: vi.fn(),
    } as unknown as MapLibreMap;

    expect(() => applyPlannerMapFilter(map, 'FOOD')).not.toThrow();
    expect(map.setLayoutProperty).not.toHaveBeenCalled();
    expect(map.setFilter).not.toHaveBeenCalled();
  });

  it('applyPlannerMapFilter hides OSM POIs on COASTLINE and sets visibility + category filters otherwise', () => {
    const map = {
      getLayer: vi.fn().mockReturnValue({ id: 'coastline-osm-poi' }),
      setLayoutProperty: vi.fn(),
      setFilter: vi.fn(),
    } as unknown as MapLibreMap;

    applyPlannerMapFilter(map, 'COASTLINE');
    expect(map.setLayoutProperty).toHaveBeenCalledWith('coastline-osm-poi', 'visibility', 'none');
    expect(map.setFilter).not.toHaveBeenCalled();

    const cases: Array<[Exclude<PlannerMapFilter, 'COASTLINE'>, string[], string[]]> = [
      ['ALL', ['restaurant', 'hotel', 'beach', 'bus_station'], ['atm', 'bank', 'shop', 'clinic', 'office']],
      ['FOOD', ['restaurant', 'cafe'], ['hotel', 'bus_station', 'atm']],
      ['STAYS', ['hotel', 'lodging'], ['restaurant', 'bus_station', 'atm']],
      ['SPOTS', ['beach', 'museum', 'monument', 'viewpoint'], ['hotel', 'restaurant', 'atm']],
      ['TRANSPORT', ['bus_station', 'ferry_terminal', 'aerodrome', 'railway_station'], ['restaurant', 'hotel']],
      ['NATURE', ['park', 'beach'], ['hotel', 'restaurant', 'bus_station']],
    ];

    for (const [filter, expectedIncluded, expectedExcluded] of cases) {
      vi.clearAllMocks();
      applyPlannerMapFilter(map, filter);
      expect(map.setLayoutProperty).toHaveBeenCalledWith(
        'coastline-osm-poi',
        'visibility',
        'visible',
      );
      expect(map.setFilter).toHaveBeenCalledTimes(1);
      const [layerId, filterSpec] = vi.mocked(map.setFilter).mock.calls[0]!;
      expect(layerId).toBe('coastline-osm-poi');
      const serialized = JSON.stringify(filterSpec);
      for (const cls of expectedIncluded) {
        expect(serialized).toContain(cls);
      }
      for (const cls of expectedExcluded) {
        expect(serialized).not.toContain(cls);
      }
    }
  });
});
