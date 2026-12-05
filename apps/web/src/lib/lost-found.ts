import type {
  ClaimStatus,
  CreateLostFoundReportRequest,
  DisposeItemRequest,
  HandoverRequest,
  LogFoundItemRequest,
  LostFoundCategory,
  LostFoundClaimDto,
  LostFoundDisposal,
  LostFoundMatchStatus,
  LostFoundOwnItemDto,
  LostFoundStaffItemDto,
  LostFoundStaffRowDto,
  LostFoundStatus,
  MediaDto,
  ReceiveFoundItemRequest,
  SubmitClaimRequest,
  SubmitClaimResultDto,
} from '@coastline/api-contracts';
import { ApiError, clientApi } from './api';
import type { Tone } from './tone';

/* -------------------------------------------------------------------------- */
/* Labels and tones                                                           */
/* -------------------------------------------------------------------------- */

export const CATEGORY_LABEL: Record<LostFoundCategory, string> = {
  PHONE: 'Phone',
  WALLET: 'Wallet or purse',
  BAG: 'Bag',
  DOCUMENT: 'Document or card',
  KEYS: 'Keys',
  JEWELLERY: 'Jewellery or watch',
  ELECTRONICS: 'Electronics',
  CLOTHING: 'Clothing or shoes',
  CHILD_ITEM: "Child's item",
  OTHER: 'Something else',
};

export const ITEM_STATUS: Record<LostFoundStatus, { label: string; tone: Tone }> = {
  AWAITING_DROPOFF: { label: 'Waiting for drop-off', tone: 'warn' },
  OPEN: { label: 'Open', tone: 'info' },
  MATCHED: { label: 'Possible match', tone: 'primary' },
  CLAIM_PENDING: { label: 'Claim in progress', tone: 'warn' },
  RETURNED: { label: 'Returned', tone: 'success' },
  EXPIRED: { label: 'Expired', tone: 'neutral' },
  DISPOSED: { label: 'Disposed', tone: 'neutral' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
};

export const CLAIM_STATUS: Record<ClaimStatus, { label: string; tone: Tone }> = {
  SUBMITTED: { label: 'Submitted', tone: 'info' },
  VERIFIED: { label: 'Ready to collect', tone: 'success' },
  REJECTED: { label: 'Not approved', tone: 'danger' },
  HANDED_OVER: { label: 'Collected', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

export const MATCH_STATUS: Record<LostFoundMatchStatus, { label: string; tone: Tone }> = {
  SUGGESTED: { label: 'Suggested', tone: 'info' },
  CONFIRMED: { label: 'Confirmed by desk', tone: 'success' },
  DISMISSED: { label: 'Dismissed', tone: 'neutral' },
};

export const DISPOSAL_LABEL: Record<LostFoundDisposal, string> = {
  DONATED: 'Donated',
  DESTROYED: 'Destroyed',
  RETURNED_TO_FINDER: 'Returned to finder',
};

export type ClaimFailure = { locked: boolean; attemptsRemaining: number };

/** Reads the 422 details of a failed claim attempt. */
export function claimFailure(error: unknown): ClaimFailure | null {
  if (!(error instanceof ApiError) || error.status !== 422) return null;
  const details = error.details as Partial<ClaimFailure> | null;
  if (!details || typeof details.attemptsRemaining !== 'number') return null;
  return { locked: details.locked === true, attemptsRemaining: details.attemptsRemaining };
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'Coastline could not reach its service. Check your connection and try again.';
}

/** `datetime-local` value (Asia/Dhaka wall time) to an ISO instant. */
export function dhakaLocalToIso(value: string): string {
  return new Date(`${value}:00+06:00`).toISOString();
}

/** An ISO instant as a `datetime-local` value in Asia/Dhaka. */
export function isoToDhakaLocal(iso: string): string {
  return new Date(new Date(iso).getTime() + 6 * 3_600_000).toISOString().slice(0, 16);
}

/* -------------------------------------------------------------------------- */
/* Client actions                                                             */
/* -------------------------------------------------------------------------- */

function idempotencyHeaders(): HeadersInit {
  const key =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return { 'Idempotency-Key': key };
}

const post = <T>(path: string, body: object = {}, idempotent = false) =>
  clientApi<T>(path, {
    method: 'POST',
    headers: idempotent ? idempotencyHeaders() : undefined,
    body: JSON.stringify(body),
  });

/** Uploads one image as a private lost-and-found photo. */
export async function uploadLostFoundPhoto(file: File): Promise<MediaDto> {
  const form = new FormData();
  form.append('file', file);
  form.append('purpose', 'LOST_FOUND');
  return clientApi<MediaDto>('/media', { method: 'POST', body: form });
}

export const lostFoundApi = {
  report: (input: CreateLostFoundReportRequest) =>
    post<LostFoundOwnItemDto>('/lost-found', input, true),
  claim: (ref: string, input: SubmitClaimRequest) =>
    post<SubmitClaimResultDto>(`/lost-found/${encodeURIComponent(ref)}/claims`, input, true),
  cancelClaim: (ref: string) =>
    post<LostFoundClaimDto>(`/lost-found/claims/${encodeURIComponent(ref)}/cancel`),
  close: (ref: string) => post<LostFoundOwnItemDto>(`/lost-found/${encodeURIComponent(ref)}/close`),
  renew: (ref: string) => post<LostFoundOwnItemDto>(`/lost-found/${encodeURIComponent(ref)}/renew`),

  logAtDesk: (input: LogFoundItemRequest) =>
    post<LostFoundStaffItemDto>('/desk/lost-found', input, true),
  logAtProvider: (input: LogFoundItemRequest) =>
    post<LostFoundStaffRowDto>('/provider/lost-found', input, true),
  receive: (ref: string, input: ReceiveFoundItemRequest) =>
    post<LostFoundStaffItemDto>(`/desk/lost-found/${encodeURIComponent(ref)}/receive`, input),
  dispose: (ref: string, input: DisposeItemRequest) =>
    post<LostFoundStaffItemDto>(`/desk/lost-found/${encodeURIComponent(ref)}/dispose`, input),
  confirmMatch: (id: string) => post<LostFoundStaffItemDto>(`/desk/matches/${id}/confirm`),
  dismissMatch: (id: string) => post<LostFoundStaffItemDto>(`/desk/matches/${id}/dismiss`),
  verifyClaim: (ref: string) =>
    post<LostFoundStaffItemDto>(`/desk/claims/${encodeURIComponent(ref)}/verify`),
  rejectClaim: (ref: string, reason: string) =>
    post<LostFoundStaffItemDto>(`/desk/claims/${encodeURIComponent(ref)}/reject`, { reason }),
  handover: (ref: string, input: HandoverRequest) =>
    post<LostFoundStaffItemDto>(`/desk/claims/${encodeURIComponent(ref)}/handover`, input),
};
