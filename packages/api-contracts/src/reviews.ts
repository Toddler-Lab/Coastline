/**
 * Reviews (WP-25, workflows.md section 9).
 *
 * A tourist reviews a booking once, within {@link REVIEW_LIMITS.windowDays}
 * days of it completing (check-in, delivery or completion, depending on the
 * engine). The API derives the listing and provider from the booking; the
 * client sends only the booking reference, the rating and the text. The
 * provider replies once. The operator hides a review with a reason; reviews
 * are never deleted. Listing ratings count `PUBLISHED` reviews only.
 *
 * Three views keep data from crossing roles:
 * - `PublicReviewDto`: anyone, published reviews only, first name only.
 * - `ProviderReviewDto`: members of the reviewed provider.
 * - `AdminReviewDto`: admin, including hidden reviews and the hide reason.
 */

export const REVIEW_STATUSES = ['PUBLISHED', 'HIDDEN'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

/** Limits shared by the API validation, the database constraints and the forms. */
export const REVIEW_LIMITS = {
  ratingMin: 1,
  ratingMax: 5,
  bodyMin: 10,
  bodyMax: 2000,
  replyMin: 2,
  replyMax: 1000,
  hideReasonMin: 5,
  hideReasonMax: 500,
  /** Days after completion during which a booking can be reviewed. */
  windowDays: 14,
  pageSize: 10,
  pageSizeMax: 50,
} as const;

/** Booking references from every engine (`BK-…`, `HTL-…`, `RS-…`, `FO-…`, `ACT-…`). */
export const REVIEW_BOOKING_REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{2,40}$/;

export interface CreateReviewRequest {
  bookingRef: string;
  rating: number;
  body: string;
}

export interface ReplyReviewRequest {
  reply: string;
}

export interface HideReviewRequest {
  reason: string;
}

export interface ReviewListingRefDto {
  publicId: string;
  slug: string;
  title: string;
  titleBn: string | null;
}

/** Shown on listing pages. Never carries the tourist id or booking reference. */
export interface PublicReviewDto {
  id: string;
  rating: number;
  body: string;
  /** First name only. */
  authorName: string;
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface ListingReviewsPageDto {
  listing: ReviewListingRefDto;
  ratingAvg: number;
  ratingCount: number;
  reviews: PublicReviewDto[];
  /** Pass as `cursor` for the next page; `null` when there are no more. */
  nextCursor: string | null;
}

/** The tourist's own review, as shown on the trip page. */
export interface OwnReviewDto extends PublicReviewDto {
  bookingRef: string;
  status: ReviewStatus;
  listing: ReviewListingRefDto;
}

export const REVIEW_INELIGIBLE_REASONS = [
  /** Not completed yet: still upcoming, pending payment or in progress. */
  'NOT_COMPLETED',
  /** Cancelled, expired or no-show. */
  'NOT_REVIEWABLE',
  /** The review window has passed. */
  'WINDOW_CLOSED',
  /** The booking is not linked to a listing that takes reviews (rides, photo jobs). */
  'NO_LISTING',
  'ALREADY_REVIEWED',
] as const;
export type ReviewIneligibleReason = (typeof REVIEW_INELIGIBLE_REASONS)[number];

/** `GET /reviews/bookings/{ref}`: whether the caller can review this booking now. */
export interface ReviewEligibilityDto {
  bookingRef: string;
  eligible: boolean;
  reason: ReviewIneligibleReason | null;
  /** Last moment a review is accepted, when the booking has completed. */
  reviewableUntil: string | null;
  listing: ReviewListingRefDto | null;
  review: OwnReviewDto | null;
}

export interface ProviderReviewDto {
  id: string;
  bookingRef: string;
  rating: number;
  body: string;
  authorName: string;
  reply: string | null;
  repliedAt: string | null;
  status: ReviewStatus;
  createdAt: string;
  listing: ReviewListingRefDto;
  canReply: boolean;
}

export interface AdminReviewDto extends ProviderReviewDto {
  provider: { id: string; publicId: string; name: string };
  hiddenReason: string | null;
  hiddenAt: string | null;
}

export interface ReviewListQuery {
  status?: ReviewStatus;
}
