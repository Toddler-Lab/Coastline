/** Test-only snapshots of seed data; production reads /rides/packages. */
import { vi } from 'vitest';
import packages from '../../../../packages/db/prisma/fixtures/ride-packages.json';
import type { RidePackageDto } from '@coastline/api-contracts';
export const TEST_RIDE_PACKAGES = packages.map((p, i) => ({
  ...p,
  id: `test-package-${i}`,
  providerId: `test-provider-${i}`,
  currency: 'BDT',
  driverAvailable: p.withDriver || p.selfDriveAvailable,
  rating: 0,
  reviewCount: 0,
})) as RidePackageDto[];
export const rideApiFixture = {
  listRidePackages: vi.fn().mockResolvedValue(TEST_RIDE_PACKAGES),
  listMyRideRequests: vi.fn().mockResolvedValue([]),
  listMyRideJobs: vi.fn().mockResolvedValue([]),
  listMyRideVehicleOffers: vi.fn().mockResolvedValue([]),
  createRideRequest: vi.fn().mockRejectedValue(new Error('Connection unavailable')),
  counterRideBid: vi.fn(),
  acceptRideBid: vi.fn(),
  settleRideJob: vi.fn(),
  bookRidePackage: vi.fn().mockResolvedValue({
    publicRef: 'RIDE-SERVER-REF',
    vehicleLabel: 'Server vehicle',
    depositMinor: 14000,
    rideDate: '2027-12-20',
    timeWindow: '09:00',
  }),
  createRideVehicleOffer: vi.fn().mockResolvedValue({ publicRef: 'OFFR-SERVER-REF' }),
  acceptRideVehicleCounter: vi.fn(),
};
