import type { PaymentMethod } from './index';
import type { ListingType } from './offerings';

/** Double-entry accounts (docs/workflows.md section 6.3). */
export const LEDGER_ACCOUNTS = [
  'LEGACY_CLEARING',
  'GATEWAY_CLEARING',
  'PROVIDER_PAYABLE',
  'COMMISSION_REVENUE',
  'PAYOUTS_CLEARING',
] as const;
export type LedgerAccount = (typeof LEDGER_ACCOUNTS)[number];

export interface FinanceProviderRefDto {
  id: string;
  publicId: string;
  name: string;
}

/**
 * A commission rule. `provider` null applies to the whole service type. The
 * rate in force for a booking is snapshotted on its payments when charged.
 */
export interface CommissionRuleDto {
  id: string;
  listingType: ListingType;
  provider: FinanceProviderRefDto | null;
  /** Basis points: 1000 = 10 %. */
  rateBps: number;
  effectiveFrom: string;
  /** Null while the rule is open. */
  effectiveTo: string | null;
  createdByName: string | null;
  createdAt: string;
}

/** Closes the open rule for the same service type and provider, if any. */
export interface CreateCommissionRuleRequest {
  listingType: ListingType;
  /** Omit or null for a service-type-wide rule. */
  providerId?: string | null;
  rateBps: number;
  /** Defaults to now; may be in the future. */
  effectiveFrom?: string;
}

export interface CommissionRuleQuery {
  listingType?: ListingType;
  providerId?: string;
  /** Include closed rules (default false). */
  includeClosed?: boolean;
}

export interface LedgerLineDto {
  account: LedgerAccount;
  provider: FinanceProviderRefDto | null;
  debitMinor: number;
  creditMinor: number;
  currency: string;
}

/** The payment a ledger entry posts, with the gateway that recorded it. */
export interface LedgerPaymentDto {
  purpose: import('./index').PaymentPurpose;
  id: string;
  type: 'CHARGE' | 'REFUND';
  /** Adapter that recorded it, e.g. `SANDBOX` (no money moved). */
  provider: string;
  method: PaymentMethod | null;
  externalRef: string | null;
  amountMinor: number;
  currency: string;
}

export interface LedgerEntryDto {
  id: string;
  /** `PAYMENT_CHARGE` or `PAYMENT_REFUND` today; payouts add more. */
  sourceType: string;
  sourceId: string;
  memo: string;
  postedAt: string;
  reversesEntryId: string | null;
  /** Set for payment entries (`PAYMENT_CHARGE`, `PAYMENT_REFUND`). */
  payment: LedgerPaymentDto | null;
  lines: LedgerLineDto[];
}

export interface LedgerQuery {
  providerId?: string;
  sourceId?: string;
  cursor?: string;
  limit?: number;
}

export interface LedgerPageDto {
  items: LedgerEntryDto[];
  nextCursor: string | null;
}

/** Debit minus credit for one account, provider and currency. */
export interface LedgerBalanceDto {
  account: LedgerAccount;
  provider: FinanceProviderRefDto | null;
  currency: string;
  balanceMinor: number;
}

export const PAYOUT_STATUSES = ['DRAFT', 'APPROVED', 'PAID'] as const;
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export interface AdminPaymentAllocationDto {
  id: string;
  provider: FinanceProviderRefDto | null;
  listingType: ListingType;
  rateBps: number;
  grossMinor: number;
  commissionMinor: number;
  providerNetMinor: number;
  currency: string;
}

export interface AdminPaymentDto {
  purpose: import('./index').PaymentPurpose;
  id: string;
  type: 'CHARGE' | 'REFUND';
  /** Adapter that recorded it, e.g. `SANDBOX` (no money moved). */
  provider: string;
  method: PaymentMethod | null;
  status: 'PENDING' | 'SUCCEEDED' | 'FAILED';
  amountMinor: number;
  commissionMinor: number | null;
  providerNetMinor: number | null;
  /** Remaining refundable amount for succeeded CHARGE rows; 0 otherwise. */
  refundableMinor: number;
  currency: string;
  externalRef: string | null;
  createdAt: string;
  allocations: AdminPaymentAllocationDto[];
}

export interface AdminPaymentsQuery {
  providerId?: string;
  status?: 'PENDING' | 'SUCCEEDED' | 'FAILED';
  type?: 'CHARGE' | 'REFUND';
  method?: PaymentMethod;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}

export interface AdminPaymentsPageDto {
  items: AdminPaymentDto[];
  nextCursor: string | null;
}

export interface AdminRefundPaymentRequest {
  /** Omit to refund the full remaining refundable amount. */
  amountMinor?: number;
  reason: string;
}

export interface FinanceSummaryDto {
  currency: string;
  grossChargedMinor: number;
  refundedMinor: number;
  netCollectedMinor: number;
  commissionEarnedMinor: number;
  providerPayableMinor: number;
  paidOutMinor: number;
}

export interface PayoutItemDto {
  id: string;
  paymentId: string;
  paymentAllocationId: string;
  paymentProvider: string;
  paymentMethod: PaymentMethod | null;
  paymentType: 'CHARGE' | 'REFUND';
  externalRef: string | null;
  amountMinor: number;
  createdAt: string;
}

export interface PayoutDto {
  id: string;
  publicRef: string;
  provider: FinanceProviderRefDto;
  periodStart: string;
  periodEnd: string;
  amountMinor: number;
  currency: string;
  status: PayoutStatus;
  methodLabel: string | null;
  reference: string | null;
  paidAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  itemCount: number;
  items?: PayoutItemDto[];
}

export interface CreatePayoutRequest {
  providerId: string;
  periodStart: string;
  periodEnd: string;
  currency?: string;
  methodLabel?: string;
}

export interface MarkPayoutPaidRequest {
  reference: string;
}

export interface PayoutsQuery {
  providerId?: string;
  status?: PayoutStatus;
}

export interface ProviderEarningsQuery {
  providerId?: string;
  from?: string;
  to?: string;
}

export interface ProviderEarningsLineDto {
  allocationId: string;
  paymentId: string;
  paymentType: 'CHARGE' | 'REFUND';
  /** Adapter that recorded the payment, e.g. `SANDBOX` (no money moved). */
  paymentProvider: string;
  paymentMethod: PaymentMethod | null;
  externalRef: string | null;
  listingType: ListingType;
  rateBps: number;
  grossMinor: number;
  commissionMinor: number;
  providerNetMinor: number;
  currency: string;
  payoutRef: string | null;
  createdAt: string;
}

export interface ProviderEarningsDto {
  provider: FinanceProviderRefDto;
  currency: string;
  grossMinor: number;
  commissionMinor: number;
  refundedMinor: number;
  netEarnedMinor: number;
  paidOutMinor: number;
  payableMinor: number;
  items: ProviderEarningsLineDto[];
}
