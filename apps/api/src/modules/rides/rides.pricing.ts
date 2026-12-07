import { randomBytes } from 'node:crypto';
import type { RidePriceUnit } from '@coastline/api-contracts';

export const RIDE_DEPOSIT_PERCENT = 20;
export const RIDE_AUTO_SETTLE_HOURS = 48;

export function computeRideEstimatedTotal(
  priceUnit: RidePriceUnit,
  unitPriceMinor: number,
  includedHours: number,
  extraHourPriceMinor: number,
  hoursUsed: number,
  passengerCount = 1,
): number {
  const safeHours = Math.max(0, hoursUsed);
  const safePax = Math.max(1, passengerCount);
  if (priceUnit === 'PER_SEAT') {
    return unitPriceMinor * safePax;
  }
  if (priceUnit === 'PER_HOUR') {
    const baseHours = Math.max(1, includedHours);
    const extraHours = Math.max(0, safeHours - baseHours);
    return unitPriceMinor * baseHours + extraHours * extraHourPriceMinor;
  }
  const extraHours = Math.max(0, safeHours - includedHours);
  return unitPriceMinor + extraHours * extraHourPriceMinor;
}

export function computeRideDepositMinor(
  estimatedTotalMinor: number,
  depositPercent: number = RIDE_DEPOSIT_PERCENT,
): number {
  if (estimatedTotalMinor <= 0) return 0;
  return Math.max(100, Math.round((estimatedTotalMinor * depositPercent) / 100));
}

export function generateRidePublicRef(prefix: 'RREQ' | 'RIDE' | 'OFFR'): string {
  const token = randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${token}`;
}
