import type {
  CheckoutQuoteLineDto,
  CreateFoodOrderRequest,
  CreateHotelBookingItem,
  CreateOfferingBookingRequest,
  CreateOrderRequest,
  CreateReservationRequest,
  PaymentDto,
  PaymentMethod,
  PaymentMethodDto,
} from './index';

/**
 * Engines on the shared checkout (docs/workflows.md 3 and 6). A table is paid
 * by its deposit; a table without one is confirmed at once.
 */
export const CHECKOUT_KINDS = [
  'sunbed',
  'stay',
  'table',
  'food',
  'activity',
  'photo',
  'ride',
] as const;
export type CheckoutKind = (typeof CHECKOUT_KINDS)[number];

/** Minutes a checkout holds inventory before it expires unpaid. */
export const CHECKOUT_HOLD_MINUTES = 10;

/**
 * `POST /checkout`: hold the booking described by the engine's own create
 * request. The server prices it; nothing is charged until `pay`.
 */
export type CreateCheckoutRequest =
  | { kind: 'sunbed'; request: CreateOrderRequest }
  | { kind: 'stay'; request: CreateHotelBookingItem }
  | { kind: 'table'; request: CreateReservationRequest }
  | { kind: 'food'; request: CreateFoodOrderRequest }
  | { kind: 'activity'; request: CreateOfferingBookingRequest }
  | { kind: 'photo' | 'ride'; request: { ref: string } };

/**
 * Where a checkout stands, the same for every engine. CONFIRMED covers every
 * paid state of the booking (checked in, preparing, delivered...).
 */
export type CheckoutStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

/** The gateway step the client shows after `pay`. */
export interface CheckoutGatewayDto {
  /** Adapter in use, e.g. `SANDBOX`. The sandbox screen approves or declines without money. */
  provider: string;
  externalRef: string;
  method: PaymentMethod;
  amountMinor: number;
  currency: string;
}

export interface CheckoutDto {
  ref: string;
  kind: CheckoutKind;
  status: CheckoutStatus;
  title: string;
  lines: CheckoutQuoteLineDto[];
  /** What is charged: the full total, or a table deposit (0 when none is due). */
  totalMinor: number;
  currency: string;
  /** When an unpaid hold is released; null once paid, cancelled or expired. */
  holdExpiresAt: string | null;
  methods: PaymentMethodDto[];
  payments: PaymentDto[];
  /** The payment awaiting the gateway, if one is open. */
  gateway: CheckoutGatewayDto | null;
}

/** `POST /checkout/{ref}/pay` (send an `Idempotency-Key`). */
export interface PayCheckoutRequest {
  method: PaymentMethod;
}
