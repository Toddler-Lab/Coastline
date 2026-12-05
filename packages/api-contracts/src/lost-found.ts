/**
 * Lost and found (WP-21). Three views of an item, kept as separate types so a
 * private field cannot leak into a public response by accident:
 *
 * - `FoundItemPublicDto`: the public board. Never private details, contact,
 *   storage location, photos or answers.
 * - `LostFoundOwnItemDto`: the reporter's own view. Adds status, matches and
 *   claims, still without private details or photos.
 * - `LostFoundStaffItemDto`: desk staff of the item's destination and admin.
 *
 * Verification answers are stored as an HMAC and are never returned to anyone.
 */

export const LOST_FOUND_KINDS = ['LOST', 'FOUND'] as const;
export type LostFoundKind = (typeof LOST_FOUND_KINDS)[number];

export const LOST_FOUND_CATEGORIES = [
  'PHONE',
  'WALLET',
  'BAG',
  'DOCUMENT',
  'KEYS',
  'JEWELLERY',
  'ELECTRONICS',
  'CLOTHING',
  'CHILD_ITEM',
  'OTHER',
] as const;
export type LostFoundCategory = (typeof LOST_FOUND_CATEGORIES)[number];

export const LOST_FOUND_STATUSES = [
  'AWAITING_DROPOFF',
  'OPEN',
  'MATCHED',
  'CLAIM_PENDING',
  'RETURNED',
  'EXPIRED',
  'DISPOSED',
  'CLOSED',
] as const;
export type LostFoundStatus = (typeof LOST_FOUND_STATUSES)[number];

/** Found-item statuses listed on the public board and open to claims. */
export const LOST_FOUND_PUBLIC_STATUSES = ['OPEN', 'MATCHED', 'CLAIM_PENDING'] as const;

export const LOST_FOUND_MATCH_STATUSES = ['SUGGESTED', 'CONFIRMED', 'DISMISSED'] as const;
export type LostFoundMatchStatus = (typeof LOST_FOUND_MATCH_STATUSES)[number];

export const CLAIM_STATUSES = [
  'SUBMITTED',
  'VERIFIED',
  'REJECTED',
  'HANDED_OVER',
  'CANCELLED',
] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export const LOST_FOUND_DISPOSALS = ['DONATED', 'DESTROYED', 'RETURNED_TO_FINDER'] as const;
export type LostFoundDisposal = (typeof LOST_FOUND_DISPOSALS)[number];

/** Limits shared by the API validation and the forms. */
export const LOST_FOUND_LIMITS = {
  titleMax: 80,
  publicDescriptionMax: 400,
  privateDetailsMax: 1000,
  storageLocationMax: 160,
  questionMax: 160,
  answerMax: 80,
  noteMax: 500,
  minQuestions: 2,
  maxQuestions: 3,
  /** Correct answers needed to pass a claim. */
  passAnswers: 2,
  /** Failed attempts before claims on an item lock for that tourist. */
  maxFailedAttempts: 3,
  maxPhotos: 4,
  /** Longest reported time window. */
  maxWindowDays: 14,
} as const;

export interface LostFoundPlaceRef {
  slug: string;
  name: string;
}

/** Public board entry (api.md "Found item (public)"). */
export interface FoundItemPublicDto {
  ref: string;
  category: LostFoundCategory;
  title: string;
  publicDescription: string;
  destination: LostFoundPlaceRef;
  spot: LostFoundPlaceRef | null;
  /** Dhaka calendar date the item was found (YYYY-MM-DD). */
  foundOn: string;
  /** Where to collect it, e.g. "Coastline desk, Cox's Bazar". */
  desk: string;
}

export interface FoundItemBoardDto {
  items: FoundItemPublicDto[];
  nextCursor: string | null;
}

/** A public found item with what a claimant needs. */
export interface FoundItemDetailDto extends FoundItemPublicDto {
  status: LostFoundStatus;
  /** Question texts only; never answers. */
  questions: string[];
  viewer: {
    /** False for anonymous viewers, the finder, or once claims are locked. */
    canClaim: boolean;
    isReporter: boolean;
    failedAttempts: number;
    attemptsRemaining: number;
    locked: boolean;
    /** The viewer's open or settled claim on this item, if any. */
    claim: LostFoundClaimDto | null;
  } | null;
}

export interface LostFoundMatchDto {
  id: string;
  score: number;
  status: LostFoundMatchStatus;
  /** The other side of the match, public fields only. */
  item: FoundItemPublicDto;
}

export interface LostFoundClaimDto {
  ref: string;
  foundItemRef: string;
  foundItemTitle: string;
  status: ClaimStatus;
  pickupAt: string;
  rejectReason: string | null;
  handedOverAt: string | null;
  createdAt: string;
}

/** The reporter's own item. */
export interface LostFoundOwnItemDto {
  ref: string;
  kind: LostFoundKind;
  category: LostFoundCategory;
  title: string;
  publicDescription: string;
  destination: LostFoundPlaceRef;
  spot: LostFoundPlaceRef | null;
  occurredFrom: string;
  occurredTo: string;
  status: LostFoundStatus;
  expiresAt: string;
  createdAt: string;
  /** Suggested and confirmed matches (lost reports only). */
  matches: LostFoundMatchDto[];
  desk: string;
}

/**
 * `GET /lost-found/{ref}`: the reporter sees their own view; anyone else sees
 * a public found item. Lost reports of other people answer 404.
 */
export type LostFoundDetailDto =
  { view: 'owner'; item: LostFoundOwnItemDto } | { view: 'public'; item: FoundItemDetailDto };

/** `GET /lost-found/me` */
export interface MyLostFoundDto {
  items: LostFoundOwnItemDto[];
  claims: LostFoundClaimDto[];
}

export interface LostFoundStaffQuestionDto {
  id: string;
  question: string;
}

export interface LostFoundStaffMediaDto {
  id: string;
  url: string;
}

export interface LostFoundStaffClaimDto extends LostFoundClaimDto {
  claimantName: string;
  contactPhone: string | null;
  answersPassed: boolean;
  idChecked: boolean;
  handoverNote: string | null;
  lostItemRef: string | null;
}

export interface LostFoundStaffMatchDto {
  id: string;
  score: number;
  status: LostFoundMatchStatus;
  item: {
    ref: string;
    kind: LostFoundKind;
    title: string;
    category: LostFoundCategory;
    status: LostFoundStatus;
    spot: LostFoundPlaceRef | null;
    occurredFrom: string;
    occurredTo: string;
  };
}

/** Desk staff of the item's destination and admin only. */
export interface LostFoundStaffItemDto {
  ref: string;
  kind: LostFoundKind;
  category: LostFoundCategory;
  title: string;
  publicDescription: string;
  privateDetails: string | null;
  destination: LostFoundPlaceRef;
  spot: LostFoundPlaceRef | null;
  occurredFrom: string;
  occurredTo: string;
  status: LostFoundStatus;
  expiresAt: string;
  createdAt: string;
  reportedBy: { name: string; role: string };
  providerName: string | null;
  contactPhone: string | null;
  storageLocation: string | null;
  receivedAt: string | null;
  returnedAt: string | null;
  disposal: LostFoundDisposal | null;
  disposalNote: string | null;
  disposedAt: string | null;
  questions: LostFoundStaffQuestionDto[];
  media: LostFoundStaffMediaDto[];
  matches: LostFoundStaffMatchDto[];
  claims: LostFoundStaffClaimDto[];
}

/** Compact row for desk, provider and admin lists. */
export interface LostFoundStaffRowDto {
  ref: string;
  kind: LostFoundKind;
  category: LostFoundCategory;
  title: string;
  destination: LostFoundPlaceRef;
  spot: LostFoundPlaceRef | null;
  status: LostFoundStatus;
  occurredFrom: string;
  expiresAt: string;
  createdAt: string;
  storageLocation: string | null;
  openClaims: number;
  suggestedMatches: number;
}

export interface LostFoundQuestionInput {
  question: string;
  answer: string;
}

/** `POST /lost-found` (tourist): a lost report, or a found item to drop at the desk. */
export interface CreateLostFoundReportRequest {
  kind: LostFoundKind;
  destination: string;
  spot?: string;
  category: LostFoundCategory;
  title: string;
  publicDescription: string;
  privateDetails?: string;
  occurredFrom: string;
  occurredTo: string;
  contactPhone?: string;
  /** Media ids uploaded with purpose `LOST_FOUND`; always private. */
  mediaIds?: string[];
  /** Optional on a tourist's found report; the desk adds them on receipt. */
  questions?: LostFoundQuestionInput[];
}

/** `POST /desk/lost-found` and `POST /provider/lost-found`: log a found item. */
export interface LogFoundItemRequest {
  destination: string;
  spot?: string;
  category: LostFoundCategory;
  title: string;
  publicDescription: string;
  privateDetails?: string;
  occurredFrom: string;
  occurredTo: string;
  storageLocation: string;
  questions: LostFoundQuestionInput[];
  mediaIds?: string[];
}

export interface ReceiveFoundItemRequest {
  storageLocation: string;
  /** Required when the finder gave none. */
  questions?: LostFoundQuestionInput[];
}

export interface SubmitClaimRequest {
  answers: string[];
  pickupAt: string;
  contactPhone?: string;
  /** The claimant's own lost report to link. */
  lostItemRef?: string;
}

/** Response of `POST /lost-found/{ref}/claims`. A failed attempt answers 422. */
export interface SubmitClaimResultDto {
  claim: LostFoundClaimDto;
}

export interface RejectClaimRequest {
  reason: string;
}

export interface HandoverRequest {
  /** Must be true: staff checked the claimant's photo ID in person. */
  idChecked: boolean;
  note?: string;
}

export interface DisposeItemRequest {
  method: LostFoundDisposal;
  note?: string;
}
