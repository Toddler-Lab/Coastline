import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { NominatimGeocodingProvider } from './adapters/nominatim-geocoding.provider';
import { OsrmRouteProvider } from './adapters/osrm-route.provider';
import { OverpassPlaceDiscoveryProvider } from './adapters/overpass-place-discovery.provider';
import { TOUR_PLANNER_PRESETS } from './fixtures/tour-planner.fixtures';
import { TourPlannerService } from './tour-planner.service';

function makeConfig(mode: 'fixture' | 'hybrid' = 'fixture'): ConfigService {
  return {
    get: (key: string) => {
      if (key === 'TOUR_PLANNER_PROVIDER_MODE') return mode;
      return undefined;
    },
  } as unknown as ConfigService;
}

function makePrismaMock() {
  return {
    destination: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'dest-1',
          slug: 'coxs-bazar',
          name: "Cox's Bazar",
          nameBn: 'কক্সবাজার',
          accent: 'SEA',
          latitude: 21.4272,
          longitude: 91.9702,
          mapZoom: 12,
        },
      ]),
    },
    spot: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'spot-1',
          slug: 'laboni-beach',
          name: 'Laboni Beach Point',
          nameBn: 'লাবনী বিচ',
          kind: 'BEACH',
          description: 'Main shoreline in Coxs Bazar',
          latitude: 21.4272,
          longitude: 91.9702,
          destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
          beachPoint: { imageUrl: null, code: 'LAB' },
        },
        {
          id: 'spot-2',
          slug: 'himchari',
          name: 'Himchari National Park',
          nameBn: 'হিমছড়ি',
          kind: 'PARK',
          description: 'Coastal cliff & waterfall',
          latitude: 21.3579,
          longitude: 92.0247,
          destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
          beachPoint: null,
        },
      ]),
    },
    diningVenue: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'dv-1',
          code: 'SUG-SEAFOOD',
          name: 'Sugandha Seafood Kitchen',
          nameBn: 'সুগন্ধা সিফুড',
          kind: 'SEAFOOD_KITCHEN',
          description: 'Grilled rupchanda & seafood',
          imageUrl: null,
          spot: { latitude: 21.4198, longitude: 91.9756, name: 'Sugandha Beach' },
          beachPoint: { latitude: 21.4198, longitude: 91.9756 },
          destination: {
            slug: 'coxs-bazar',
            name: "Cox's Bazar",
            latitude: 21.4272,
            longitude: 91.9702,
          },
        },
      ]),
    },
    hotel: { findMany: vi.fn().mockResolvedValue([]) },
    listing: { findMany: vi.fn().mockResolvedValue([]) },
    tourRoute: {
      create: vi.fn().mockImplementation(async ({ data }) => ({
        id: '11111111-1111-4111-8111-111111111111',
        shareCode: data.shareCode,
        creatorId: data.creatorId,
        title: data.title,
        origin: data.origin,
        destination: data.destination,
        checkpoints: data.checkpoints,
        geometry: data.geometry,
        geometrySource: data.geometrySource,
        attribution: data.attribution,
        isDemoGeometry: data.isDemoGeometry,
        distanceMeters: data.distanceMeters,
        durationSeconds: data.durationSeconds,
        expiresAt: data.expiresAt,
        createdAt: new Date('2026-12-04T12:00:00Z'),
        updatedAt: new Date('2026-12-04T12:00:00Z'),
      })),
      findUnique: vi.fn().mockResolvedValue(null),
    },
  };
}

describe('TourPlannerService', () => {
  it('returns Coastline listed catalog with destinations, spots, and dining venues', async () => {
    const prisma = makePrismaMock();
    const config = makeConfig('fixture');
    const service = new TourPlannerService(
      prisma as never,
      new NominatimGeocodingProvider(prisma as never, config),
      new OsrmRouteProvider(config),
      new OverpassPlaceDiscoveryProvider(prisma as never, config),
    );

    const catalog = await service.getCatalog();
    expect(catalog.destinations).toHaveLength(1);
    expect(catalog.destinations[0]?.slug).toBe('coxs-bazar');
    expect(catalog.places.some((p) => p.name === 'Laboni Beach Point')).toBe(true);
    expect(catalog.places.some((p) => p.name === 'Himchari National Park')).toBe(true);
  });

  it('computes route from selected checkpoints and discovers real & Coastline stops along the corridor', async () => {
    const prisma = makePrismaMock();
    const config = makeConfig('fixture');
    const service = new TourPlannerService(
      prisma as never,
      new NominatimGeocodingProvider(prisma as never, config),
      new OsrmRouteProvider(config),
      new OverpassPlaceDiscoveryProvider(prisma as never, config),
    );

    const preset = TOUR_PLANNER_PRESETS[0]!;
    const res = await service.computeRoute({
      origin: preset.origin,
      destination: preset.destination,
    });

    expect(res.isDemoGeometry).toBe(true);
    expect(res.geometry.type).toBe('LineString');
    expect(res.candidates.some((c) => c.name === 'Sugandha Seafood Kitchen')).toBe(true);
    expect(res.candidates.some((c) => c.name === 'Himchari National Park')).toBe(true);
    expect(res.externalNavigationUrl).toContain('https://www.google.com/maps/dir/?');
  });

  it('persists a shared route and throws NotFoundException for unknown shareCode', async () => {
    const prisma = makePrismaMock();
    const config = makeConfig('fixture');
    const service = new TourPlannerService(
      prisma as never,
      new NominatimGeocodingProvider(prisma as never, config),
      new OsrmRouteProvider(config),
      new OverpassPlaceDiscoveryProvider(prisma as never, config),
    );

    const preset = TOUR_PLANNER_PRESETS[0]!;
    const created = await service.createSharedRoute(
      { id: 'user', username: 'visitor', name: 'Visitor', email: null, role: 'TOURIST' },
      {
        origin: preset.origin,
        destination: preset.destination,
        checkpoints: [],
        geometry: {
          type: 'LineString',
          coordinates: [
            [preset.origin.longitude, preset.origin.latitude],
            [preset.destination.longitude, preset.destination.latitude],
          ],
        },
        geometrySource: 'Coastline demo preview line',
        isDemoGeometry: true,
      },
    );

    expect(created.shareCode).toMatch(/^RT-[A-F0-9]{6}$/);
    await expect(service.getSharedRoute('RT-MISSING')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('OsrmRouteProvider hybrid routing safeguards', () => {
  function makeHybridConfig(): ConfigService {
    return {
      get: (key: string) => {
        if (key === 'TOUR_PLANNER_PROVIDER_MODE') return 'hybrid';
        if (key === 'TOUR_PLANNER_OSRM_URL') return 'https://router.project-osrm.org';
        return undefined;
      },
    } as unknown as ConfigService;
  }

  it('coalesces concurrent identical route requests without returning a straight-line throttle fallback', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const coords: [number, number][] = [
      [91.9702, 21.4272],
      [92.0031, 21.3845],
      [92.0497, 21.2244],
    ];
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            code: 'Ok',
            routes: [
              {
                distance: 26700,
                duration: 1800,
                geometry: { type: 'LineString', coordinates: coords },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    );
    try {
      const provider = new OsrmRouteProvider(makeHybridConfig());
      const preset = TOUR_PLANNER_PRESETS[0]!;
      const [first, second] = await Promise.all([
        provider.computeRoute([preset.origin, preset.destination]),
        provider.computeRoute([preset.origin, preset.destination]),
      ]);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(first.isDemoGeometry).toBe(false);
      expect(second.isDemoGeometry).toBe(false);
      expect(first.geometry.coordinates).toHaveLength(3);
      expect(second.distanceMeters).toBe(26700);
    } finally {
      fetchMock.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it('downsamples valid inter-city routes exceeding 5,000 OSRM points instead of falling back', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const start: [number, number] = [92.1934, 22.6331];
    const end: [number, number] = [91.9756, 21.4198];
    const denseCoords: [number, number][] = Array.from({ length: 5271 }, (_, i) => {
      const t = i / 5270;
      return [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t];
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 'Ok',
          routes: [
            {
              distance: 207790,
              duration: 18900,
              geometry: { type: 'LineString', coordinates: denseCoords },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    try {
      const provider = new OsrmRouteProvider(makeHybridConfig());
      const res = await provider.computeRoute([
        { latitude: start[1], longitude: start[0] },
        { latitude: end[1], longitude: end[0] },
      ]);
      expect(res.isDemoGeometry).toBe(false);
      expect(res.geometry.coordinates).toHaveLength(5000);
      expect(res.geometry.coordinates[0]).toEqual(start);
      expect(res.geometry.coordinates[4999]).toEqual(end);
      expect(res.distanceMeters).toBe(207790);
    } finally {
      fetchMock.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it('accepts snapped road endpoints within 5 km and rejects wildly mismatched endpoints', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    // ~2.2 km offset on start point (e.g. beach/waterfall snapped to nearest road)
    const snappedCoords: [number, number][] = [
      [91.9702, 21.4472],
      [92.0497, 21.2244],
    ];
    const mismatchedCoords: [number, number][] = [
      [91.9702, 21.55], // > 13 km off
      [92.0497, 21.2244],
    ];
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 'Ok',
            routes: [
              {
                distance: 26700,
                duration: 1800,
                geometry: { type: 'LineString', coordinates: snappedCoords },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 'Ok',
            routes: [
              {
                distance: 26700,
                duration: 1800,
                geometry: { type: 'LineString', coordinates: mismatchedCoords },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    try {
      const provider = new OsrmRouteProvider(makeHybridConfig());
      const okRes = await provider.computeRoute([
        { latitude: 21.4272, longitude: 91.9702 },
        { latitude: 21.2244, longitude: 92.0497 },
      ]);
      expect(okRes.isDemoGeometry).toBe(false);

      const badRes = await provider.computeRoute([
        { latitude: 21.4272, longitude: 91.971 },
        { latitude: 21.2244, longitude: 92.0497 },
      ]);
      expect(badRes.isDemoGeometry).toBe(true);
    } finally {
      fetchMock.mockRestore();
      vi.unstubAllEnvs();
    }
  });
});
