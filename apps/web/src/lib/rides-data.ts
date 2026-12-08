import type { RidePackageDto, SharedTourRouteSummaryDto } from '@coastline/api-contracts';

export type VehicleType = 'BIKE' | 'TOMTOM_CNG' | 'CAR' | 'MICROBUS' | 'JEEP';

export type RidePriceUnit = 'PER_TRIP' | 'PER_HOUR' | 'FULL_DAY' | 'PER_SEAT';

export type RideJobStatus =
  'PENDING_DEPOSIT' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'SETTLED' | 'CANCELLED';

export type RideRequestStatus = 'OPEN' | 'ACCEPTED' | 'CLOSED';
export type RideBidStatus = 'ACTIVE' | 'ACCEPTED' | 'WITHDRAWN' | 'DECLINED';
export type RideCounterStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';
export type TouristOfferStatus = 'PENDING' | 'ACCEPTED' | 'COUNTERED' | 'DECLINED';

export interface TouristVehicleOffer {
  id: string;
  publicRef: string;
  packageId: string;
  packageTitle: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  providerName: string;
  destinationName: string;
  listedFareMinor: number;
  offeredFareMinor: number;
  counterFareMinor: number | null;
  rideDate: string;
  pickupTime: string;
  pickupPoint: string;
  message: string;
  status: TouristOfferStatus;
}

export interface VehicleClassMeta {
  type: VehicleType;
  label: string;
  labelBn: string;
  examples: string;
  seatsLabel: string;
  maxSeats: number;
  supportsSelfDrive: boolean;
  startingMinor: number;
  startingUnitLabel: string;
}

export const VEHICLE_CLASSES: VehicleClassMeta[] = [
  {
    type: 'BIKE',
    label: 'Bike / Scooter',
    labelBn: 'বাইক ও স্কুটার',
    examples: '150cc–160cc Street / Scooter',
    seatsLabel: '1–2 riders',
    maxSeats: 2,
    supportsSelfDrive: true,
    startingMinor: 35000,
    startingUnitLabel: 'per hour',
  },
  {
    type: 'TOMTOM_CNG',
    label: 'TomTom / CNG',
    labelBn: 'টমটম ও সিএনজি',
    examples: 'Battery TomTom / 3-Wheeler CNG',
    seatsLabel: '3–5 seats',
    maxSeats: 5,
    supportsSelfDrive: false,
    startingMinor: 25000,
    startingUnitLabel: 'per hour',
  },
  {
    type: 'CAR',
    label: 'Sedan Car',
    labelBn: 'প্রাইভেট কার',
    examples: 'Toyota Axio / Allion / Premio (AC)',
    seatsLabel: '4 seats',
    maxSeats: 4,
    supportsSelfDrive: false,
    startingMinor: 180000,
    startingUnitLabel: 'per trip',
  },
  {
    type: 'MICROBUS',
    label: 'Noah / Hiace',
    labelBn: 'নোয়াহ / হাইএস মাইক্রোবাস',
    examples: 'Toyota Noah / Hiace Super GL (AC)',
    seatsLabel: '7–12 seats',
    maxSeats: 12,
    supportsSelfDrive: false,
    startingMinor: 550000,
    startingUnitLabel: 'full day',
  },
  {
    type: 'JEEP',
    label: 'Chander Gari / Jeep',
    labelBn: 'চাঁদের গাড়ি / জিপ',
    examples: '4x4 Open-Air Coastal & Hill Jeep',
    seatsLabel: '6–10 seats',
    maxSeats: 10,
    supportsSelfDrive: false,
    startingMinor: 180000,
    startingUnitLabel: 'per seat',
  },
];

export const VEHICLE_META_MAP: Record<VehicleType, VehicleClassMeta> = Object.fromEntries(
  VEHICLE_CLASSES.map((v) => [v.type, v]),
) as Record<VehicleType, VehicleClassMeta>;

export const PRICE_UNIT_LABELS: Record<RidePriceUnit, string> = {
  PER_TRIP: 'Per Trip',
  PER_HOUR: 'Per Hour',
  FULL_DAY: 'Full Day',
  PER_SEAT: 'Per Seat',
};

/** Live packages come from /rides/packages. Seed fixtures live only in packages/db. */
export type RidePackage = RidePackageDto;

export interface RideBidCounter {
  id: string;
  proposedUnitPriceMinor: number;
  proposedTotalMinor: number;
  message: string;
  status: RideCounterStatus;
}

export interface RideBid {
  id: string;
  providerId: string;
  providerName: string;
  providerRating: number;
  completedTrips: number;
  vehicleType: VehicleType;
  vehicleLabel: string;
  withDriver: boolean;
  priceUnit: RidePriceUnit;
  unitPriceMinor: number;
  includedHours: number;
  extraHourPriceMinor: number;
  estimatedTotalMinor: number;
  message: string;
  status: RideBidStatus;
  counter: RideBidCounter | null;
}

export interface RideQuoteRequest {
  id: string;
  publicRef: string;
  destinationSlug: string;
  destinationName: string;
  vehicleType: VehicleType;
  withDriver: boolean;
  rideDate: string;
  timeWindow: string;
  pickupPoint: string;
  dropoffPoint: string;
  passengerCount: number;
  priceUnit: RidePriceUnit;
  estimatedHours: number;
  budgetMinor: number | null;
  notes: string;
  bidsCloseLabel: string;
  status: RideRequestStatus;
  bids: RideBid[];
  tourRoute?: SharedTourRouteSummaryDto | null;
}

export interface RideJob {
  id: string;
  publicRef: string;
  requestRef: string;
  providerName: string;
  destinationName: string;
  vehicleType: VehicleType;
  vehicleLabel: string;
  withDriver: boolean;
  pickupPoint: string;
  dropoffPoint: string;
  rideDate: string;
  timeWindow: string;
  passengerCount: number;
  priceUnit: RidePriceUnit;
  unitPriceMinor: number;
  includedHours: number;
  extraHourPriceMinor: number;
  estimatedTotalMinor: number;
  depositMinor: number;
  actualHours: number | null;
  finalTotalMinor: number | null;
  balanceMinor: number | null;
  status: RideJobStatus;
  tourRoute?: SharedTourRouteSummaryDto | null;
}

export function computeRideTotalMinor(
  priceUnit: RidePriceUnit,
  unitPriceMinor: number,
  includedHours: number,
  extraHourPriceMinor: number,
  hoursUsed: number,
  seatsOrQty = 1,
): number {
  const safeHours = Math.max(0, hoursUsed);
  const safeQty = Math.max(1, seatsOrQty);
  if (priceUnit === 'PER_SEAT') {
    return unitPriceMinor * safeQty;
  }
  if (priceUnit === 'PER_HOUR') {
    const baseHours = Math.max(1, includedHours);
    const extraHours = Math.max(0, safeHours - baseHours);
    return unitPriceMinor * baseHours + extraHours * extraHourPriceMinor;
  }
  // PER_TRIP or FULL_DAY
  const extraHours = Math.max(0, safeHours - includedHours);
  return unitPriceMinor + extraHours * extraHourPriceMinor;
}

export function computeRideDepositMinor(totalMinor: number, percent = 20): number {
  if (totalMinor <= 0) return 0;
  return Math.max(100, Math.round((totalMinor * percent) / 100));
}

export function formatBdtMinor(minor: number, lang: 'en' | 'bn' = 'en'): string {
  const bdt = Math.round(minor / 100);
  return lang === 'bn' ? `৳ ${bdt.toLocaleString('bn-BD')}` : `Tk ${bdt.toLocaleString('en-US')}`;
}
