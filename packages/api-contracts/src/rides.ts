/**
 * Shared transport contracts for Ride Fares & Vehicle Hire Marketplace.
 */
import type { SharedTourRouteSummaryDto } from './tour-planner';

export const VEHICLE_TYPES = ['BIKE', 'TOMTOM_CNG', 'CAR', 'MICROBUS', 'JEEP'] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const RIDE_PRICE_UNITS = ['PER_TRIP', 'PER_HOUR', 'FULL_DAY', 'PER_SEAT'] as const;
export type RidePriceUnit = (typeof RIDE_PRICE_UNITS)[number];

export const RIDE_JOB_STATUSES = [
  'PENDING_DEPOSIT',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
  'SETTLED',
  'CANCELLED',
  'DISPUTED',
] as const;
export type RideJobStatus = (typeof RIDE_JOB_STATUSES)[number];

export const TOURIST_OFFER_STATUSES = ['PENDING', 'ACCEPTED', 'COUNTERED', 'DECLINED'] as const;
export type TouristOfferStatus = (typeof TOURIST_OFFER_STATUSES)[number];

export interface RideBidCounterDto {
  id: string;
  proposedUnitPriceMinor: number;
  proposedTotalMinor: number;
  message: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
}

export interface RideBidDto {
  id: string;
  requestId: string;
  providerId: string;
  providerName: string;
  vehicleType: VehicleType;
  vehicleLabel: string;
  withDriver: boolean;
  priceUnit: RidePriceUnit;
  unitPriceMinor: number;
  includedHours: number;
  extraHourPriceMinor: number;
  estimatedTotalMinor: number;
  message: string | null;
  status:
    | 'ACTIVE'
    | 'ACCEPTED'
    | 'WITHDRAWN'
    | 'REJECTED'
    | 'EXPIRED'
    | 'COUNTERED'
    | 'DECLINED'
    | 'CLOSED';
  revision: number;
  currency: string;
  counter: RideBidCounterDto | null;
  createdAt: string;
}

export interface RideQuoteRequestDto {
  id: string;
  publicRef: string;
  destinationId: string;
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
  currency: string;
  notes: string | null;
  bidsCloseAt: string;
  status: 'OPEN' | 'CLOSED' | 'ACCEPTED' | 'CANCELLED' | 'EXPIRED';
  bids: RideBidDto[];
  tourRoute?: SharedTourRouteSummaryDto | null;
  createdAt: string;
}

export interface CreateRideQuoteRequestInput {
  destinationSlug: string;
  vehicleType: VehicleType;
  withDriver?: boolean;
  rideDate: string;
  timeWindow: string;
  pickupPoint: string;
  dropoffPoint: string;
  passengerCount: number;
  priceUnit: RidePriceUnit;
  estimatedHours?: number;
  budgetMinor?: number;
  notes?: string;
  tourRouteId?: string;
}

export interface CreateRideBidInput {
  vehicleLabel: string;
  priceUnit: RidePriceUnit;
  unitPriceMinor: number;
  includedHours?: number;
  extraHourPriceMinor?: number;
  message?: string;
}

export interface CreateRideCounterInput {
  proposedUnitPriceMinor: number;
  message?: string;
}

export interface RideVehicleOfferDto {
  id: string;
  publicRef: string;
  touristId: string;
  providerId: string;
  providerName: string;
  packageSlug: string;
  packageTitle: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  withDriver: boolean;
  destinationSlug: string;
  listedFareMinor: number;
  offeredFareMinor: number;
  counterFareMinor: number | null;
  rideDate: string;
  pickupTime: string;
  pickupPoint: string;
  message: string | null;
  currency: string;
  status: TouristOfferStatus;
  createdAt: string;
}

export interface CreateRideVehicleOfferInput {
  providerId?: string;
  packageSlug: string;
  packageTitle: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  withDriver?: boolean;
  destinationSlug: string;
  listedFareMinor: number;
  offeredFareMinor: number;
  rideDate: string;
  pickupTime: string;
  pickupPoint: string;
  message?: string;
}

export interface RideJobDto {
  ticket?: import('./index').TicketDto | null;
  payments?: import('./index').PaymentDto[];
  id: string;
  publicRef: string;
  touristId: string;
  providerId: string;
  providerName: string;
  requestId: string | null;
  bidId: string | null;
  vehicleType: VehicleType;
  vehicleLabel: string;
  withDriver: boolean;
  destinationName: string;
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
  depositPaidMinor: number;
  actualHours: number | null;
  finalTotalMinor: number | null;
  balanceMinor: number | null;
  balancePaidMinor: number;
  currency: string;
  status: RideJobStatus;
  startedAt: string | null;
  completedAt: string | null;
  settledAt: string | null;
  tourRoute?: SharedTourRouteSummaryDto | null;
  createdAt: string;
}

export interface AttachRideRouteInput {
  tourRouteId: string;
}
