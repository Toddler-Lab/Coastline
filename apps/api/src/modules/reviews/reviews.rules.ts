import { REVIEW_LIMITS, type ReviewIneligibleReason } from '@coastline/api-contracts';

/**
 * Pure review rules (WP-25, workflows.md section 9). No I/O, so every rule is
 * unit tested; the service maps each engine's booking onto
 * {@link BookingProgress} and asks these functions what is allowed.
 */

const DAY_MS = 86_400_000;

/**
 * Where a booking stands for reviewing, whatever the engine:
 * - `COMPLETED`: checked in, delivered or completed at `completedAt`.
 * - `PENDING`: paid or held but not completed yet.
 * - `VOID`: cancelled, expired or no-show; never reviewable.
 */
export type BookingProgress =
  { state: 'COMPLETED'; completedAt: Date } | { state: 'PENDING' } | { state: 'VOID' };

export interface Eligibility {
  eligible: boolean;
  reason: ReviewIneligibleReason | null;
  reviewableUntil: Date | null;
}

export function reviewWindowEnd(completedAt: Date): Date {
  return new Date(completedAt.getTime() + REVIEW_LIMITS.windowDays * DAY_MS);
}

export function reviewEligibility(
  progress: BookingProgress,
  options: { hasSubject: boolean; alreadyReviewed: boolean; now: Date },
): Eligibility {
  const until = progress.state === 'COMPLETED' ? reviewWindowEnd(progress.completedAt) : null;
  const no = (reason: ReviewIneligibleReason): Eligibility => ({
    eligible: false,
    reason,
    reviewableUntil: until,
  });
  if (options.alreadyReviewed) return no('ALREADY_REVIEWED');
  if (!options.hasSubject) return no('NO_LISTING');
  if (progress.state === 'VOID') return no('NOT_REVIEWABLE');
  if (progress.state === 'PENDING') return no('NOT_COMPLETED');
  if (options.now.getTime() > until!.getTime()) return no('WINDOW_CLOSED');
  return { eligible: true, reason: null, reviewableUntil: until };
}

/** Latest of the given timestamps, ignoring nulls. */
export function latest(dates: Array<Date | null | undefined>): Date | null {
  let best: Date | null = null;
  for (const date of dates) {
    if (date && (!best || date.getTime() > best.getTime())) best = date;
  }
  return best;
}

/**
 * Sunbed and hotel orders: a confirmed order is completed once any of its
 * items is checked in; the latest check-in starts the window.
 */
export function orderProgress(
  status: string,
  items: Array<{ status: string; checkedInAt: Date | null }>,
): BookingProgress {
  if (status === 'CANCELLED' || status === 'EXPIRED') return { state: 'VOID' };
  if (status !== 'CONFIRMED') return { state: 'PENDING' };
  const checkedIn = latest(
    items.filter((item) => item.status === 'CHECKED_IN').map((item) => item.checkedInAt),
  );
  if (checkedIn) return { state: 'COMPLETED', completedAt: checkedIn };
  if (items.length > 0 && items.every((item) => item.status === 'CANCELLED')) {
    return { state: 'VOID' };
  }
  return { state: 'PENDING' };
}

export function reservationProgress(status: string, checkedInAt: Date | null): BookingProgress {
  if (status === 'CHECKED_IN' && checkedInAt)
    return { state: 'COMPLETED', completedAt: checkedInAt };
  if (status === 'CANCELLED' || status === 'EXPIRED') return { state: 'VOID' };
  return { state: 'PENDING' };
}

export function foodOrderProgress(status: string, deliveredAt: Date | null): BookingProgress {
  if (status === 'DELIVERED' && deliveredAt)
    return { state: 'COMPLETED', completedAt: deliveredAt };
  if (status === 'CANCELLED' || status === 'EXPIRED') return { state: 'VOID' };
  return { state: 'PENDING' };
}

/** Activities and other offerings: checked in or completed; check-in time preferred. */
export function offeringProgress(
  status: string,
  checkedInAt: Date | null,
  updatedAt: Date,
): BookingProgress {
  if (status === 'CHECKED_IN' || status === 'COMPLETED') {
    return { state: 'COMPLETED', completedAt: checkedInAt ?? updatedAt };
  }
  if (status === 'CANCELLED' || status === 'EXPIRED' || status === 'NO_SHOW') {
    return { state: 'VOID' };
  }
  return { state: 'PENDING' };
}

/** Listing rating from published reviews, rounded to two decimals; zero when none. */
export function ratingSummary(
  sum: number,
  count: number,
): { ratingAvg: number; ratingCount: number } {
  if (count <= 0) return { ratingAvg: 0, ratingCount: 0 };
  return { ratingAvg: Math.round((sum / count) * 100) / 100, ratingCount: count };
}

/** Public author label: the first word of the account name. */
export function firstName(name: string | null | undefined): string {
  const first = (name ?? '').trim().split(/\s+/)[0];
  return first && first.length > 0 ? first : 'Guest';
}

/** Photo jobs: settled shoots only; a dispute waits for its outcome. */
export function photoJobProgress(status: string, settledAt: Date | null): BookingProgress {
  if (status === 'SETTLED' && settledAt) return { state: 'COMPLETED', completedAt: settledAt };
  if (status === 'CANCELLED') return { state: 'VOID' };
  return { state: 'PENDING' };
}

/** Rides: completed or settled trips; a dispute waits for its outcome. */
export function rideJobProgress(
  status: string,
  completedAt: Date | null,
  settledAt: Date | null,
): BookingProgress {
  if (status === 'COMPLETED' || status === 'SETTLED') {
    const at = completedAt ?? settledAt;
    if (at) return { state: 'COMPLETED', completedAt: at };
  }
  if (status === 'CANCELLED') return { state: 'VOID' };
  return { state: 'PENDING' };
}
