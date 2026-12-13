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
    review: { groupBy: vi.fn().mockResolvedValue([]) },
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
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn(),
    },
    auditEvent: {
      create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
    },
    rideQuoteRequest: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    rideJob: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: vi.fn().mockImplementation(async (cb) =>
      cb({
        tourRoute: {
          findFirst: vi.fn().mockResolvedValue(null),
          update: vi.fn(),
        },
        auditEvent: {
          create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
        },
      }),
    ),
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

  it('prefers DiningVenue own coordinates and skips venues with no real coordinates instead of falling back to destination center', async () => {
    const prisma = makePrismaMock();
    prisma.diningVenue.findMany = vi.fn().mockResolvedValue([
      {
        id: 'dv-own',
        code: 'CXB-POUSHEE',
        name: 'Poushee Restaurant',
        nameBn: 'পৌষী রেস্তোরাঁ',
        kind: 'RESTAURANT',
        description: 'Local coastal food',
        imageUrl: null,
        latitude: 21.4256,
        longitude: 91.9772,
        spot: null,
        beachPoint: { latitude: 21.4212, longitude: 91.9775 },
        destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        listing: null,
      },
      {
        id: 'dv-nocoord',
        code: 'NO-COORD',
        name: 'Unplaced Town Venue',
        nameBn: null,
        kind: 'RESTAURANT',
        description: null,
        imageUrl: null,
        latitude: null,
        longitude: null,
        spot: null,
        beachPoint: null,
        destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        listing: null,
      },
    ]);
    const config = makeConfig('fixture');
    const service = new TourPlannerService(
      prisma as never,
      new NominatimGeocodingProvider(prisma as never, config),
      new OsrmRouteProvider(config),
      new OverpassPlaceDiscoveryProvider(prisma as never, config),
    );

    const catalog = await service.getCatalog('coxs-bazar');
    const poushee = catalog.places.find((p) => p.id === 'dining:dv-own');
    expect(poushee).toMatchObject({
      latitude: 21.4256,
      longitude: 91.9772,
    });
    expect(catalog.places.find((p) => p.id === 'dining:dv-nocoord')).toBeUndefined();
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

describe('TourPlannerService enriched catalog & stop filtering', () => {
  it('getCatalog includes spots, approved hotels, dining venues, and visitable activities with null-safe prices and ratings', async () => {
    const prisma = makePrismaMock();
    prisma.hotel.findMany.mockResolvedValue([
      {
        id: 'hotel-1',
        slug: 'sea-pearl',
        name: 'Sea Pearl Resort',
        banglaName: 'সী পার্ল রিসোর্ট',
        area: 'Inani',
        description: 'Beachfront resort',
        featuredImage: 'https://cdn.example/hotel.jpg',
        latitude: 21.229,
        longitude: 92.047,
        destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        spot: { latitude: 21.228, longitude: 92.046 },
        roomTypes: [
          { basePriceMinor: 650000, currency: 'BDT', isActive: true },
          { basePriceMinor: 450000, currency: 'BDT', isActive: true },
        ],
        listing: { id: 'lst-hotel-1', publicId: 'LST-H1', ratingAvg: 0, ratingCount: 0 },
      },
      {
        id: 'hotel-2',
        slug: 'no-price-inn',
        name: 'No Price Inn',
        banglaName: null,
        area: 'Kolatoli',
        description: 'Simple inn',
        featuredImage: '',
        latitude: 21.41,
        longitude: 91.98,
        destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        spot: null,
        roomTypes: [],
        listing: null,
      },
    ]);
    prisma.listing.findMany.mockResolvedValue([
      {
        id: 'lst-act-1',
        publicId: 'LST-ACT1',
        slug: 'laboni-parasailing',
        type: 'ACTIVITY',
        title: 'Laboni Parasailing',
        titleBn: 'লাবনী প্যারাসেইলিং',
        summary: 'Soar above the bay',
        latitude: 21.428,
        longitude: 91.971,
        fromPriceMinor: 250000,
        currency: 'BDT',
        ratingAvg: 4.8,
        ratingCount: 5,
        destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        spot: { latitude: 21.4272, longitude: 91.9702, name: 'Laboni Beach Point' },
        media: [{ url: 'https://cdn.example/parasail.jpg' }],
      },
      {
        id: 'lst-ride-1',
        publicId: 'LST-RIDE1',
        slug: 'marine-drive-jeep-hire',
        type: 'RIDE',
        title: 'Marine Drive Jeep Hire',
        titleBn: null,
        summary: '4x4 vehicle hire',
        latitude: 21.427,
        longitude: 91.97,
        fromPriceMinor: 500000,
        currency: 'BDT',
        ratingAvg: 0,
        ratingCount: 0,
        destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        spot: { latitude: 21.4272, longitude: 91.9702, name: 'Laboni Beach Point' },
        media: [],
      },
    ]);
    prisma.review.groupBy.mockResolvedValue([
      { listingId: 'lst-hotel-1', _avg: { rating: 4.5 }, _count: { _all: 2 } },
      { listingId: 'lst-act-1', _avg: { rating: 4.8 }, _count: { _all: 5 } },
    ]);

    const config = makeConfig('fixture');
    const service = new TourPlannerService(
      prisma as never,
      new NominatimGeocodingProvider(prisma as never, config),
      new OsrmRouteProvider(config),
      new OverpassPlaceDiscoveryProvider(prisma as never, config),
    );

    const catalog = await service.getCatalog();

    const spotPlace = catalog.places.find((p) => p.id === 'spot:spot-1');
    expect(spotPlace).toMatchObject({
      listingType: 'SPOT',
      href: '/d/coxs-bazar/s/laboni-beach',
      bookHref: null,
      fromPriceMinor: null,
      currency: null,
      ratingAvg: null,
      ratingCount: null,
    });

    const hotelPlace = catalog.places.find((p) => p.id === 'hotel:hotel-1');
    expect(hotelPlace).toMatchObject({
      listingType: 'STAY',
      href: '/l/hotel-sea-pearl',
      bookHref: '/l/hotel-sea-pearl/book',
      fromPriceMinor: 450000,
      currency: 'BDT',
      ratingAvg: 4.5,
      ratingCount: 2,
      imageUrl: 'https://cdn.example/hotel.jpg',
    });

    const hotelNoPrice = catalog.places.find((p) => p.id === 'hotel:hotel-2');
    expect(hotelNoPrice).toMatchObject({
      listingType: 'STAY',
      fromPriceMinor: null,
      currency: null,
      ratingAvg: null,
      ratingCount: null,
      imageUrl: null,
    });

    const diningPlace = catalog.places.find((p) => p.id === 'dining:dv-1');
    expect(diningPlace).toMatchObject({
      listingType: 'DINING',
      category: 'FOOD',
      href: '/l/dining-sug-seafood',
      bookHref: '/l/dining-sug-seafood/book',
      fromPriceMinor: null,
      ratingAvg: null,
      ratingCount: null,
    });

    const activityPlace = catalog.places.find((p) => p.id === 'listing:lst-act-1');
    expect(activityPlace).toMatchObject({
      listingType: 'ACTIVITY',
      href: '/l/activity-laboni-parasailing',
      bookHref: '/l/activity-laboni-parasailing',
      fromPriceMinor: 250000,
      currency: 'BDT',
      ratingAvg: 4.8,
      ratingCount: 5,
    });

    // Vehicle-hire / RIDE listings must be excluded from places
    expect(catalog.places.some((p) => p.name === 'Marine Drive Jeep Hire')).toBe(false);
    expect(catalog.destinations[0]?.placeCount).toBe(catalog.places.length);
  });

  it('OverpassPlaceDiscoveryProvider excludes RIDE/vehicle-hire listings and uses canonical /l/ URLs', async () => {
    const prisma = makePrismaMock();
    prisma.listing.findMany.mockResolvedValue([
      {
        id: 'lst-ride',
        publicId: 'LST-RIDE',
        slug: 'car-rental-coxs',
        type: 'RIDE',
        title: 'Coxs Car Rental',
        titleBn: null,
        summary: 'Private car hire',
        latitude: 21.4272,
        longitude: 91.9702,
        spot: { latitude: 21.4272, longitude: 91.9702, name: 'Laboni' },
        hotel: null,
        diningVenue: null,
      },
      {
        id: 'lst-stay',
        publicId: 'LST-STAY',
        slug: 'stay-listing-slug',
        type: 'STAY',
        title: 'Ocean Breeze Hotel',
        titleBn: null,
        summary: 'Hotel stay',
        latitude: 21.4272,
        longitude: 91.9702,
        spot: { latitude: 21.4272, longitude: 91.9702, name: 'Laboni' },
        hotel: { slug: 'ocean-breeze' },
        diningVenue: null,
      },
      {
        id: 'lst-dining',
        publicId: 'LST-DIN',
        slug: 'dining-listing-slug',
        type: 'DINING',
        title: 'Bay Grill',
        titleBn: null,
        summary: 'Seafood grill',
        latitude: 21.4272,
        longitude: 91.9702,
        spot: { latitude: 21.4272, longitude: 91.9702, name: 'Laboni' },
        hotel: null,
        diningVenue: { code: 'BAY-GRILL' },
      },
      {
        id: 'lst-act',
        publicId: 'LST-ACT',
        slug: 'kayak-adventure',
        type: 'ACTIVITY',
        title: 'Kayak Adventure',
        titleBn: null,
        summary: 'Guided kayak',
        latitude: 21.4272,
        longitude: 91.9702,
        spot: { latitude: 21.4272, longitude: 91.9702, name: 'Laboni' },
        hotel: null,
        diningVenue: null,
      },
    ]);

    const provider = new OverpassPlaceDiscoveryProvider(prisma as never, makeConfig('fixture'));
    const res = await provider.discoverAlongRoute({
      geometry: {
        type: 'LineString',
        coordinates: [
          [91.9702, 21.4272],
          [92.0497, 21.2244],
        ],
      },
      corridorMeters: 2000,
    });

    expect(res.candidates.some((c) => c.listingPublicId === 'LST-RIDE')).toBe(false);
    expect(res.candidates.find((c) => c.listingPublicId === 'LST-STAY')?.source.url).toBe(
      '/l/hotel-ocean-breeze',
    );
    expect(res.candidates.find((c) => c.listingPublicId === 'LST-DIN')?.source.url).toBe(
      '/l/dining-bay-grill',
    );
    expect(res.candidates.find((c) => c.listingPublicId === 'LST-ACT')?.source.url).toBe(
      '/l/activity-kayak-adventure',
    );
  });

  it('creates permanent plans (expiresAt: null), logs audit, and resolves bookHref server-side', async () => {
    const prisma = makePrismaMock();
    prisma.listing.findMany.mockResolvedValue([
      {
        publicId: 'LST-STAY-1',
        slug: 'stay-1',
        type: 'STAY',
        hotel: { slug: 'sayeman-beach', isActive: true },
        diningVenue: null,
      },
      {
        publicId: 'LST-DIN-1',
        slug: 'din-1',
        type: 'DINING',
        hotel: null,
        diningVenue: { code: 'SUG-SEAFOOD', isActive: true },
      },
    ]);
    const config = makeConfig('fixture');
    const service = new TourPlannerService(
      prisma as never,
      new NominatimGeocodingProvider(prisma as never, config),
      new OsrmRouteProvider(config),
      new OverpassPlaceDiscoveryProvider(prisma as never, config),
    );
    const actor = {
      id: 'user-1',
      username: 'rafiq',
      role: 'TOURIST',
      name: 'Rafiq',
      email: 'rafiq@example.com',
    } as const;

    const created = await service.createSharedRoute(actor, {
      title: 'My Beach Plan',
      origin: {
        name: 'Sayeman Resort',
        latitude: 21.4272,
        longitude: 91.9702,
        source: 'COASTLINE',
        listingPublicId: 'LST-STAY-1',
        bookHref: 'https://evil.example/phish',
      } as never,
      destination: {
        name: 'Inani Beach',
        latitude: 21.2244,
        longitude: 92.0497,
        source: 'COASTLINE',
      },
      checkpoints: [
        {
          id: 'cp-1',
          name: 'Sugandha Seafood',
          category: 'FOOD',
          kind: 'COASTLINE_LISTING',
          latitude: 21.4198,
          longitude: 91.9756,
          sourceName: 'Coastline',
          listingPublicId: 'LST-DIN-1',
          bookHref: 'https://evil.example/forged',
        } as never,
      ],
      geometry: { type: 'LineString', coordinates: [[91.9702, 21.4272], [92.0497, 21.2244]] },
      geometrySource: 'Fixture',
      isDemoGeometry: true,
    });

    expect(created.expiresAt).toBeNull();
    expect(created.isOwner).toBe(true);
    expect(created.canEdit).toBe(true);
    expect(created.canDelete).toBe(true);
    expect(created.origin.bookHref).toBe('/l/hotel-sayeman-beach/book');
    expect(created.checkpoints[0]?.bookHref).toBe('/l/dining-sug-seafood/book');
    expect(created.destination.bookHref).toBeNull();
    expect(prisma.auditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'tour_route.created', actorUserId: 'user-1' }),
      }),
    );
  });

  it('lists user planning history with bookableStopCount and rejects anonymous callers', async () => {
    const prisma = makePrismaMock();
    prisma.tourRoute.findMany.mockResolvedValue([
      {
        id: 'route-1',
        shareCode: 'RT-ABC123',
        creatorId: 'user-1',
        title: 'Day 1 Plan',
        origin: { name: 'Laboni', latitude: 21.427, longitude: 91.97, source: 'COASTLINE', listingPublicId: 'LST-1' },
        destination: { name: 'Inani', latitude: 21.224, longitude: 92.049, source: 'COASTLINE' },
        checkpoints: [{ id: 'cp-1', name: 'Cafe', category: 'FOOD', kind: 'COASTLINE_LISTING', latitude: 21.4, longitude: 91.98, sourceName: 'Coastline', listingPublicId: 'LST-2' }],
        distanceMeters: 12000,
        durationSeconds: 1800,
        _count: { rideQuoteRequests: 1, rideJobs: 2 },
        createdAt: new Date('2026-12-13T10:00:00Z'),
        updatedAt: new Date('2026-12-13T10:05:00Z'),
      },
    ]);
    prisma.listing.findMany.mockResolvedValue([
      {
        publicId: 'LST-1',
        slug: 'stay-1',
        type: 'STAY',
        hotel: { slug: 'laboni-hotel', isActive: true },
        diningVenue: null,
      },
    ]);
    const config = makeConfig('fixture');
    const service = new TourPlannerService(
      prisma as never,
      new NominatimGeocodingProvider(prisma as never, config),
      new OsrmRouteProvider(config),
      new OverpassPlaceDiscoveryProvider(prisma as never, config),
    );

    await expect(service.listMyRoutes(null)).rejects.toThrow();

    const list = await service.listMyRoutes({
      id: 'user-1',
      username: 'rafiq',
      role: 'TOURIST',
      name: 'Rafiq',
      email: 'rafiq@example.com',
    });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      shareCode: 'RT-ABC123',
      title: 'Day 1 Plan',
      checkpointCount: 1,
      bookableStopCount: 1,
      linkedRideRequestCount: 1,
      linkedRideJobCount: 2,
    });
  });

  it('returns linkedRides only to the route owner and supports in-place rename', async () => {
    const prisma = makePrismaMock();
    const storedRoute = {
      id: 'route-1',
      shareCode: 'RT-OWNER1',
      creatorId: 'owner-1',
      title: 'Original Title',
      origin: { name: 'Laboni', latitude: 21.427, longitude: 91.97, source: 'COASTLINE' },
      destination: { name: 'Inani', latitude: 21.224, longitude: 92.049, source: 'COASTLINE' },
      checkpoints: [],
      geometry: { type: 'LineString', coordinates: [[91.97, 21.427], [92.049, 21.224]] },
      geometrySource: 'Fixture',
      attribution: 'Fixture',
      isDemoGeometry: true,
      distanceMeters: 12000,
      durationSeconds: 1800,
      expiresAt: null,
      createdAt: new Date('2026-12-13T10:00:00Z'),
      updatedAt: new Date('2026-12-13T10:00:00Z'),
    };
    prisma.tourRoute.findUnique.mockResolvedValue(storedRoute);
    prisma.rideQuoteRequest.findMany.mockResolvedValue([
      { id: 'rq-1', publicRef: 'RREQ-1', vehicleType: 'CAR', rideDate: '2026-12-14', status: 'OPEN', _count: { bids: 2 } },
    ]);
    prisma.rideJob.findMany.mockResolvedValue([
      { id: 'rj-1', publicRef: 'RIDE-1', vehicleLabel: 'Toyota Noah', rideDate: '2026-12-14', status: 'CONFIRMED', provider: { name: 'Coxs Rides' } },
    ]);

    const config = makeConfig('fixture');
    const service = new TourPlannerService(
      prisma as never,
      new NominatimGeocodingProvider(prisma as never, config),
      new OsrmRouteProvider(config),
      new OverpassPlaceDiscoveryProvider(prisma as never, config),
    );

    const ownerView = await service.getSharedRoute('RT-OWNER1', {
      id: 'owner-1',
      username: 'owner',
      role: 'TOURIST',
      name: 'Owner',
      email: 'owner@example.com',
    });
    expect(ownerView.isOwner).toBe(true);
    expect(ownerView.canEdit).toBe(true);
    expect(ownerView.linkedRides?.rideRequests).toHaveLength(1);
    expect(ownerView.linkedRides?.rideJobs).toHaveLength(1);

    const guestView = await service.getSharedRoute('RT-OWNER1', null);
    expect(guestView.isOwner).toBe(false);
    expect(guestView.canEdit).toBe(false);
    expect(guestView.linkedRides).toBeUndefined();

    const adminView = await service.getSharedRoute('RT-OWNER1', {
      id: 'admin-1',
      username: 'admin',
      role: 'ADMIN',
      name: 'Admin',
      email: 'admin@example.com',
    });
    expect(adminView.isOwner).toBe(false);
    expect(adminView.canEdit).toBe(true);
    expect(adminView.canDelete).toBe(true);
    expect(adminView.linkedRides).toBeUndefined();

    // Rename: non-owner fails with NotFoundException, owner succeeds
    await expect(
      service.renameSharedRoute(
        { id: 'other-1', username: 'other', role: 'TOURIST', name: 'Other', email: 'o@e.com' },
        'RT-OWNER1',
        { title: 'Hacked' },
      ),
    ).rejects.toThrow(NotFoundException);

    prisma.$transaction.mockImplementationOnce(async (cb) =>
      cb({
        tourRoute: {
          findFirst: vi.fn().mockResolvedValue(storedRoute),
          update: vi.fn().mockResolvedValue({ ...storedRoute, title: 'Sunset Marine Drive' }),
        },
        auditEvent: { create: vi.fn().mockResolvedValue({ id: 'a-2' }) },
      }),
    );

    const renamed = await service.renameSharedRoute(
      { id: 'owner-1', username: 'owner', role: 'TOURIST', name: 'Owner', email: 'owner@example.com' },
      'RT-OWNER1',
      { title: '  Sunset Marine Drive  ' },
    );
    expect(renamed.title).toBe('Sunset Marine Drive');
  });
});
