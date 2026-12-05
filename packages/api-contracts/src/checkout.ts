import type {
  CheckoutQuoteLineDto,
  CreateHotelBookingItem,
  CreateOrderRequest,
  OrderStatus,
  PaymentDto,
  PaymentMethod,
  PaymentMethodDto,
} from './index';

/**
 * Engines on the shared checkout (docs/workflows.md 3 and 6). Tables and food
 * orders join next; until then they keep paying on their create endpoints.
 */
export const CHECKOUT_KINDS = ['sunbed', 'stay'] as const;
export type CheckoutKind = (typeof CHECKOUT_KINDS)[number];

/** Minutes a checkout holds inventory before it expires unpaid. */
export const CHECKOUT_HOLD_MINUTES = 10;

/**
 * `POST /checkout`: hold the booking described by the engine's own create
 * request. The server prices it; nothing is charged until `pay`.
 */
export type CreateCheckoutRequest =
  | { kind: 'sunbed'; request: Omit<CreateOrderRequest, 'paymentMethod'> }
  | { kind: 'stay'; request: Omit<CreateHotelBookingItem, 'paymentMethod'> };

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
  status: OrderStatus;
  title: string;
  lines: CheckoutQuoteLineDto[];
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
