import { randomBytes } from 'node:crypto';
import type { PhotoPriceUnit } from '@coastline/api-contracts';

export const DEFAULT_DEPOSIT_PERCENT = 20;
export const AUTO_SETTLE_HOURS = 48;
export const REQUEST_EXPIRE_GRACE_HOURS = 24;

/**
 * Computes the estimated shoot total in minor units (BDT paisa) for a given
 * pricing unit and expected photo count.
 */
export function computeEstimatedTotal(
  priceUnit: PhotoPriceUnit,
  unitPriceMinor: number,
  includedCount: number,
  extraUnitPriceMinor: number,
  count: number,
): number {
  const safeCount = Math.max(0, count);
  if (priceUnit === 'PER_PHOTO') {
    return safeCount * unitPriceMinor;
  }
  if (priceUnit === 'PER_HOUR') {
    return unitPriceMinor;
  }
  const extras = Math.max(0, safeCount - includedCount);
  return unitPriceMinor + extras * extraUnitPriceMinor;
}

/**
 * Computes the 20% deposit (rounded to nearest integer minor unit, minimum 100
 * when total > 0).
 */
export function computeDepositMinor(
  estimatedTotalMinor: number,
  depositPercent: number = DEFAULT_DEPOSIT_PERCENT,
): number {
  if (estimatedTotalMinor <= 0) return 0;
  return Math.max(100, Math.round((estimatedTotalMinor * depositPercent) / 100));
}

/**
 * Computes the final settlement total based on the selected (or delivered)
 * photo count.
 */
export function computeFinalTotal(
  priceUnit: PhotoPriceUnit,
  unitPriceMinor: number,
  includedCount: number,
  extraUnitPriceMinor: number,
  selectedCount: number,
): number {
  return computeEstimatedTotal(
    priceUnit,
    unitPriceMinor,
    includedCount,
    extraUnitPriceMinor,
    selectedCount,
  );
}

export function generatePublicRef(prefix: 'REQ' | 'PJOB'): string {
  const token = randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${token}`;
}
