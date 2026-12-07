import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import {
  LOST_FOUND_LIMITS,
  type ClaimStatus,
  type LostFoundCategory,
  type LostFoundKind,
  type LostFoundStatus,
} from '@coastline/api-contracts';

/**
 * Pure lost-and-found rules (WP-21, workflows.md section 7): answer hashing,
 * match scoring and state guards. No I/O, so every rule is unit tested.
 */

const DEV_ANSWER_SECRET = 'coastline-dev-lost-found-answer-secret';
export const DEFAULT_HOLDING_DAYS = 30;
const DAY_MS = 86_400_000;

/** HMAC key for verification answers. Production start-up requires the env var. */
export function answerSecret(): string {
  return process.env.LOST_FOUND_ANSWER_SECRET || DEV_ANSWER_SECRET;
}

export function holdingDays(): number {
  const raw = Number(process.env.LOST_FOUND_HOLDING_DAYS);
  return Number.isInteger(raw) && raw >= 1 && raw <= 365 ? raw : DEFAULT_HOLDING_DAYS;
}

export function expiryFrom(start: Date, days: number = holdingDays()): Date {
  return new Date(start.getTime() + days * DAY_MS);
}

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

/**
 * Normalises an answer so that "  Blue ", "blue" and "BLUE." compare equal:
 * NFKC, Bangla digits to Latin, lower case, punctuation removed, whitespace
 * collapsed.
 */
export function normaliseAnswer(answer: string): string {
  return answer
    .normalize('NFKC')
    .replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)))
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Answers are short and guessable, so a bare hash could be reversed offline;
 * an HMAC with a server secret cannot be without that secret. The item id is
 * mixed in so equal answers on different items give different hashes.
 */
export function hashAnswer(
  itemId: string,
  answer: string,
  secret: string = answerSecret(),
): string {
  return createHmac('sha256', secret)
    .update(`${itemId}:${normaliseAnswer(answer)}`)
    .digest('hex');
}

export function answerMatches(
  itemId: string,
  answer: string,
  storedHash: string,
  secret: string = answerSecret(),
): boolean {
  const candidate = Buffer.from(hashAnswer(itemId, answer, secret), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}

/** Counts correct answers; `answers[i]` answers question `i`. */
export function countCorrect(
  itemId: string,
  questions: Array<{ answerHash: string }>,
  answers: string[],
  secret: string = answerSecret(),
): number {
  return questions.reduce(
    (count, question, index) =>
      count + (answerMatches(itemId, answers[index] ?? '', question.answerHash, secret) ? 1 : 0),
    0,
  );
}

export function claimPasses(correct: number, questionCount: number): boolean {
  return correct >= Math.min(LOST_FOUND_LIMITS.passAnswers, questionCount) && questionCount > 0;
}

export function generateLostFoundRef(prefix: 'LF' | 'CLM'): string {
  return `${prefix}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

/* -------------------------------------------------------------------------- */
/* Matching                                                                   */
/* -------------------------------------------------------------------------- */

export interface MatchCandidate {
  kind: LostFoundKind;
  category: LostFoundCategory;
  spotId: string | null;
  spot: { latitude: number; longitude: number } | null;
  occurredFrom: Date;
  occurredTo: Date;
  title: string;
  publicDescription: string;
}

/** Score at or above which a match is suggested. */
export const MATCH_THRESHOLD = 70;
const SLACK_MS = 24 * 60 * 60 * 1000;
const NEARBY_METRES = 3_000;

const STOPWORDS = new Set([
  'the',
  'and',
  'with',
  'for',
  'near',
  'from',
  'one',
  'has',
  'have',
  'was',
  'were',
  'small',
  'big',
  'large',
  'some',
  'item',
  'found',
  'lost',
  'left',
  'beach',
  'this',
  'that',
  'its',
]);

export function keywords(text: string): Set<string> {
  return new Set(
    normaliseAnswer(text)
      .split(' ')
      .filter((word) => word.length >= 3 && !STOPWORDS.has(word)),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / (a.size + b.size - shared);
}

export function distanceMetres(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/**
 * Scores a lost/found pair 0-100 (workflows.md section 7 step 3). Category and
 * an overlapping time window (with 24 h slack) are required; then spot
 * (same 20, nearby 12, unknown 10) and keyword overlap (up to 30).
 */
export function scoreMatch(a: MatchCandidate, b: MatchCandidate): number {
  if (a.kind === b.kind || a.category !== b.category) return 0;
  const overlaps =
    a.occurredFrom.getTime() - SLACK_MS <= b.occurredTo.getTime() &&
    b.occurredFrom.getTime() - SLACK_MS <= a.occurredTo.getTime();
  if (!overlaps) return 0;

  let score = 65;
  if (a.spotId && b.spotId) {
    if (a.spotId === b.spotId) score += 20;
    else if (a.spot && b.spot && distanceMetres(a.spot, b.spot) <= NEARBY_METRES) score += 12;
  } else {
    score += 10;
  }
  score += Math.round(
    30 *
      jaccard(
        keywords(`${a.title} ${a.publicDescription}`),
        keywords(`${b.title} ${b.publicDescription}`),
      ),
  );
  return Math.min(100, score);
}

/* -------------------------------------------------------------------------- */
/* State guards                                                               */
/* -------------------------------------------------------------------------- */

export const OPEN_CLAIM_STATUSES: ClaimStatus[] = ['SUBMITTED', 'VERIFIED'];
export const CLAIMABLE_STATUSES: LostFoundStatus[] = ['OPEN', 'MATCHED', 'CLAIM_PENDING'];
/** Statuses an item can be matched in. */
export const MATCHABLE_STATUSES: LostFoundStatus[] = ['OPEN', 'MATCHED'];

/** Status a found item returns to when its last open claim closes. */
export function statusWithoutClaims(hasConfirmedMatch: boolean): LostFoundStatus {
  return hasConfirmedMatch ? 'MATCHED' : 'OPEN';
}

export function canDispose(status: LostFoundStatus): boolean {
  return status === 'EXPIRED';
}

/** The owner may close a lost report or a found item they never dropped off. */
export function canOwnerClose(kind: LostFoundKind, status: LostFoundStatus): boolean {
  if (kind === 'LOST') return ['OPEN', 'MATCHED', 'EXPIRED'].includes(status);
  return status === 'AWAITING_DROPOFF';
}

export function canRenew(kind: LostFoundKind, status: LostFoundStatus): boolean {
  return kind === 'LOST' && ['OPEN', 'MATCHED', 'EXPIRED'].includes(status);
}
