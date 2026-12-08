import { randomBytes } from 'crypto';
import {
  COMPLAINT_ACTIVE_STATUSES,
  COMPLAINT_LIMITS,
  type ComplaintStaffAction,
  type ComplaintStatus,
} from '@coastline/api-contracts';

/**
 * Pure complaint rules (WP-22, workflows.md section 8): the state machine,
 * the reopen window and the actions offered to staff. No I/O, so every rule
 * is unit tested.
 *
 * ```text
 * OPEN -> ACKNOWLEDGED -> IN_PROGRESS -> RESOLVED -> CLOSED
 * any open state -> ESCALATED (to admin) -> IN_PROGRESS
 * RESOLVED -> OPEN (tourist reopens once, within 7 days)
 * ```
 */

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export type StaffRole = 'DESK' | 'ADMIN';

export function generateComplaintRef(): string {
  return `CMP-${randomBytes(4).toString('hex').toUpperCase()}`;
}

export function isActive(status: ComplaintStatus): boolean {
  return (COMPLAINT_ACTIVE_STATUSES as readonly ComplaintStatus[]).includes(status);
}

/** Desk acknowledgement target in hours from the `complaint_ack_hours` setting value. */
export function ackHours(raw: unknown): number {
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 && value <= 72
    ? value
    : COMPLAINT_LIMITS.defaultAckHours;
}

export interface DeskHours {
  openHour: number;
  closeHour: number;
}
export const DEFAULT_DESK_HOURS: DeskHours = { openHour: 9, closeHour: 17 };

/** Daily Asia/Dhaka operating hours, including overnight and 24-hour desks. */
export function parseDeskHours(open: unknown, close: unknown): DeskHours {
  const openHour = Number(open),
    closeHour = Number(close);
  return open != null &&
    close != null &&
    typeof open !== 'boolean' &&
    typeof close !== 'boolean' &&
    Number.isInteger(openHour) &&
    Number.isInteger(closeHour) &&
    openHour >= 0 &&
    openHour < 24 &&
    closeHour >= 0 &&
    closeHour <= 24 &&
    openHour !== closeHour
    ? { openHour, closeHour }
    : DEFAULT_DESK_HOURS;
}

/** Count service hours only while the desk is open. Dhaka has a fixed UTC+6 offset. */
export function acknowledgeDue(
  from: Date,
  hours: number,
  desk: DeskHours = DEFAULT_DESK_HOURS,
): Date {
  const offset = 6 * HOUR_MS;
  const localDay = Math.floor((from.getTime() + offset) / DAY_MS) * DAY_MS - offset;
  let remaining = ackHours(hours) * HOUR_MS;
  // Include yesterday's shift so an overnight desk remains open after midnight.
  for (let day = -1; day < 400; day++) {
    const opens = localDay + day * DAY_MS + desk.openHour * HOUR_MS;
    const closes =
      localDay +
      day * DAY_MS +
      (desk.closeHour <= desk.openHour ? desk.closeHour + 24 : desk.closeHour) * HOUR_MS;
    const starts = Math.max(from.getTime(), opens);
    if (closes <= starts) continue;
    const available = closes - starts;
    if (remaining <= available) return new Date(starts + remaining);
    remaining -= available;
  }
  throw new Error('Desk hours must include an open daily interval.');
}

export function isOverdue(status: ComplaintStatus, acknowledgeDueAt: Date, now: Date): boolean {
  return status === 'OPEN' && now.getTime() > acknowledgeDueAt.getTime();
}

export function canAcknowledge(status: ComplaintStatus): boolean {
  return status === 'OPEN';
}

/** Notes are allowed until the complaint closes. */
export function canNote(status: ComplaintStatus): boolean {
  return status !== 'CLOSED';
}

/** The first staff note after acknowledgement means work has started. */
export function statusAfterNote(status: ComplaintStatus): ComplaintStatus {
  return status === 'ACKNOWLEDGED' ? 'IN_PROGRESS' : status;
}

export function canEscalate(status: ComplaintStatus): boolean {
  return status === 'OPEN' || status === 'ACKNOWLEDGED' || status === 'IN_PROGRESS';
}

/**
 * Desk staff resolve what they have acknowledged; an escalated complaint
 * belongs to admin, who may resolve any active complaint.
 */
export function canResolve(status: ComplaintStatus, role: StaffRole): boolean {
  if (role === 'ADMIN') return isActive(status);
  return status === 'ACKNOWLEDGED' || status === 'IN_PROGRESS';
}

export function canAssign(status: ComplaintStatus): boolean {
  return isActive(status);
}

/** Admin picking up an escalation moves it back to work; a fresh one counts as acknowledged. */
export function statusAfterAssign(status: ComplaintStatus): ComplaintStatus {
  if (status === 'ESCALATED') return 'IN_PROGRESS';
  if (status === 'OPEN') return 'ACKNOWLEDGED';
  return status;
}

export function reopenDeadline(resolvedAt: Date): Date {
  return new Date(resolvedAt.getTime() + COMPLAINT_LIMITS.reopenWindowDays * DAY_MS);
}

export type ReopenDenial = 'NOT_RESOLVED' | 'ALREADY_REOPENED' | 'WINDOW_PASSED';

/** `null` when the tourist may reopen now. */
export function reopenDenial(
  complaint: { status: ComplaintStatus; resolvedAt: Date | null; reopenCount: number },
  now: Date,
): ReopenDenial | null {
  if (complaint.status !== 'RESOLVED' || !complaint.resolvedAt) return 'NOT_RESOLVED';
  if (complaint.reopenCount >= COMPLAINT_LIMITS.maxReopens) return 'ALREADY_REOPENED';
  if (now.getTime() > reopenDeadline(complaint.resolvedAt).getTime()) return 'WINDOW_PASSED';
  return null;
}

export const REOPEN_DENIAL_MESSAGE: Record<ReopenDenial, string> = {
  NOT_RESOLVED: 'Only a resolved complaint can be reopened.',
  ALREADY_REOPENED: 'This complaint has already been reopened once.',
  WINDOW_PASSED: `A complaint can be reopened within ${COMPLAINT_LIMITS.reopenWindowDays} days of being resolved.`,
};

/** A resolved complaint closes when its reopen window has passed. */
export function isDueForClose(
  complaint: { status: ComplaintStatus; resolvedAt: Date | null },
  now: Date,
): boolean {
  if (complaint.status !== 'RESOLVED' || !complaint.resolvedAt) return false;
  return now.getTime() > reopenDeadline(complaint.resolvedAt).getTime();
}

/** Resolved before this instant means the reopen window has passed. */
export function closeCutoff(now: Date): Date {
  return new Date(now.getTime() - COMPLAINT_LIMITS.reopenWindowDays * DAY_MS);
}

/** Actions a staff member may take on a complaint now. */
export function staffActions(status: ComplaintStatus, role: StaffRole): ComplaintStaffAction[] {
  const actions: ComplaintStaffAction[] = [];
  if (canAcknowledge(status)) actions.push('acknowledge');
  if (canNote(status)) actions.push('note');
  if (canEscalate(status)) actions.push('escalate');
  if (canResolve(status, role)) actions.push('resolve');
  if (role === 'ADMIN' && canAssign(status)) actions.push('assign');
  return actions;
}
