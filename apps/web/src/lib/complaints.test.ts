import { describe, expect, it } from 'vitest';
import {
  COMPLAINT_ACTIONS,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
} from '@coastline/api-contracts';
import {
  COMPLAINT_ACTION_LABEL,
  COMPLAINT_CATEGORY_LABEL,
  COMPLAINT_STAFF_STATUS,
  COMPLAINT_STATUS,
  complaintPhotoSrc,
} from './complaints';

describe('complaint labels', () => {
  it('labels every category, status and action from the contract', () => {
    for (const category of COMPLAINT_CATEGORIES) {
      expect(COMPLAINT_CATEGORY_LABEL[category]).toBeTruthy();
    }
    for (const status of COMPLAINT_STATUSES) {
      expect(COMPLAINT_STATUS[status].label).toBeTruthy();
      expect(COMPLAINT_STAFF_STATUS[status].label).toBeTruthy();
    }
    for (const action of COMPLAINT_ACTIONS) {
      expect(COMPLAINT_ACTION_LABEL[action]).toBeTruthy();
    }
  });

  it('does not show visitors internal jargon for an escalation', () => {
    expect(COMPLAINT_STATUS.ESCALATED.label).toBe('With Coastline operations');
  });

  it('serves private photos through the authorised proxy', () => {
    expect(complaintPhotoSrc('abc')).toBe('/lost-found-photo/abc?size=thumb');
    expect(complaintPhotoSrc('abc', 'full')).toBe('/lost-found-photo/abc?size=full');
  });
});

describe('Bangla complaint labels', () => {
  it('has Bangla for every category, status and action, falling back to English in English', async () => {
    const { complaintActionLabel, complaintCategoryLabel, complaintStatus } =
      await import('./complaints');
    const bangla = /[ঀ-৿]/;
    for (const category of COMPLAINT_CATEGORIES) {
      expect(complaintCategoryLabel(category, 'bn')).toMatch(bangla);
      expect(complaintCategoryLabel(category)).toBe(COMPLAINT_CATEGORY_LABEL[category]);
    }
    for (const status of COMPLAINT_STATUSES) {
      expect(complaintStatus(status, 'bn').label).toMatch(bangla);
      expect(complaintStatus(status, 'bn').tone).toBe(COMPLAINT_STATUS[status].tone);
    }
    for (const action of COMPLAINT_ACTIONS) {
      expect(complaintActionLabel(action, 'bn')).toMatch(bangla);
    }
  });
});
