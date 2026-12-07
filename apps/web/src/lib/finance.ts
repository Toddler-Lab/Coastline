import type {
  FinanceProviderRefDto,
  LedgerAccount,
  LedgerBalanceDto,
  ListingType,
  PayoutStatus,
} from '@coastline/api-contracts';

/** Plain-language names for the double-entry accounts (workflows.md 6.3). */
export const ACCOUNT_LABELS: Record<LedgerAccount, string> = {
  LEGACY_CLEARING: 'Legacy payments awaiting allocation',
  GATEWAY_CLEARING: 'Held at the gateway',
  PROVIDER_PAYABLE: 'Owed to providers',
  COMMISSION_REVENUE: 'Commission earned',
  PAYOUTS_CLEARING: 'Paid out to providers',
};

export const ACCOUNT_HINTS: Record<LedgerAccount, string> = {
  LEGACY_CLEARING: 'Historical gross payments; commission and provider shares are unknown',
  GATEWAY_CLEARING: 'Charges minus refunds, before payouts',
  PROVIDER_PAYABLE: 'Provider share not yet paid out',
  COMMISSION_REVENUE: 'Coastline commission, net of refunds',
  PAYOUTS_CLEARING: 'Recorded payouts marked paid',
};

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  STAY: 'Stays',
  DINING: 'Dining',
  SUNBED: 'Sunbeds',
  RIDE: 'Rides',
  BOAT: 'Boats',
  TOUR: 'Tours',
  ACTIVITY: 'Activities',
  TICKET: 'Tickets',
  PHOTOGRAPHER: 'Photographers',
  GUIDE: 'Guides',
  SHOPPING: 'Shopping',
  FACILITY: 'Facilities',
};

export const SOURCE_LABELS: Record<string, string> = {
  PAYMENT_CHARGE: 'Charge',
  PAYMENT_REFUND: 'Refund',
  PAYOUT_PAID: 'Payout',
};

export const PAYOUT_STATUS_LABELS: Record<PayoutStatus, string> = {
  DRAFT: 'Draft',
  APPROVED: 'Approved',
  PAID: 'Paid',
};

export const PAYOUT_STATUS_TONES: Record<PayoutStatus, 'neutral' | 'warn' | 'success'> = {
  DRAFT: 'neutral',
  APPROVED: 'warn',
  PAID: 'success',
};

/** Only the gateway account carries debit balances; the others are owed or earned. */
const DEBIT_NORMAL: ReadonlySet<LedgerAccount> = new Set(['GATEWAY_CLEARING']);

/** A balance as a positive amount in the account's natural direction. */
export function accountAmount(account: LedgerAccount, balanceMinor: number): number {
  return DEBIT_NORMAL.has(account) ? balanceMinor : -balanceMinor;
}

export interface AccountTotal {
  account: LedgerAccount;
  currency: string;
  amountMinor: number;
}

export interface ProviderOwed {
  provider: FinanceProviderRefDto | null;
  currency: string;
  amountMinor: number;
}

/**
 * One total per account and currency, plus what each provider is owed,
 * largest first. Accounts with no postings are shown as zero in BDT.
 */
export function summarizeBalances(balances: LedgerBalanceDto[]): {
  totals: AccountTotal[];
  owed: ProviderOwed[];
} {
  const totals = new Map<string, AccountTotal>();
  for (const account of Object.keys(ACCOUNT_LABELS) as LedgerAccount[]) {
    totals.set(`${account}|BDT`, { account, currency: 'BDT', amountMinor: 0 });
  }
  const owed: ProviderOwed[] = [];
  for (const row of balances) {
    const key = `${row.account}|${row.currency}`;
    const total = totals.get(key) ?? {
      account: row.account,
      currency: row.currency,
      amountMinor: 0,
    };
    total.amountMinor += accountAmount(row.account, row.balanceMinor);
    totals.set(key, total);
    if (row.account === 'PROVIDER_PAYABLE') {
      owed.push({
        provider: row.provider,
        currency: row.currency,
        amountMinor: accountAmount(row.account, row.balanceMinor),
      });
    }
  }
  return {
    totals: [...totals.values()],
    owed: owed.filter((row) => row.amountMinor !== 0).sort((a, b) => b.amountMinor - a.amountMinor),
  };
}

/** 1000 basis points -> "10%", 1250 -> "12.5%". */
export function formatRate(bps: number): string {
  return `${Number((bps / 100).toFixed(2))}%`;
}

/** "12.5" -> 1250; null when it is not a rate between 0 and 100 with at most two decimals. */
export function parseRatePercent(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(trimmed)) return null;
  const bps = Math.round(Number(trimmed) * 100);
  return bps >= 0 && bps <= 10_000 ? bps : null;
}
