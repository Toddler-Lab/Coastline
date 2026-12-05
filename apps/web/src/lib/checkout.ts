import {
  CHECKOUT_KINDS,
  type CheckoutDto,
  type CheckoutKind,
  type CreateFoodOrderRequest,
  type CreateOrderRequest,
  type CreateReservationRequest,
  type FoodOrderDto,
  type OrderDto,
  type ReservationDto,
} from '@coastline/api-contracts';
import { clientApi } from './api';
import type { ServiceKey } from './services';

/**
 * Shared checkout (design.md 7.8). Every booking flow builds a draft and hands
 * it to /checkout/[draft]; the draft lives in this tab's session storage.
 * Sunbeds and stays are held by the API when the visitor pays (10 minutes) and
 * confirmed by the gateway result; tables and food orders are still created
 * and paid in one call when the visitor approves. The API prices every booking
 * and its amount is the one recorded.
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
  | { kind: 'food'; body: CreateFoodOrderRequest };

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
  ref: string;
  totalMinor: number;
  currency: string;
  provider: string | null;
}

/** Creates the booking once the gateway approves. The server sets the price. */
export async function placeDraft(draft: CheckoutDraft): Promise<PlacedBooking> {
  const { request } = draft;
  switch (request.kind) {
    case 'sunbed': {
      const order = await clientApi<OrderDto>('/orders', {
        method: 'POST',
        body: JSON.stringify(request.body),
      });
      return {
        ref: order.publicRef,
        totalMinor: order.totalMinor,
        currency: order.currency,
        provider: order.payments[0]?.provider ?? null,
      };
    }
    case 'stay': {
      const order = await clientApi<OrderDto>('/hotels/bookings', {
        method: 'POST',
        body: JSON.stringify(request.body),
      });
      return {
        ref: order.publicRef,
        totalMinor: order.totalMinor,
        currency: order.currency,
        provider: order.payments[0]?.provider ?? null,
      };
    }
    case 'table': {
      const reservation = await clientApi<ReservationDto>('/dining/reservations', {
        method: 'POST',
        body: JSON.stringify(request.body),
      });
      return {
        ref: reservation.publicRef,
        totalMinor: reservation.depositMinor,
        currency: reservation.currency,
        provider: reservation.payments[0]?.provider ?? null,
      };
    }
    case 'food': {
      const order = await clientApi<FoodOrderDto>('/dining/food-orders', {
        method: 'POST',
        body: JSON.stringify(request.body),
      });
      return {
        ref: order.publicRef,
        totalMinor: order.totalMinor,
        currency: order.currency,
        provider: order.payments[0]?.provider ?? null,
      };
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Held checkout (WP-10): sunbeds and stays                                   */
/* -------------------------------------------------------------------------- */

/** Kinds that hold first and pay on the gateway; tables and food still pay on create. */
export function isHeldKind(kind: DraftRequest['kind']): kind is CheckoutKind {
  return (CHECKOUT_KINDS as readonly string[]).includes(kind);
}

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
  if (!isHeldKind(request.kind)) {
    throw new Error(`${request.kind} does not use the held checkout yet`);
  }
  return clientApi<CheckoutDto>('/checkout', {
    method: 'POST',
    headers: { 'Idempotency-Key': `checkout-${draft.id}` },
    body: JSON.stringify({ kind: request.kind, request: request.body }),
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
  const paid = checkout.payments.find((p) => p.type === 'CHARGE' && p.status === 'SUCCEEDED');
  return {
    ref: checkout.ref,
    totalMinor: checkout.totalMinor,
    currency: checkout.currency,
    provider: paid?.provider ?? null,
  };
}
