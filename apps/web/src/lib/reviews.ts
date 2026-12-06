import type {
  AdminReviewDto,
  CreateReviewRequest,
  ListingReviewsPageDto,
  OwnReviewDto,
  ProviderReviewDto,
  ProviderReviewsPageDto,
  ReviewIneligibleReason,
  ReviewStatus,
} from '@coastline/api-contracts';
import { clientApi } from './api';
import type { Tone } from './tone';

/** Reviews (WP-25): browser calls; the API derives listing and provider from the booking. */
export const reviewsApi = {
  create: (body: CreateReviewRequest) =>
    clientApi<OwnReviewDto>('/reviews', { method: 'POST', body: JSON.stringify(body) }),
  listingPage: (listingKey: string, cursor: string) =>
    clientApi<ListingReviewsPageDto>(
      `/listings/${encodeURIComponent(listingKey)}/reviews?cursor=${encodeURIComponent(cursor)}`,
    ),
  reply: (id: string, reply: string) =>
    clientApi<ProviderReviewDto>(`/provider/reviews/${encodeURIComponent(id)}/reply`, {
      method: 'POST',
      body: JSON.stringify({ reply }),
    }),
  hide: (id: string, reason: string) =>
    clientApi<AdminReviewDto>(`/admin/reviews/${encodeURIComponent(id)}/hide`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  restore: (id: string, reason: string) =>
    clientApi<AdminReviewDto>(`/admin/reviews/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  providerPage: (providerKey: string, cursor: string) =>
    clientApi<ProviderReviewsPageDto>(
      `/providers/${encodeURIComponent(providerKey)}/reviews?cursor=${encodeURIComponent(cursor)}`,
    ),
};

export const REVIEW_STATUS: Record<ReviewStatus, { label: string; tone: Tone }> = {
  PUBLISHED: { label: 'Published', tone: 'success' },
  HIDDEN: { label: 'Hidden', tone: 'neutral' },
};

/** Why a booking cannot be reviewed now, as English and Bangla visitor copy. */
export const REVIEW_INELIGIBLE_COPY: Record<ReviewIneligibleReason, [string, string] | null> = {
  NOT_COMPLETED: [
    'You can leave a review once this booking is completed.',
    'বুকিংটি সম্পন্ন হলে আপনি রিভিউ দিতে পারবেন।',
  ],
  NOT_REVIEWABLE: [
    'Cancelled, expired and no-show bookings cannot be reviewed.',
    'বাতিল, মেয়াদোত্তীর্ণ বা অনুপস্থিত বুকিংয়ের রিভিউ দেওয়া যায় না।',
  ],
  WINDOW_CLOSED: [
    'The review window for this booking has closed.',
    'এই বুকিংয়ের রিভিউ দেওয়ার সময় শেষ হয়ে গেছে।',
  ],
  // Nothing to rate (e.g. a venue not yet linked to a listing): show nothing.
  NO_LISTING: null,
  ALREADY_REVIEWED: null,
};

/** The key the reviews endpoint accepts for a visitor `/l/[listing]` id. */
export function reviewListingKey(listingId: string, liveListingPublicId?: string | null): string {
  if (liveListingPublicId) return liveListingPublicId;
  const decoded = decodeURIComponent(listingId);
  return decoded.startsWith('activity-') ? decoded.slice(9) : decoded;
}
