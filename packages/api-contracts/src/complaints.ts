/**
 * Complaints (WP-22, workflows.md section 8). Two views of a complaint, kept
 * as separate types so staff-only data cannot reach the tourist by accident:
 *
 * - `ComplaintOwnDto`: the tourist's own view. Only events marked
 *   `visibleToTourist` are included; no assignee, no internal notes, no staff
 *   names.
 * - `ComplaintStaffDto`: desk staff of the complaint's destination and admin.
 *
 * ```text
 * OPEN -> ACKNOWLEDGED -> IN_PROGRESS -> RESOLVED -> CLOSED
 * any open state -> ESCALATED (to admin) -> IN_PROGRESS
 * RESOLVED -> OPEN (tourist reopens once, within 7 days)
 * ```
 */

export const COMPLAINT_CATEGORIES = [
  'OVERCHARGING',
  'SAFETY',
  'CLEANLINESS',
  'LISTING_WRONG',
  'PROVIDER_CONDUCT',
  'PAYMENT',
  'OTHER',
] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const COMPLAINT_STATUSES = [
  'OPEN',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'ESCALATED',
  'RESOLVED',
  'CLOSED',
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

/** Statuses in which staff still work on the complaint. */
export const COMPLAINT_ACTIVE_STATUSES = [
  'OPEN',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'ESCALATED',
] as const satisfies readonly ComplaintStatus[];

/** Status filter for staff queues: one status, or `ACTIVE` for every open one. */
export const COMPLAINT_STATUS_FILTERS = [...COMPLAINT_STATUSES, 'ACTIVE'] as const;
export type ComplaintStatusFilter = (typeof COMPLAINT_STATUS_FILTERS)[number];

export const COMPLAINT_ACTIONS = [
  'CREATED',
  'ACKNOWLEDGED',
  'NOTE',
  'ESCALATED',
  'ASSIGNED',
  'RESOLVED',
  'REOPENED',
  'CLOSED',
] as const;
export type ComplaintAction = (typeof COMPLAINT_ACTIONS)[number];

/** Actions a staff member may take now; computed by the API, shown by the UI. */
export const COMPLAINT_STAFF_ACTIONS = [
  'acknowledge',
  'note',
  'escalate',
  'resolve',
  'assign',
] as const;
export type ComplaintStaffAction = (typeof COMPLAINT_STAFF_ACTIONS)[number];

/** Limits shared by the API validation and the forms. */
export const COMPLAINT_LIMITS = {
  descriptionMin: 10,
  descriptionMax: 2000,
  noteMax: 1000,
  maxPhotos: 4,
  /** A resolved complaint can be reopened within this many days of resolution. */
  reopenWindowDays: 7,
  maxReopens: 1,
  /** Default desk acknowledgement target when the setting is absent. */
  defaultAckHours: 2,
} as const;

/** Booking references look like `SEED-001`, `CL-AB12CD34`, `HOTEL-001`. */
export const COMPLAINT_BOOKING_REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{2,40}$/;

export interface ComplaintPlaceDto {
  slug: string;
  name: string;
}

/* -------------------------------------------------------------------------- */
/* Requests                                                                   */
/* -------------------------------------------------------------------------- */

export interface CreateComplaintRequest {
  destination: string;
  spot?: string;
  category: ComplaintCategory;
  description: string;
  /** One of the tourist's own bookings; the API checks ownership. */
  bookingRef?: string;
  /** The tourist's own unlinked `COMPLAINT` uploads. */
  mediaIds?: string[];
}

export interface ReopenComplaintRequest {
  reason: string;
}

export interface ComplaintNoteRequest {
  note: string;
  /** `false` keeps the note internal to desk staff and admin. */
  visibleToTourist: boolean;
}

/** The reason is internal; the tourist sees only that it was escalated. */
export interface EscalateComplaintRequest {
  reason: string;
}

/** The resolution is shown to the tourist. */
export interface ResolveComplaintRequest {
  resolution: string;
}

export interface AssignComplaintRequest {
  assigneeId: string;
}

export interface ComplaintStaffQuery {
  status?: ComplaintStatusFilter;
  destination?: string;
  category?: ComplaintCategory;
  /** Reference or booking reference. */
  q?: string;
  /** Admin only: `me` or `unassigned`. */
  assigned?: 'me' | 'unassigned';
}

/* -------------------------------------------------------------------------- */
/* Tourist view                                                               */
/* -------------------------------------------------------------------------- */

export interface ComplaintPublicEventDto {
  action: ComplaintAction;
  /** Only notes written for the tourist. */
  note: string | null;
  /** `You`, `Coastline desk`, `Coastline operations` or `Coastline`. */
  by: string;
  toStatus: ComplaintStatus | null;
  at: string;
}

export interface ComplaintMediaDto {
  id: string;
  url: string;
}

export interface ComplaintOwnSummaryDto {
  /** Snapshotted desk service target; counts configured daily operating hours. */
  acknowledgeDueAt: string;
  ref: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  destination: ComplaintPlaceDto;
  spot: ComplaintPlaceDto | null;
  bookingRef: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintOwnDto extends ComplaintOwnSummaryDto {
  description: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  /** True while the tourist may still reopen (resolved, within 7 days, not reopened before). */
  canReopen: boolean;
  reopenUntil: string | null;
  reopenCount: number;
  media: ComplaintMediaDto[];
  events: ComplaintPublicEventDto[];
}

/* -------------------------------------------------------------------------- */
/* Staff view                                                                 */
/* -------------------------------------------------------------------------- */

export interface ComplaintPersonDto {
  id: string;
  name: string;
  role: string;
}

export interface ComplaintStaffRowDto {
  ref: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  destination: ComplaintPlaceDto;
  spot: ComplaintPlaceDto | null;
  bookingRef: string | null;
  providerName: string | null;
  touristName: string;
  /** First 140 characters of the description. */
  summary: string;
  assignedTo: ComplaintPersonDto | null;
  acknowledgeDueAt: string;
  /** Still `OPEN` after the acknowledgement target. */
  overdue: boolean;
  reopenCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ComplaintStaffEventDto {
  id: string;
  action: ComplaintAction;
  note: string | null;
  visibleToTourist: boolean;
  actor: ComplaintPersonDto | null;
  fromStatus: ComplaintStatus | null;
  toStatus: ComplaintStatus | null;
  at: string;
}

export interface ComplaintStaffDto extends ComplaintStaffRowDto {
  description: string;
  acknowledgedAt: string | null;
  escalatedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  media: ComplaintMediaDto[];
  events: ComplaintStaffEventDto[];
  /** What this viewer may do now. */
  actions: ComplaintStaffAction[];
  /** Admin only: people this complaint can be assigned to. */
  assignees: ComplaintPersonDto[];
}
