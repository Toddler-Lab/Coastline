import type { PaymentMethod } from './index';
import type { ListingType } from './offerings';

/** Double-entry accounts (docs/workflows.md section 6.3). */
export const LEDGER_ACCOUNTS = [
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
