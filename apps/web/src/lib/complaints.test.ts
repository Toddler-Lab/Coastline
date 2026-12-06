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
