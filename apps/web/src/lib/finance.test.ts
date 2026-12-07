import { describe, expect, it } from 'vitest';
import type { LedgerBalanceDto } from '@coastline/api-contracts';
import { accountAmount, formatRate, parseRatePercent, summarizeBalances } from './finance';

const kol = { id: 'p1', publicId: 'PRV-KOL', name: 'Kolatoli Beds' };
const sug = { id: 'p2', publicId: 'PRV-SUG', name: 'Sugandha Beds' };

describe('finance helpers', () => {
  it('shows each account in its natural direction', () => {
    expect(accountAmount('GATEWAY_CLEARING', 24000)).toBe(24000);
    expect(accountAmount('PROVIDER_PAYABLE', -21600)).toBe(21600);
    expect(accountAmount('COMMISSION_REVENUE', -2400)).toBe(2400);
  });

  it('totals accounts and lists what each provider is owed, largest first', () => {
    const balances: LedgerBalanceDto[] = [
      { account: 'GATEWAY_CLEARING', provider: null, currency: 'BDT', balanceMinor: 30000 },
      { account: 'PROVIDER_PAYABLE', provider: kol, currency: 'BDT', balanceMinor: -9000 },
      { account: 'PROVIDER_PAYABLE', provider: sug, currency: 'BDT', balanceMinor: -18000 },
      { account: 'COMMISSION_REVENUE', provider: kol, currency: 'BDT', balanceMinor: -1000 },
      { account: 'COMMISSION_REVENUE', provider: sug, currency: 'BDT', balanceMinor: -2000 },
    ];
    const { totals, owed } = summarizeBalances(balances);
    const total = (account: string) => totals.find((t) => t.account === account)?.amountMinor;
    expect(total('GATEWAY_CLEARING')).toBe(30000);
    expect(total('PROVIDER_PAYABLE')).toBe(27000);
    expect(total('COMMISSION_REVENUE')).toBe(3000);
    // Accounts without postings still show, as zero.
    expect(total('PAYOUTS_CLEARING')).toBe(0);
    expect(owed.map((row) => [row.provider?.name, row.amountMinor])).toEqual([
      ['Sugandha Beds', 18000],
      ['Kolatoli Beds', 9000],
    ]);
  });

  it('formats and parses rates in percent', () => {
    expect(formatRate(1000)).toBe('10%');
    expect(formatRate(1250)).toBe('12.5%');
    expect(parseRatePercent('12.5')).toBe(1250);
    expect(parseRatePercent(' 0 ')).toBe(0);
    expect(parseRatePercent('100')).toBe(10000);
    for (const bad of ['', '-1', '100.01', '1.234', 'ten', '101']) {
      expect(parseRatePercent(bad)).toBeNull();
    }
  });
});
