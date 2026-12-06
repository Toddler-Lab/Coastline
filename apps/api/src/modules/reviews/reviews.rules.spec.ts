import { describe, expect, it } from 'vitest';
import { REVIEW_LIMITS } from '@coastline/api-contracts';
import {
  firstName,
  foodOrderProgress,
  offeringProgress,
  orderProgress,
  photoJobProgress,
  ratingSummary,
  reservationProgress,
  reviewEligibility,
  reviewWindowEnd,
  rideJobProgress,
} from './reviews.rules';

const DAY = 86_400_000;
const now = new Date('2026-12-06T10:00:00.000Z');
const ago = (days: number) => new Date(now.getTime() - days * DAY);

describe('review rules (WP-25)', () => {
  it('opens a 14-day window from completion', () => {
    expect(reviewWindowEnd(ago(0)).getTime() - now.getTime()).toBe(REVIEW_LIMITS.windowDays * DAY);
  });

  it('allows only completed bookings, inside the window, once, with a listing', () => {
    const done = { state: 'COMPLETED' as const, completedAt: ago(3) };
    const base = { hasSubject: true, alreadyReviewed: false, now };
    expect(reviewEligibility(done, base)).toMatchObject({ eligible: true, reason: null });
    expect(reviewEligibility({ state: 'PENDING' }, base).reason).toBe('NOT_COMPLETED');
    expect(reviewEligibility({ state: 'VOID' }, base).reason).toBe('NOT_REVIEWABLE');
    expect(reviewEligibility({ state: 'COMPLETED', completedAt: ago(15) }, base).reason).toBe(
      'WINDOW_CLOSED',
    );
    expect(reviewEligibility(done, { ...base, hasSubject: false }).reason).toBe('NO_LISTING');
    expect(reviewEligibility(done, { ...base, alreadyReviewed: true }).reason).toBe(
      'ALREADY_REVIEWED',
    );
  });

  it('maps each engine onto completion', () => {
    const at = ago(1);
    expect(orderProgress('CONFIRMED', [{ status: 'CHECKED_IN', checkedInAt: at }])).toEqual({
      state: 'COMPLETED',
      completedAt: at,
    });
    expect(orderProgress('CONFIRMED', [{ status: 'RESERVED', checkedInAt: null }]).state).toBe(
      'PENDING',
    );
    expect(orderProgress('CONFIRMED', [{ status: 'CANCELLED', checkedInAt: null }]).state).toBe(
      'VOID',
    );
    expect(orderProgress('PENDING_PAYMENT', []).state).toBe('PENDING');
    expect(orderProgress('EXPIRED', []).state).toBe('VOID');
    expect(reservationProgress('CHECKED_IN', at).state).toBe('COMPLETED');
    expect(reservationProgress('CONFIRMED', null).state).toBe('PENDING');
    expect(reservationProgress('CANCELLED', null).state).toBe('VOID');
    expect(foodOrderProgress('DELIVERED', at).state).toBe('COMPLETED');
    expect(foodOrderProgress('READY', null).state).toBe('PENDING');
    expect(offeringProgress('COMPLETED', null, at)).toEqual({
      state: 'COMPLETED',
      completedAt: at,
    });
    expect(offeringProgress('NO_SHOW', null, at).state).toBe('VOID');
    expect(offeringProgress('CONFIRMED', null, at).state).toBe('PENDING');
  });

  it('summarises ratings and shows first names only', () => {
    expect(ratingSummary(0, 0)).toEqual({ ratingAvg: 0, ratingCount: 0 });
    expect(ratingSummary(14, 3)).toEqual({ ratingAvg: 4.67, ratingCount: 3 });
    expect(firstName('Nusrat Jahan')).toBe('Nusrat');
    expect(firstName('  ')).toBe('Guest');
  });

  it('completes photo jobs on settlement and rides on completion; disputes wait', () => {
    const at = ago(1);
    expect(photoJobProgress('SETTLED', at)).toEqual({ state: 'COMPLETED', completedAt: at });
    expect(photoJobProgress('DELIVERED', null).state).toBe('PENDING');
    expect(photoJobProgress('DISPUTED', null).state).toBe('PENDING');
    expect(photoJobProgress('CANCELLED', null).state).toBe('VOID');
    expect(rideJobProgress('COMPLETED', at, null)).toEqual({ state: 'COMPLETED', completedAt: at });
    expect(rideJobProgress('SETTLED', null, at)).toEqual({ state: 'COMPLETED', completedAt: at });
    expect(rideJobProgress('IN_PROGRESS', null, null).state).toBe('PENDING');
    expect(rideJobProgress('DISPUTED', at, null).state).toBe('PENDING');
    expect(rideJobProgress('CANCELLED', null, null).state).toBe('VOID');
  });
});
