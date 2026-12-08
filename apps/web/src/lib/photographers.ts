import type {
  AcceptBidPayload,
  BidDto,
  CounterBidPayload,
  CreateQuoteRequestPayload,
  DeliverJobPayload,
  DirectBookPhotographerRequest,
  DisputeJobPayload,
  PhotographerDetailDto,
  PhotographerSummaryDto,
  PhotoJobDto,
  QuoteRequestDto,
  ReviewJobPayload,
  SelectJobPhotosPayload,
  SendJobMessagePayload,
  SubmitBidPayload,
  UpdateBidPayload,
  UpdatePhotographerProfilePayload,
} from '@coastline/api-contracts';
import { clientApi } from './api';

function idempotencyHeaders(): HeadersInit {
  const key =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return { 'Idempotency-Key': key };
}

export async function listPhotographers(params?: {
  destination?: string;
  style?: string;
  maxBudgetMinor?: number;
  sort?: 'recommended' | 'rating' | 'response';
  q?: string;
}): Promise<PhotographerSummaryDto[]> {
  const query = new URLSearchParams();
  if (params?.destination) query.set('destination', params.destination);
  if (params?.style) query.set('style', params.style);
  if (params?.maxBudgetMinor !== undefined)
    query.set('maxBudgetMinor', String(params.maxBudgetMinor));
  if (params?.sort) query.set('sort', params.sort);
  if (params?.q) query.set('q', params.q);
  const qs = query.toString();
  return clientApi<PhotographerSummaryDto[]>(`/photographers${qs ? `?${qs}` : ''}`);
}

export async function getPhotographer(publicId: string): Promise<PhotographerDetailDto> {
  return clientApi<PhotographerDetailDto>(`/photographers/${encodeURIComponent(publicId)}`);
}

export async function directBookPhotographer(
  publicId: string,
  payload: DirectBookPhotographerRequest,
): Promise<PhotoJobDto> {
  return clientApi<PhotoJobDto>(`/photographers/${encodeURIComponent(publicId)}/book`, {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function createQuoteRequest(
  payload: CreateQuoteRequestPayload,
): Promise<QuoteRequestDto> {
  return clientApi<QuoteRequestDto>('/quote-requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function listMyQuoteRequests(): Promise<QuoteRequestDto[]> {
  return clientApi<QuoteRequestDto[]>('/quote-requests/me');
}

/** One of the caller's own requests, with every sealed bid sent to it. */
export async function getQuoteRequest(ref: string): Promise<QuoteRequestDto> {
  return clientApi<QuoteRequestDto>(`/quote-requests/${encodeURIComponent(ref)}`);
}

export async function cancelQuoteRequest(ref: string): Promise<QuoteRequestDto> {
  return clientApi<QuoteRequestDto>(`/quote-requests/${encodeURIComponent(ref)}/cancel`, {
    method: 'POST',
  });
}

export async function counterBid(bidId: string, payload: CounterBidPayload): Promise<BidDto> {
  return clientApi<BidDto>(`/bids/${encodeURIComponent(bidId)}/counter`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function acceptBid(
  bidId: string,
  payload: AcceptBidPayload = {},
): Promise<PhotoJobDto> {
  return clientApi<PhotoJobDto>(`/bids/${encodeURIComponent(bidId)}/accept`, {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function listMyPhotoJobs(): Promise<PhotoJobDto[]> {
  return clientApi<PhotoJobDto[]>('/photo-jobs/me');
}

export async function selectJobPhotos(
  ref: string,
  payload: SelectJobPhotosPayload,
): Promise<PhotoJobDto> {
  return clientApi<PhotoJobDto>(`/photo-jobs/${encodeURIComponent(ref)}/selection`, {
    method: 'POST',
    headers: idempotencyHeaders(),
    body: JSON.stringify(payload),
  });
}

export async function disputeJob(ref: string, payload: DisputeJobPayload): Promise<PhotoJobDto> {
  return clientApi<PhotoJobDto>(`/photo-jobs/${encodeURIComponent(ref)}/dispute`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reviewJob(ref: string, payload: ReviewJobPayload): Promise<PhotoJobDto> {
  return clientApi<PhotoJobDto>(`/photo-jobs/${encodeURIComponent(ref)}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function sendJobMessage(
  ref: string,
  payload: SendJobMessagePayload,
): Promise<PhotoJobDto> {
  return clientApi<PhotoJobDto>(`/photo-jobs/${encodeURIComponent(ref)}/messages`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/* Provider / Photographer endpoints */

export async function getProviderPhotographerProfile(): Promise<PhotographerDetailDto> {
  return clientApi<PhotographerDetailDto>('/provider/photographer/profile');
}

export async function updateProviderPhotographerProfile(
  payload: UpdatePhotographerProfilePayload,
): Promise<PhotographerDetailDto> {
  return clientApi<PhotographerDetailDto>('/provider/photographer/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function listProviderRequests(): Promise<QuoteRequestDto[]> {
  return clientApi<QuoteRequestDto[]>('/provider/requests');
}

export async function submitProviderBid(
  requestRef: string,
  payload: SubmitBidPayload,
): Promise<BidDto> {
  return clientApi<BidDto>(`/provider/requests/${encodeURIComponent(requestRef)}/bids`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateProviderBid(bidId: string, payload: UpdateBidPayload): Promise<BidDto> {
  return clientApi<BidDto>(`/provider/bids/${encodeURIComponent(bidId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function withdrawProviderBid(bidId: string): Promise<BidDto> {
  return clientApi<BidDto>(`/provider/bids/${encodeURIComponent(bidId)}/withdraw`, {
    method: 'POST',
  });
}

export async function respondToCounter(
  counterId: string,
  decision: 'accept' | 'decline',
): Promise<BidDto> {
  return clientApi<BidDto>(`/provider/counters/${encodeURIComponent(counterId)}/${decision}`, {
    method: 'POST',
  });
}

export async function listProviderJobs(): Promise<PhotoJobDto[]> {
  return clientApi<PhotoJobDto[]>('/provider/jobs');
}

export async function approveProviderJob(ref: string): Promise<PhotoJobDto> {
  return clientApi<PhotoJobDto>(`/provider/jobs/${encodeURIComponent(ref)}/approve`, {
    method: 'POST',
  });
}

export async function declineProviderJob(ref: string): Promise<PhotoJobDto> {
  return clientApi<PhotoJobDto>(`/provider/jobs/${encodeURIComponent(ref)}/decline`, {
    method: 'POST',
  });
}

export async function startProviderJob(ref: string): Promise<PhotoJobDto> {
  return clientApi<PhotoJobDto>(`/provider/jobs/${encodeURIComponent(ref)}/start`, {
    method: 'POST',
  });
}

export async function deliverProviderJob(
  ref: string,
  payload: DeliverJobPayload,
): Promise<PhotoJobDto> {
  return clientApi<PhotoJobDto>(`/provider/jobs/${encodeURIComponent(ref)}/deliver`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
