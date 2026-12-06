import {
  type CheckoutDto,
  type CreateFoodOrderRequest,
  type CreateOfferingBookingRequest,
  type CreateOrderRequest,
  type CreateReservationRequest,
} from '@coastline/api-contracts';
import { clientApi } from './api';
import type { ServiceKey } from './services';

/**
 * Shared checkout (design.md 7.8). Every booking flow builds a draft and hands
 * it to /checkout/[draft]; the draft lives in this tab's session storage.
 * The API holds the booking when the visitor pays (10 minutes) and confirms it
 * on the gateway result; a table without a deposit is confirmed at once. The
 * API prices every booking and its amount is the one recorded.
 */

export interface StayRequest {
  hotelId: string;
  roomTypeId: string;
  checkInDate: string;
  checkOutDate: string;
  guestsCount: number;
}

export type DraftRequest =
  | { kind: 'sunbed'; body: CreateOrderRequest }
  | { kind: 'stay'; body: StayRequest }
  | { kind: 'table'; body: CreateReservationRequest }
  | { kind: 'food'; body: CreateFoodOrderRequest }
  | { kind: 'activity'; body: CreateOfferingBookingRequest }
  | { kind: 'photo' | 'ride'; body: { ref: string } };

export interface DraftLine {
  label: string;
  detail?: string;
  amountMinor: number;
}

export interface CheckoutDraft {
  id: string;
  createdAt: string;
  service: ServiceKey;
  title: string;
  subtitle: string;
  when: string;
  lines: DraftLine[];
  totalMinor: number;
  currency: string;
  /** What is charged now when it differs from the total (a deposit). */
  payNowLabel?: string;
  cancellation: string;
  backHref: string;
  request: DraftRequest;
}

export const PAYMENT_METHODS = [
  { id: 'BKASH', label: 'bKash', hint: 'Mobile wallet' },
  { id: 'NAGAD', label: 'Nagad', hint: 'Mobile wallet' },
  { id: 'CARD', label: 'Card', hint: 'Visa, Mastercard, Amex' },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]['id'];

const PREFIX = 'coastline_checkout_';

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  }
  return Math.random().toString(36).slice(2, 14);
}

export function saveDraft(draft: Omit<CheckoutDraft, 'id' | 'createdAt'>): string {
  const id = newId();
  const full: CheckoutDraft = { ...draft, id, createdAt: new Date().toISOString() };
  sessionStorage.setItem(PREFIX + id, JSON.stringify(full));
  return id;
}

export function loadDraft(id: string): CheckoutDraft | null {
  try {
    const raw = sessionStorage.getItem(PREFIX + id);
    return raw ? (JSON.parse(raw) as CheckoutDraft) : null;
  } catch {
    return null;
  }
}

export function clearDraft(id: string): void {
  sessionStorage.removeItem(PREFIX + id);
}

export interface PlacedBooking {
  purpose?: import('@coastline/api-contracts').PaymentPurpose;
  ref: string;
  totalMinor: number;
  currency: string;
  provider: string | null;
}

/* -------------------------------------------------------------------------- */
/* Held checkout (WP-10)                                                      */
/* -------------------------------------------------------------------------- */

function idempotencyKey(scope: string): Record<string, string> {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : Math.random().toString(36).slice(2);
  return { 'Idempotency-Key': `${scope}-${random}`.slice(0, 120) };
}

/**
 * Holds the booking for this draft. The key is the draft's own, so a retried
 * or double-clicked request returns the same hold instead of a second one.
 */
export function holdDraft(draft: CheckoutDraft): Promise<CheckoutDto> {
  const { request } = draft;
  // The method is chosen at pay. Drafts saved before checkout held bookings
  // may still carry one, which the API would refuse.
  const { paymentMethod: _legacy, ...body } = request.body as typeof request.body & {
    paymentMethod?: unknown;
  };
  return clientApi<CheckoutDto>('/checkout', {
    method: 'POST',
    headers: { 'Idempotency-Key': `checkout-${draft.id}` },
    body: JSON.stringify({ kind: request.kind, request: body }),
  });
}

/** Opens the charge on the gateway; the result names the gateway step. */
export function payHeld(ref: string, method: PaymentMethodId): Promise<CheckoutDto> {
  return clientApi<CheckoutDto>(`/checkout/${encodeURIComponent(ref)}/pay`, {
    method: 'POST',
    headers: idempotencyKey(`pay-${ref}`),
    body: JSON.stringify({ method }),
  });
}

/** The sandbox gateway's Approve / Decline buttons. */
export function answerSandbox(
  externalRef: string,
  outcome: 'approve' | 'decline',
): Promise<CheckoutDto> {
  return clientApi<CheckoutDto>(`/payments/sandbox/${encodeURIComponent(externalRef)}/${outcome}`, {
    method: 'POST',
  });
}

export function placedFromCheckout(checkout: CheckoutDto): PlacedBooking {
  const paid = [...checkout.payments]
    .reverse()
    .find((p) => p.type === 'CHARGE' && p.status === 'SUCCEEDED');
  return {
    ref: checkout.ref,
    totalMinor: checkout.totalMinor,
    currency: checkout.currency,
    provider: paid?.provider ?? null,
    purpose: paid?.purpose,
  };
}

/** Existing job, priced again by the API when held. */
export function saveJobDraft(
  kind: 'photo' | 'ride',
  ref: string,
  title: string,
  amountMinor: number,
  when: string,
): string {
  return saveDraft({
    service: kind === 'photo' ? 'photographers' : 'rides',
    title,
    subtitle: ref,
    when,
    totalMinor: amountMinor,
    currency: 'BDT',
    lines: [{ label: 'Pay now', amountMinor }],
    cancellation: 'See the booking cancellation policy in Trips.',
    backHref: `/trips/${ref}`,
    request: { kind, body: { ref } },
  });
}
