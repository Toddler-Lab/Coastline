import { describe, expect, it } from 'vitest';
import {
  chargeLines,
  type LedgerLine,
  payAtVenueLines,
  payoutLines,
  refundCommissionShare,
  refundLines,
  splitByWeights,
  splitCharge,
} from './money-rules';

const totals = (lines: LedgerLine[]) => ({
  debit: lines.reduce((sum, line) => sum + line.debitMinor, 0),
  credit: lines.reduce((sum, line) => sum + line.creditMinor, 0),
});

describe('splitCharge', () => {
  it('rounds half up', () => {
    expect(splitCharge(1005, 1000)).toEqual({ commissionMinor: 101, providerNetMinor: 904 });
    expect(splitCharge(1004, 1000)).toEqual({ commissionMinor: 100, providerNetMinor: 904 });
  });

  it('rejects fractions, negatives and rates above 100 %', () => {
    expect(() => splitCharge(10.5, 1000)).toThrow(RangeError);
    expect(() => splitCharge(-1, 1000)).toThrow(RangeError);
    expect(() => splitCharge(100, 10_001)).toThrow(RangeError);
  });
});

describe('refundCommissionShare', () => {
  it('reverses the whole commission across partial refunds without drift', () => {
    let refunded = 0;
    let reversed = 0;
    for (const refundMinor of [333, 333, 339]) {
      reversed += refundCommissionShare({
        chargedMinor: 1005,
        commissionMinor: 101,
        refundedBeforeMinor: refunded,
        refundMinor,
      });
      refunded += refundMinor;
    }
    expect(reversed).toBe(101);
  });

  it('rejects refunding more than was charged', () => {
    expect(() =>
      refundCommissionShare({
        chargedMinor: 100,
        commissionMinor: 10,
        refundedBeforeMinor: 60,
        refundMinor: 41,
      }),
    ).toThrow(RangeError);
  });
});

describe('ledger lines', () => {
  it('balance for charges and refunds, with no empty lines', () => {
    expect(totals(chargeLines(1005, 101))).toEqual({ debit: 1005, credit: 1005 });
    expect(totals(refundLines(500, 50))).toEqual({ debit: 500, credit: 500 });
    expect(chargeLines(1000, 0)).toHaveLength(2);
  });

  it('builds balanced payout and pay-at-venue lines and rejects negatives', () => {
    expect(payoutLines(45000)).toEqual([
      { account: 'PROVIDER_PAYABLE', debitMinor: 45000, creditMinor: 0 },
      { account: 'PAYOUTS_CLEARING', debitMinor: 0, creditMinor: 45000 },
    ]);
    expect(payAtVenueLines(5000)).toEqual([
      { account: 'PROVIDER_PAYABLE', debitMinor: 5000, creditMinor: 0 },
      { account: 'COMMISSION_REVENUE', debitMinor: 0, creditMinor: 5000 },
    ]);
    expect(payoutLines(0)).toEqual([]);
    expect(payAtVenueLines(0)).toEqual([]);
    expect(() => payoutLines(-1)).toThrow(RangeError);
    expect(() => payAtVenueLines(-1)).toThrow(RangeError);
  });
});

describe('splitByWeights', () => {
  it('splits in proportion and always sums to the total', () => {
    expect(splitByWeights(1000, [1, 1, 1])).toEqual([334, 333, 333]);
    expect(splitByWeights(1001, [600, 400])).toEqual([601, 400]);
    expect(splitByWeights(0, [5, 5])).toEqual([0, 0]);
    for (const total of [1, 7, 999, 123_457]) {
      const parts = splitByWeights(total, [3, 0, 11, 7]);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
      expect(parts[1]).toBe(0);
    }
  });

  it('splits evenly when every weight is zero', () => {
    expect(splitByWeights(10, [0, 0, 0])).toEqual([4, 3, 3]);
  });

  it('rejects an empty or fractional weight list', () => {
    expect(() => splitByWeights(10, [])).toThrow(RangeError);
    expect(() => splitByWeights(10, [0.5])).toThrow(RangeError);
  });
});
