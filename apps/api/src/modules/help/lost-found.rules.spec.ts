import { describe, expect, it } from 'vitest';
import {
  MATCH_THRESHOLD,
  answerMatches,
  canDispose,
  canOwnerClose,
  canRenew,
  claimPasses,
  countCorrect,
  hashAnswer,
  normaliseAnswer,
  scoreMatch,
  statusWithoutClaims,
  type MatchCandidate,
} from './lost-found.rules';

const SECRET = 'unit-test-secret-0123456789';
const ITEM = '70000000-0000-4000-8000-000000000001';

describe('answer hashing', () => {
  it('normalises case, punctuation, whitespace and Bangla digits', () => {
    expect(normaliseAnswer('  Blue,  Samsung! ')).toBe('blue samsung');
    expect(normaliseAnswer('০১৭১২')).toBe('01712');
    expect(normaliseAnswer('ＢＬＵＥ')).toBe('blue');
  });

  it('accepts equivalent answers and rejects others', () => {
    const hash = hashAnswer(ITEM, 'Blue', SECRET);
    expect(answerMatches(ITEM, ' blue. ', hash, SECRET)).toBe(true);
    expect(answerMatches(ITEM, 'red', hash, SECRET)).toBe(false);
    expect(answerMatches(ITEM, '', hash, SECRET)).toBe(false);
  });

  it('never stores the answer and depends on the secret and the item', () => {
    const hash = hashAnswer(ITEM, 'blue', SECRET);
    expect(hash).not.toContain('blue');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashAnswer(ITEM, 'blue', 'another-secret-0123456789')).not.toBe(hash);
    expect(hashAnswer('70000000-0000-4000-8000-000000000002', 'blue', SECRET)).not.toBe(hash);
  });

  it('needs two correct answers to pass', () => {
    const questions = ['blue', 'samsung', 'cracked'].map((answer) => ({
      answerHash: hashAnswer(ITEM, answer, SECRET),
    }));
    expect(countCorrect(ITEM, questions, ['Blue', 'Samsung', 'no'], SECRET)).toBe(2);
    expect(claimPasses(2, 3)).toBe(true);
    expect(claimPasses(1, 3)).toBe(false);
    expect(claimPasses(0, 0)).toBe(false);
    // Missing answers count as wrong, never as a crash.
    expect(countCorrect(ITEM, questions, ['blue'], SECRET)).toBe(1);
  });
});

describe('match scoring', () => {
  const base: MatchCandidate = {
    kind: 'LOST',
    category: 'PHONE',
    spotId: 'spot-a',
    spot: { latitude: 21.415, longitude: 91.9835 },
    occurredFrom: new Date('2026-12-01T08:00:00Z'),
    occurredTo: new Date('2026-12-01T10:00:00Z'),
    title: 'Black Samsung phone',
    publicDescription: 'Samsung phone in a black case',
  };
  const found: MatchCandidate = {
    ...base,
    kind: 'FOUND',
    occurredFrom: new Date('2026-12-01T11:00:00Z'),
    occurredTo: new Date('2026-12-01T11:30:00Z'),
    title: 'Samsung phone',
    publicDescription: 'Phone with black case',
  };

  it('suggests a same-spot, same-category pair in the time window', () => {
    expect(scoreMatch(base, found)).toBeGreaterThanOrEqual(MATCH_THRESHOLD);
    expect(scoreMatch(base, found)).toBeLessThanOrEqual(100);
  });

  it('requires opposite kinds, the same category and overlapping windows (24 h slack)', () => {
    expect(scoreMatch(base, { ...found, kind: 'LOST' })).toBe(0);
    expect(scoreMatch(base, { ...found, category: 'WALLET' })).toBe(0);
    const late = new Date('2026-12-02T09:00:00Z');
    expect(scoreMatch(base, { ...found, occurredFrom: late, occurredTo: late })).toBeGreaterThan(0);
    const tooLate = new Date('2026-12-03T12:00:00Z');
    expect(scoreMatch(base, { ...found, occurredFrom: tooLate, occurredTo: tooLate })).toBe(0);
  });

  it('ranks the same spot above a nearby spot above a distant one', () => {
    // No shared keywords, so the spot is the only difference and nothing hits the 100 cap.
    const plain = { ...found, title: 'Handset', publicDescription: 'Handed in by a lifeguard' };
    const nearby = { ...plain, spotId: 'spot-b', spot: { latitude: 21.4212, longitude: 91.9775 } };
    const distant = { ...plain, spotId: 'spot-c', spot: { latitude: 22.6, longitude: 92.2 } };
    const same = scoreMatch(base, plain);
    expect(same).toBeGreaterThan(scoreMatch(base, nearby));
    expect(scoreMatch(base, nearby)).toBeGreaterThan(scoreMatch(base, distant));
  });
});

describe('state guards', () => {
  it('lets an owner close a lost report or a found item never dropped off', () => {
    expect(canOwnerClose('LOST', 'OPEN')).toBe(true);
    expect(canOwnerClose('LOST', 'RETURNED')).toBe(false);
    expect(canOwnerClose('FOUND', 'AWAITING_DROPOFF')).toBe(true);
    expect(canOwnerClose('FOUND', 'OPEN')).toBe(false);
  });

  it('renews lost reports only and disposes expired items only', () => {
    expect(canRenew('LOST', 'EXPIRED')).toBe(true);
    expect(canRenew('FOUND', 'EXPIRED')).toBe(false);
    expect(canDispose('EXPIRED')).toBe(true);
    expect(canDispose('OPEN')).toBe(false);
  });

  it('returns an item to MATCHED or OPEN when its claims close', () => {
    expect(statusWithoutClaims(true)).toBe('MATCHED');
    expect(statusWithoutClaims(false)).toBe('OPEN');
  });
});
