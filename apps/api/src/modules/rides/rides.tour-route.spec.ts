import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../common/auth/actor';
import { RidePackagesService } from './ride-packages.service';
import { RidesService } from './rides.service';

const TOURIST_A: Actor = {
  id: '00000000-0000-4000-8000-000000000002',
  username: 'rafiq',
  role: 'TOURIST',
  name: 'Rafiq Hasan',
  email: 'rafiq@coastline.demo',
};

const TOURIST_B: Actor = {
  id: '00000000-0000-4000-8000-000000000003',
  username: 'nusrat',
  role: 'TOURIST',
  name: 'Nusrat Jahan',
  email: 'nusrat@coastline.demo',
};

describe('RidesService.attachRouteToJob', () => {
  it('attaches a TourRoute to the tourist own active RideJob and records an audit event', async () => {
    const mockJob = {
      id: 'job-1',
      publicRef: 'RIDE-1001',
      touristId: TOURIST_A.id,
      providerId: 'prov-1',
      requestId: null,
      bidId: null,
      vehicleType: 'CAR',
      vehicleLabel: 'Toyota Axio',
      withDriver: true,
      destinationName: "Cox's Bazar",
      pickupPoint: 'Laboni Beach Point',
      dropoffPoint: 'Inani Beach',
      rideDate: '2026-12-10',
      timeWindow: '10:00 - 16:00',
      passengerCount: 3,
      priceUnit: 'FULL_DAY',
      unitPriceMinor: 350000,
      includedHours: 8,
      extraHourPriceMinor: 40000,
      estimatedTotalMinor: 350000,
      depositMinor: 70000,
      depositPaidMinor: 70000,
      actualHours: null,
      finalTotalMinor: null,
      balanceMinor: null,
      balancePaidMinor: 0,
      currency: 'BDT',
      status: 'CONFIRMED',
      startedAt: null,
      completedAt: null,
      settledAt: null,
      createdAt: new Date('2026-12-04T10:00:00Z'),
      provider: { name: 'Dhaka Rides' },
      tourRoute: {
        id: 'route-1',
        expiresAt: new Date(Date.now() + 86400000),
        shareCode: 'RT-ABC123',
        title: 'House Building → Diyabari',
        origin: {
          name: 'House Building',
          latitude: 23.8749,
          longitude: 90.4008,
          source: 'FIXTURE',
        },
        destination: { name: 'Diyabari', latitude: 23.8685, longitude: 90.3652, source: 'FIXTURE' },
        checkpoints: [],
        distanceMeters: 4200,
        durationSeconds: 720,
        isDemoGeometry: false,
      },
    };

    const txMock = {
      rideJob: { update: vi.fn().mockResolvedValue(mockJob) },
    };

    const prisma = {
      rideJob: { findUnique: vi.fn().mockResolvedValue(mockJob) },
      tourRoute: {
        findFirst: vi.fn().mockResolvedValue({ id: 'route-1', shareCode: 'RT-ABC123' }),
      },
      $transaction: vi.fn().mockImplementation(async (cb) => cb(txMock)),
    };

    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const service = new RidesService(
      prisma as never,
      {} as never,
      audit as never,
      new RidePackagesService(prisma as never),
    );

    const updated = await service.attachRouteToJob(TOURIST_A, 'RIDE-1001', {
      tourRouteId: 'route-1',
    });

    expect(updated.tourRoute?.shareCode).toBe('RT-ABC123');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'RIDE_ROUTE_ATTACHED',
        entityType: 'RideJob',
        entityId: 'job-1',
      }),
      txMock,
    );
  });

  it('rejects another tourist with ForbiddenException', async () => {
    const prisma = {
      rideJob: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'job-1',
          publicRef: 'RIDE-1001',
          touristId: TOURIST_A.id,
          status: 'CONFIRMED',
        }),
      },
    };
    const service = new RidesService(
      prisma as never,
      {} as never,
      {} as never,
      new RidePackagesService(prisma as never),
    );

    await expect(
      service.attachRouteToJob(TOURIST_B, 'RIDE-1001', { tourRouteId: 'route-1' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('throws NotFoundException when TourRoute does not exist', async () => {
    const prisma = {
      rideJob: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'job-1',
          publicRef: 'RIDE-1001',
          touristId: TOURIST_A.id,
          status: 'CONFIRMED',
        }),
      },
      tourRoute: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    const service = new RidesService(
      prisma as never,
      {} as never,
      {} as never,
      new RidePackagesService(prisma as never),
    );

    await expect(
      service.attachRouteToJob(TOURIST_A, 'RIDE-1001', { tourRouteId: 'missing-id' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
