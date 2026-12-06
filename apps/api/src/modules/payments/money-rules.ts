/**
 * Commission and ledger arithmetic (docs/workflows.md sections 6.2 and 6.3).
 * Pure functions over integer minor units; persistence lives elsewhere.
 */

export type LedgerAccount =
  'GATEWAY_CLEARING' | 'PROVIDER_PAYABLE' | 'COMMISSION_REVENUE' | 'PAYOUTS_CLEARING';

export interface LedgerLine {
  account: LedgerAccount;
  debitMinor: number;
  creditMinor: number;
}

function assertMinor(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${value}`);
  }
}

/** round_half_up(value x numerator / denominator), exact for any safe integers. */
function mulDivHalfUp(value: number, numerator: number, denominator: number): number {
  const d = BigInt(denominator);
  return Number((BigInt(value) * BigInt(numerator) * 2n + d) / (d * 2n));
}

export function splitCharge(
  grossMinor: number,
  rateBps: number,
): { commissionMinor: number; providerNetMinor: number } {
  assertMinor(grossMinor, 'grossMinor');
  assertMinor(rateBps, 'rateBps');
  if (rateBps > 10_000) {
    throw new RangeError(`rateBps must not exceed 10000, got ${rateBps}`);
  }
  const commissionMinor = mulDivHalfUp(grossMinor, rateBps, 10_000);
  return { commissionMinor, providerNetMinor: grossMinor - commissionMinor };
}

/**
 * Commission to reverse for one refund. Computed on the running total, so that
 * several partial refunds never drift and a full refund reverses it exactly.
 */
export function refundCommissionShare(input: {
  chargedMinor: number;
  commissionMinor: number;
  refundedBeforeMinor: number;
  refundMinor: number;
}): number {
  const { chargedMinor, commissionMinor, refundedBeforeMinor, refundMinor } = input;
  assertMinor(chargedMinor, 'chargedMinor');
  assertMinor(commissionMinor, 'commissionMinor');
  assertMinor(refundedBeforeMinor, 'refundedBeforeMinor');
  assertMinor(refundMinor, 'refundMinor');
  if (commissionMinor > chargedMinor) {
    throw new RangeError('commission exceeds the charge');
  }
  const refundedAfterMinor = refundedBeforeMinor + refundMinor;
  if (refundedAfterMinor > chargedMinor) {
    throw new RangeError('refunds exceed the charge');
  }
  if (chargedMinor === 0) {
    return 0;
  }
  return (
    mulDivHalfUp(commissionMinor, refundedAfterMinor, chargedMinor) -
    mulDivHalfUp(commissionMinor, refundedBeforeMinor, chargedMinor)
  );
}

const debit = (account: LedgerAccount, amount: number): LedgerLine => ({
  account,
  debitMinor: amount,
  creditMinor: 0,
});

const credit = (account: LedgerAccount, amount: number): LedgerLine => ({
  account,
  debitMinor: 0,
  creditMinor: amount,
});

const nonZero = (lines: LedgerLine[]): LedgerLine[] =>
  lines.filter((line) => line.debitMinor > 0 || line.creditMinor > 0);

export function chargeLines(grossMinor: number, commissionMinor: number): LedgerLine[] {
  return nonZero([
    debit('GATEWAY_CLEARING', grossMinor),
    credit('PROVIDER_PAYABLE', grossMinor - commissionMinor),
    credit('COMMISSION_REVENUE', commissionMinor),
  ]);
}

export function refundLines(refundMinor: number, commissionShareMinor: number): LedgerLine[] {
  return nonZero([
    debit('PROVIDER_PAYABLE', refundMinor - commissionShareMinor),
    debit('COMMISSION_REVENUE', commissionShareMinor),
    credit('GATEWAY_CLEARING', refundMinor),
  ]);
}

export function payoutLines(amountMinor: number): LedgerLine[] {
  assertMinor(amountMinor, 'amountMinor');
  return nonZero([
    debit('PROVIDER_PAYABLE', amountMinor),
    credit('PAYOUTS_CLEARING', amountMinor),
  ]);
}

export function payAtVenueLines(commissionMinor: number): LedgerLine[] {
  assertMinor(commissionMinor, 'commissionMinor');
  return nonZero([
    debit('PROVIDER_PAYABLE', commissionMinor),
    credit('COMMISSION_REVENUE', commissionMinor),
  ]);
}

/**
 * Splits `totalMinor` in proportion to `weights` (largest remainder, ties to the
 * earlier index), so the parts are integers that always sum to the total.
 * With no positive weight the total is split evenly.
 */
export function splitByWeights(totalMinor: number, weights: readonly number[]): number[] {
  assertMinor(totalMinor, 'totalMinor');
  if (weights.length === 0) {
    throw new RangeError('at least one weight is required');
  }
  weights.forEach((weight, index) => assertMinor(weight, `weights[${index}]`));
  const sum = weights.reduce((acc, weight) => acc + weight, 0);
  const effective = sum === 0 ? weights.map(() => 1) : weights;
  const denominator = BigInt(sum === 0 ? weights.length : sum);
  const total = BigInt(totalMinor);

  const parts = effective.map((weight) => (total * BigInt(weight)) / denominator);
  const remainders = effective.map((weight, index) => ({
    index,
    remainder: (total * BigInt(weight)) % denominator,
  }));
  let left = total - parts.reduce((acc, part) => acc + part, 0n);
  remainders.sort((a, b) =>
    a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1,
  );
  for (const { index } of remainders) {
    if (left === 0n) break;
    parts[index]! += 1n;
    left -= 1n;
  }
  return parts.map(Number);
}
