import { describe, expect, it } from 'vitest';
import {
  computeRideDepositMinor,
  computeRideEstimatedTotal,
  generateRidePublicRef,
} from './rides.pricing';

describe('rides.pricing', () => {
  it('computes FULL_DAY and PER_TRIP totals with overtime hours', () => {
    expect(computeRideEstimatedTotal('FULL_DAY', 600000, 10, 60000, 10, 8)).toBe(600000);
    expect(computeRideEstimatedTotal('FULL_DAY', 600000, 10, 60000, 12, 8)).toBe(720000);
    expect(computeRideEstimatedTotal('PER_TRIP', 140000, 5, 25000, 7, 3)).toBe(190000);
  });

  it('computes PER_HOUR totals with minimum included hours and overtime', () => {
    expect(computeRideEstimatedTotal('PER_HOUR', 35000, 2, 30000, 2, 1)).toBe(70000);
    expect(computeRideEstimatedTotal('PER_HOUR', 35000, 2, 30000, 4, 1)).toBe(130000);
  });

  it('computes PER_SEAT totals by passenger count', () => {
    expect(computeRideEstimatedTotal('PER_SEAT', 180000, 4, 50000, 4, 3)).toBe(540000);
  });

  it('computes 20% deposit in integer minor units', () => {
    expect(computeRideDepositMinor(640000)).toBe(128000);
    expect(computeRideDepositMinor(200)).toBe(100);
    expect(computeRideDepositMinor(0)).toBe(0);
  });

  it('generates prefixed public refs', () => {
    expect(generateRidePublicRef('RREQ')).toMatch(/^RREQ-[0-9A-F]{8}$/);
    expect(generateRidePublicRef('RIDE')).toMatch(/^RIDE-[0-9A-F]{8}$/);
    expect(generateRidePublicRef('OFFR')).toMatch(/^OFFR-[0-9A-F]{8}$/);
  });
});
