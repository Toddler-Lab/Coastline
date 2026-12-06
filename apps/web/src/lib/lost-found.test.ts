import { describe, expect, it } from 'vitest';
import {
  LOST_FOUND_CATEGORIES,
  LOST_FOUND_STATUSES,
  CLAIM_STATUSES,
} from '@coastline/api-contracts';
import { ApiError } from './api';
import {
  CATEGORY_LABEL,
  CLAIM_STATUS,
  ITEM_STATUS,
  claimFailure,
  dhakaLocalToIso,
  isoToDhakaLocal,
} from './lost-found';

describe('lost and found helpers', () => {
  it('converts Asia/Dhaka wall time to UTC and back', () => {
    expect(dhakaLocalToIso('2026-12-02T15:30')).toBe('2026-12-02T09:30:00.000Z');
    expect(isoToDhakaLocal('2026-12-02T09:30:00.000Z')).toBe('2026-12-02T15:30');
  });

  it('reads claim failure details from a 422 only', () => {
    const failed = new ApiError(422, {
      message: 'Those answers do not match.',
      details: { locked: false, attemptsRemaining: 2 },
    });
    expect(claimFailure(failed)).toEqual({ locked: false, attemptsRemaining: 2 });
    expect(claimFailure(new ApiError(409, { message: 'x' }))).toBeNull();
    expect(claimFailure(new Error('offline'))).toBeNull();
  });

  it('labels every category and status, and every status has a text label', () => {
    for (const category of LOST_FOUND_CATEGORIES) expect(CATEGORY_LABEL[category]).toBeTruthy();
    for (const status of LOST_FOUND_STATUSES) expect(ITEM_STATUS[status].label).toBeTruthy();
    for (const status of CLAIM_STATUSES) expect(CLAIM_STATUS[status].label).toBeTruthy();
  });
});

describe('Bangla lost and found labels', () => {
  it('has Bangla for every category and status and keeps the tone', async () => {
    const { categoryLabel, claimStatus, itemStatus } = await import('./lost-found');
    const bangla = /[ঀ-৿]/;
    for (const category of LOST_FOUND_CATEGORIES) {
      expect(categoryLabel(category, 'bn')).toMatch(bangla);
      expect(categoryLabel(category)).toBe(CATEGORY_LABEL[category]);
    }
    for (const status of LOST_FOUND_STATUSES) {
      expect(itemStatus(status, 'bn').label).toMatch(bangla);
      expect(itemStatus(status, 'bn').tone).toBe(ITEM_STATUS[status].tone);
    }
    for (const status of CLAIM_STATUSES) {
      expect(claimStatus(status, 'bn').label).toMatch(bangla);
      expect(claimStatus(status, 'en')).toEqual(CLAIM_STATUS[status]);
    }
  });
});
