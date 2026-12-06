import type { PaymentDto } from './index';

export type ListingType =
  | 'STAY'
  | 'DINING'
  | 'SUNBED'
  | 'RIDE'
  | 'BOAT'
  | 'TOUR'
  | 'ACTIVITY'
  | 'TICKET'
  | 'PHOTOGRAPHER'
  | 'GUIDE'
  | 'SHOPPING'
  | 'FACILITY';

/** Every service type, for validation and selection lists. */
export const LISTING_TYPES = [
  'STAY',
  'DINING',
  'SUNBED',
  'RIDE',
  'BOAT',
  'TOUR',
  'ACTIVITY',
  'TICKET',
  'PHOTOGRAPHER',
  'GUIDE',
  'SHOPPING',
  'FACILITY',
] as const satisfies readonly ListingType[];

export type BookingMode =
  'NIGHTS' | 'TIME_SLOT' | 'DEPARTURE' | 'ENTRY' | 'ORDER' | 'QUOTE' | 'INFO';

export type ListingSortOption = 'recommended' | 'price_asc' | 'price_desc' | 'rating';

export interface ProviderPublicProfileDto {
  id: string;
  publicId: string;
  name: string;
  nameBn: string | null;
  kindSummary: string | null;
  about: string | null;
  destinationSlug: string;
  destinationName: string;
  verifiedAt: string | null;
  /** From published reviews of every booking type (WP-25); 0 when none. */
  ratingAvg: number;
  ratingCount: number;
  serviceTypes: ListingType[];
  listings: ListingSummaryDto[];
}

export type ListingStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'ACTIVE'
  | 'CHANGES_REQUESTED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'ARCHIVED';

export type OfferingPriceUnit =
  'PER_BOOKING' | 'PER_PERSON' | 'PER_SEAT' | 'PER_HOUR' | 'PER_PACKAGE' | 'PER_TICKET';

export type OfferingBookingStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'NO_SHOW';

export interface CancellationPolicyDto {
  freeUntilHours: number;
  lateRefundPercent: number;
  noShowRefundPercent: number;
}

export interface ListingSummaryDto {
  id: string;
  publicId: string;
  slug: string;
  type: ListingType;
  bookingMode: BookingMode;
  title: string;
  titleBn: string | null;
  summary: string;
  destinationSlug: string;
  destinationName: string;
  spotSlug: string | null;
  spotName: string | null;
  providerName: string;
  fromPriceMinor: number;
  currency: string;
  ratingAvg: number;
  ratingCount: number;
  featuredImage: string | null;
  attributes: Record<string, unknown>;
}

export interface OfferingDto {
  id: string;
  name: string;
  nameBn: string | null;
  description: string | null;
  priceMinor: number;
  currency: string;
  priceUnit: OfferingPriceUnit;
  durationMinutes: number | null;
  capacity: number;
  minQty: number;
  maxQty: number;
}

export interface ListingDetailDto extends ListingSummaryDto {
  description: string;
  latitude: number | null;
  longitude: number | null;
  galleryImages: string[];
  cancellationPolicy: CancellationPolicyDto;
  offerings: OfferingDto[];
}

export interface OfferingSlotDto {
  id: string;
  offeringId: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  booked: number;
  remaining: number;
  isBlocked: boolean;
}

export interface CreateOfferingBookingRequest {
  listingId: string;
  offeringId: string;
  slotId?: string;
  quantity: number;
  note?: string;
}

export interface OfferingBookingLineDto {
  id: string;
  offeringId: string;
  slotId: string | null;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  nameSnapshot: string;
  startsAt: string | null;
  endsAt: string | null;
}

export interface OfferingBookingDto {
  id: string;
  publicRef: string;
  status: OfferingBookingStatus;
  listingId: string;
  listingSlug: string;
  listingTitle: string;
  listingType: ListingType;
  destinationSlug: string;
  destinationName: string;
  spotName: string | null;
  providerName: string;
  totalMinor: number;
  currency: string;
  holdExpiresAt: string | null;
  checkedInAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  cancellationPolicy: CancellationPolicyDto;
  payments: PaymentDto[];
  lines: OfferingBookingLineDto[];
  ticket: { payload: string; code: string } | null;
}
