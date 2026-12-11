import { describe, expect, it } from 'vitest';
import type { ComputeTourRouteResponse, ListedPlannerPlaceDto } from '@coastline/api-contracts';
import { buildGuideRouteContext } from './guide-route-context';
import type { RealMapPlace } from './tour-planner-map-inner';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function catalogPlace(n: number, slug: string, destinationName: string): ListedPlannerPlaceDto {
  return {
    id: `spot:${uuid(n)}`,
    name: slug,
    destinationSlug: destinationName.toLowerCase().replace(/\W+/g, '-'),
    destinationName,
    category: 'TOURIST_SPOT',
    kind: 'COASTLINE_LISTING',
    subtitle: null,
    description: null,
    latitude: 21,
    longitude: 91,
    imageUrl: null,
    href: `/d/${destinationName.toLowerCase().replace(/\W+/g, '-')}/s/${slug}`,
    listingPublicId: null,
  };
}

function place(id: string, subtitle = ''): RealMapPlace {
  return {
    id,
    name: id,
    category: 'TOURIST_SPOT',
    subtitle,
    latitude: 21,
    longitude: 91,
    sourceName: 'test',
  };
}

const routed = { isDemoGeometry: false } as ComputeTourRouteResponse;
const preview = { isDemoGeometry: true } as ComputeTourRouteResponse;

describe('buildGuideRouteContext', () => {
  it('returns null when the route is empty', () => {
    expect(
      buildGuideRouteContext({
        origin: null,
        checkpoints: [],
        destination: null,
        catalog: [],
        routeData: null,
      }),
    ).toBeNull();
  });

  it('passes catalogue ids through in route order', () => {
    const result = buildGuideRouteContext({
      origin: place(`spot:${uuid(1)}`),
      checkpoints: [place(`spot:${uuid(2)}`), place(`spot:${uuid(3)}`)],
      destination: place(`spot:${uuid(4)}`),
      catalog: [],
      routeData: routed,
    });
    expect(result).toEqual({
      placeIds: [1, 2, 3, 4].map((n) => `spot:${uuid(n)}`),
      unlistedPointCount: 0,
      geometry: 'ROAD',
    });
  });

  it('resolves a searched spot slug by destination name', () => {
    const catalog = [
      catalogPlace(1, 'laboni-beach', 'Sylhet'),
      catalogPlace(2, 'laboni-beach', "Cox's Bazar"),
    ];
    const result = buildGuideRouteContext({
      origin: place('spot:laboni-beach', "Cox's Bazar"),
      checkpoints: [],
      destination: null,
      catalog,
      routeData: null,
    });
    expect(result?.placeIds).toEqual([`spot:${uuid(2)}`]);
    expect(result?.unlistedPointCount).toBe(0);
  });

  it('counts unmatched slugs, Nominatim places and map pins as unlisted', () => {
    const result = buildGuideRouteContext({
      origin: place('spot:missing-slug', "Cox's Bazar"),
      checkpoints: [place('osm:node/123'), place(`spot:${uuid(1)}`)],
      destination: place('map:pin'),
      catalog: [],
      routeData: null,
    });
    expect(result).toEqual({
      placeIds: [`spot:${uuid(1)}`],
      unlistedPointCount: 3,
      geometry: 'NONE',
    });
  });

  it('maps straight-line fallback to PREVIEW', () => {
    const result = buildGuideRouteContext({
      origin: place(`spot:${uuid(1)}`),
      checkpoints: [],
      destination: null,
      catalog: [],
      routeData: preview,
    });
    expect(result?.geometry).toBe('PREVIEW');
  });

  it('never exceeds the API bounds', () => {
    const checkpoints = Array.from({ length: 20 }, (_, i) => place(`spot:${uuid(i + 1)}`));
    const result = buildGuideRouteContext({
      origin: null,
      checkpoints,
      destination: null,
      catalog: [],
      routeData: null,
    });
    expect(result?.placeIds).toHaveLength(12);
    expect(result?.placeIds[0]).toBe(`spot:${uuid(1)}`);
    expect(result?.unlistedPointCount).toBe(8);

    const pins = Array.from({ length: 30 }, (_, i) => place(`map:${i}`));
    expect(
      buildGuideRouteContext({
        origin: null,
        checkpoints: pins,
        destination: null,
        catalog: [],
        routeData: null,
      })?.unlistedPointCount,
    ).toBe(12);
  });
});
