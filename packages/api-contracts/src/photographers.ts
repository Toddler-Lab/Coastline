import type { CheckoutPaymentMethod, PaymentMethod } from './index';

export const PHOTOGRAPHER_BOOKING_MODES = ['INSTANT_BOOK', 'REQUEST_ONLY'] as const;
export type PhotographerBookingMode = (typeof PHOTOGRAPHER_BOOKING_MODES)[number];

export const PHOTO_PRICE_UNITS = ['PER_PACKAGE', 'PER_PHOTO', 'PER_HOUR'] as const;
export type PhotoPriceUnit = (typeof PHOTO_PRICE_UNITS)[number];

export const QUOTE_REQUEST_STATUSES = ['OPEN', 'ACCEPTED', 'CANCELLED', 'EXPIRED'] as const;
export type QuoteRequestStatus = (typeof QUOTE_REQUEST_STATUSES)[number];

export const BID_STATUSES = [
  'ACTIVE',
  'COUNTERED',
  'WITHDRAWN',
  'ACCEPTED',
  'DECLINED',
  'CLOSED',
] as const;
export type BidStatus = (typeof BID_STATUSES)[number];

export const BID_COUNTER_STATUSES = ['PENDING', 'ACCEPTED', 'DECLINED'] as const;
export type BidCounterStatus = (typeof BID_COUNTER_STATUSES)[number];

export const PHOTO_JOB_STATUSES = [
  'PENDING_PAYMENT',
  'AWAITING_APPROVAL',
  'SCHEDULED',
  'IN_PROGRESS',
  'DELIVERED',
  'SETTLED',
  'DISPUTED',
  'CANCELLED',
] as const;
export type PhotoJobStatus = (typeof PHOTO_JOB_STATUSES)[number];

export interface PhotographerPackageDto {
  id: string;
  code: string;
  name: string;
  priceUnit: PhotoPriceUnit;
  unitPriceMinor: number;
  includedCount: number;
  extraUnitPriceMinor: number;
  durationMinutes: number;
  deliveryHours: number;
  format: string;
  currency: string;
}

export interface PhotographerSummaryDto {
  id: string;
  publicId: string;
  providerId: string;
  name: string;
  destinationSlug: string;
  destinationName: string;
  spotSlug: string | null;
  spotName: string | null;
  specialty: string;
  bio: string;
  languages: string[];
  styles: string[];
  bookingMode: PhotographerBookingMode;
  responseMinutes: number;
  rating: number;
  reviewCount: number;
  coverImage: string;
  secondaryImage: string | null;
  startingPriceMinor: number;
  currency: string;
}

export interface PhotographerDetailDto extends PhotographerSummaryDto {
  portfolioKeys: string[];
  packages: PhotographerPackageDto[];
}

export interface DirectBookPhotographerRequest {
  packageId: string;
  shootDate: string;
  timeSlot: string;
  paymentMethod?: CheckoutPaymentMethod;
}

export interface BidCounterDto {
  id: string;
  proposedUnitPriceMinor: number;
  proposedTotalMinor: number;
  message: string | null;
  status: BidCounterStatus;
  createdAt: string;
}

export interface BidDto {
  id: string;
  requestId: string;
  providerId: string;
  photographerPublicId: string | null;
  photographerName: string;
  photographerRating: number;
  photographerReviewCount: number;
  photographerResponseMinutes: number;
  photographerCoverImage: string | null;
  packageId: string | null;
  priceUnit: PhotoPriceUnit;
  unitPriceMinor: number;
  includedCount: number;
  extraUnitPriceMinor: number;
  estimatedTotalMinor: number;
  deliveryHours: number;
  message: string | null;
  status: BidStatus;
  revision: number;
  currency: string;
  counter: BidCounterDto | null;
  createdAt: string;
}

export interface QuoteRequestDto {
  id: string;
  publicRef: string;
  destinationSlug: string;
  destinationName: string;
  spotSlug: string | null;
  spotName: string | null;
  shootDate: string;
  timeWindow: string;
  partySize: string;
  style: string;
  expectedCount: number;
  budgetMinor: number | null;
  currency: string;
  notes: string | null;
  bidsCloseAt: string;
  status: QuoteRequestStatus;
  createdAt: string;
  /** Populated for the requesting tourist; empty for providers (sealed bids). */
  bids?: BidDto[];
  /** Populated for a provider viewing open requests: only their own bid if submitted. */
  myBid?: BidDto | null;
}

export interface CreateQuoteRequestPayload {
  destinationSlug: string;
  spotSlug?: string;
  shootDate: string;
  timeWindow: string;
  partySize: string;
  style: string;
  expectedCount: number;
  budgetMinor?: number;
  notes?: string;
  biddingWindowHours?: number;
}

export interface SubmitBidPayload {
  packageId?: string;
  priceUnit: PhotoPriceUnit;
  unitPriceMinor: number;
  includedCount: number;
  extraUnitPriceMinor?: number;
  deliveryHours?: number;
  message?: string;
}

export interface UpdateBidPayload {
  priceUnit?: PhotoPriceUnit;
  unitPriceMinor?: number;
  includedCount?: number;
  extraUnitPriceMinor?: number;
  deliveryHours?: number;
  message?: string;
}

export interface CounterBidPayload {
  proposedUnitPriceMinor: number;
  message?: string;
}

export interface AcceptBidPayload {
  paymentMethod?: CheckoutPaymentMethod;
}

export interface JobPreviewDto {
  id: string;
  imageUrl: string;
  caption: string | null;
  sortOrder: number;
  selected: boolean;
}

export interface JobMessageDto {
  id: string;
  senderUserId: string;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string;
}

export interface JobPaymentDto {
  purpose: import('./index').PaymentPurpose;
  id: string;
  type: 'CHARGE' | 'REFUND';
  provider: string;
  method: PaymentMethod | null;
  status: 'PENDING' | 'SUCCEEDED' | 'FAILED';
  amountMinor: number;
  currency: string;
  externalRef: string | null;
  createdAt: string;
}

export interface PhotoJobDto {
  ticket?: import('./index').TicketDto | null;
  id: string;
  publicRef: string;
  status: PhotoJobStatus;
  photographerPublicId: string;
  photographerName: string;
  photographerCoverImage: string;
  touristName: string;
  destinationName: string;
  spotName: string | null;
  packageName: string | null;
  requestRef: string | null;
  shootDate: string;
  timeSlot: string;
  priceUnit: PhotoPriceUnit;
  unitPriceMinor: number;
  includedCount: number;
  extraUnitPriceMinor: number;
  depositMinor: number;
  estimatedTotalMinor: number;
  deliveredCount: number | null;
  selectedCount: number | null;
  finalTotalMinor: number | null;
  deliveryLink: string | null;
  deliveredAt: string | null;
  settledAt: string | null;
  disputeReason: string | null;
  disputeResolution: string | null;
  rating: number | null;
  reviewComment: string | null;
  reviewedAt: string | null;
  currency: string;
  previews: JobPreviewDto[];
  messages: JobMessageDto[];
  payments: JobPaymentDto[];
  createdAt: string;
}

export interface DeliverJobPayload {
  deliveredCount: number;
  deliveryLink?: string;
  previews?: Array<{
    imageUrl: string;
    caption?: string;
  }>;
}

export interface SelectJobPhotosPayload {
  previewIds?: string[];
  selectedCount?: number;
  paymentMethod?: CheckoutPaymentMethod;
}

export interface DisputeJobPayload {
  reason: string;
}

export interface ResolveDisputePayload {
  finalTotalMinor: number;
  resolution: string;
}

export interface ReviewJobPayload {
  rating: number;
  comment?: string;
}

export interface SendJobMessagePayload {
  body: string;
}

export interface UpdatePhotographerProfilePayload {
  specialty?: string;
  bio?: string;
  languages?: string[];
  styles?: string[];
  bookingMode?: PhotographerBookingMode;
  responseMinutes?: number;
  isPublished?: boolean;
}
