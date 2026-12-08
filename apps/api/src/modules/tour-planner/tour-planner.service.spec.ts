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
