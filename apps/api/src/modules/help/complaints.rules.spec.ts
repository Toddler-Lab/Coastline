import { describe, expect, it } from 'vitest';
import { COMPLAINT_STATUSES, type ComplaintStatus } from '@coastline/api-contracts';
import {
  ackHours,
  acknowledgeDue,
  parseDeskHours,
  canAcknowledge,
  canAssign,
  canEscalate,
  canNote,
  canResolve,
  closeCutoff,
  generateComplaintRef,
  isDueForClose,
  isOverdue,
  reopenDeadline,
  reopenDenial,
  staffActions,
  statusAfterAssign,
  statusAfterNote,
} from './complaints.rules';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const now = new Date('2026-12-06T08:00:00.000Z');
const ago = (ms: number) => new Date(now.getTime() - ms);

describe('complaint rules (WP-22)', () => {
  it('generates CMP references', () => {
    expect(generateComplaintRef()).toMatch(/^CMP-[0-9A-F]{8}$/);
  });

  it('reads the acknowledgement target from the setting, with a safe default', () => {
    expect(ackHours(4)).toBe(4);
    expect(ackHours('6')).toBe(6);
    expect(ackHours(undefined)).toBe(2);
    expect(ackHours(0)).toBe(2);
    expect(ackHours(500)).toBe(2);
    expect(ackHours(1.5)).toBe(2);
    expect(acknowledgeDue(now, 2).toISOString()).toBe('2026-12-06T10:00:00.000Z');
  });

  it('counts only open desk hours, carrying unfinished work into the next day', () => {
    expect(acknowledgeDue(new Date('2026-12-06T10:00:00Z'), 2).toISOString()).toBe(
      '2026-12-07T04:00:00.000Z',
    ); // 16:00 -> next day 10:00 Dhaka
    expect(acknowledgeDue(new Date('2026-12-06T12:00:00Z'), 2).toISOString()).toBe(
      '2026-12-07T05:00:00.000Z',
    ); // after closing
    expect(acknowledgeDue(new Date('2026-12-06T00:00:00Z'), 2).toISOString()).toBe(
      '2026-12-06T05:00:00.000Z',
    ); // before opening
    expect(acknowledgeDue(new Date('2026-12-06T03:00:00Z'), 8).toISOString()).toBe(
      '2026-12-06T11:00:00.000Z',
    ); // exactly closing
    expect(acknowledgeDue(new Date('2026-12-06T11:00:00Z'), 2).toISOString()).toBe(
      '2026-12-07T05:00:00.000Z',
    );
    expect(acknowledgeDue(new Date('2026-12-06T03:00:00Z'), 24).toISOString()).toBe(
      '2026-12-08T11:00:00.000Z',
    );
  });

  it('supports overnight shifts, 24-hour desks and narrow daily windows', () => {
    const shift = { openHour: 22, closeHour: 6 };
    expect(acknowledgeDue(new Date('2026-12-06T17:00:00Z'), 2, shift).toISOString()).toBe(
      '2026-12-06T19:00:00.000Z',
    );
    expect(acknowledgeDue(new Date('2026-12-06T23:00:00Z'), 2, shift).toISOString()).toBe(
      '2026-12-07T17:00:00.000Z',
    );
    expect(acknowledgeDue(now, 72, { openHour: 0, closeHour: 24 }).getTime() - now.getTime()).toBe(
      72 * HOUR,
    );
    expect(
      acknowledgeDue(new Date('2026-12-06T03:00:00Z'), 72, {
        openHour: 9,
        closeHour: 10,
      }).toISOString(),
    ).toBe('2027-02-15T04:00:00.000Z');
    expect(parseDeskHours(0, 24)).toEqual({ openHour: 0, closeHour: 24 });
    for (const bad of [
      [9, 9],
      [null, null],
      [true, 17],
      [25, 2],
      [9, 17.5],
    ])
      expect(parseDeskHours(...(bad as [unknown, unknown]))).toEqual({
        openHour: 9,
        closeHour: 17,
      });
  });

  it('is overdue only while still OPEN past the target', () => {
    expect(isOverdue('OPEN', ago(1), now)).toBe(true);
    expect(isOverdue('OPEN', new Date(now.getTime() + HOUR), now)).toBe(false);
    expect(isOverdue('ACKNOWLEDGED', ago(DAY), now)).toBe(false);
  });

  it('follows OPEN -> ACKNOWLEDGED -> IN_PROGRESS -> RESOLVED', () => {
    expect(canAcknowledge('OPEN')).toBe(true);
    for (const status of COMPLAINT_STATUSES.filter((s) => s !== 'OPEN')) {
      expect(canAcknowledge(status)).toBe(false);
    }
    expect(statusAfterNote('ACKNOWLEDGED')).toBe('IN_PROGRESS');
    expect(statusAfterNote('OPEN')).toBe('OPEN');
    expect(statusAfterNote('ESCALATED')).toBe('ESCALATED');
    expect(statusAfterNote('RESOLVED')).toBe('RESOLVED');
    expect(canNote('CLOSED')).toBe(false);
    expect(canNote('RESOLVED')).toBe(true);
  });

  it('escalates from any open state except an escalated one', () => {
    const allowed: ComplaintStatus[] = ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS'];
    for (const status of COMPLAINT_STATUSES) {
      expect(canEscalate(status)).toBe(allowed.includes(status));
    }
  });

  it('lets desk resolve acknowledged work and leaves escalations to admin', () => {
    expect(canResolve('ACKNOWLEDGED', 'DESK')).toBe(true);
    expect(canResolve('IN_PROGRESS', 'DESK')).toBe(true);
    expect(canResolve('OPEN', 'DESK')).toBe(false);
    expect(canResolve('ESCALATED', 'DESK')).toBe(false);
    expect(canResolve('ESCALATED', 'ADMIN')).toBe(true);
    expect(canResolve('OPEN', 'ADMIN')).toBe(true);
    expect(canResolve('RESOLVED', 'ADMIN')).toBe(false);
    expect(canResolve('CLOSED', 'ADMIN')).toBe(false);
  });

  it('moves an escalation back to IN_PROGRESS when admin assigns it', () => {
    expect(statusAfterAssign('ESCALATED')).toBe('IN_PROGRESS');
    expect(statusAfterAssign('OPEN')).toBe('ACKNOWLEDGED');
    expect(statusAfterAssign('IN_PROGRESS')).toBe('IN_PROGRESS');
    expect(canAssign('RESOLVED')).toBe(false);
    expect(canAssign('CLOSED')).toBe(false);
  });

  it('allows one reopen within 7 days of resolution', () => {
    const resolved = { status: 'RESOLVED' as const, resolvedAt: ago(6 * DAY), reopenCount: 0 };
    expect(reopenDenial(resolved, now)).toBeNull();
    expect(reopenDenial({ ...resolved, resolvedAt: ago(7 * DAY - 1) }, now)).toBeNull();
    expect(reopenDenial({ ...resolved, resolvedAt: ago(7 * DAY + 1) }, now)).toBe('WINDOW_PASSED');
    expect(reopenDenial({ ...resolved, reopenCount: 1 }, now)).toBe('ALREADY_REOPENED');
    expect(reopenDenial({ ...resolved, status: 'IN_PROGRESS' }, now)).toBe('NOT_RESOLVED');
    expect(reopenDenial({ ...resolved, status: 'CLOSED' }, now)).toBe('NOT_RESOLVED');
    expect(reopenDeadline(now).getTime() - now.getTime()).toBe(7 * DAY);
  });

  it('closes resolved complaints after the reopen window only', () => {
    expect(isDueForClose({ status: 'RESOLVED', resolvedAt: ago(8 * DAY) }, now)).toBe(true);
    expect(isDueForClose({ status: 'RESOLVED', resolvedAt: ago(2 * DAY) }, now)).toBe(false);
    expect(isDueForClose({ status: 'IN_PROGRESS', resolvedAt: ago(8 * DAY) }, now)).toBe(false);
    expect(closeCutoff(now).getTime()).toBe(now.getTime() - 7 * DAY);
  });

  it('offers desk and admin the actions their role allows', () => {
    expect(staffActions('OPEN', 'DESK')).toEqual(['acknowledge', 'note', 'escalate']);
    expect(staffActions('IN_PROGRESS', 'DESK')).toEqual(['note', 'escalate', 'resolve']);
    expect(staffActions('ESCALATED', 'DESK')).toEqual(['note']);
    expect(staffActions('ESCALATED', 'ADMIN')).toEqual(['note', 'resolve', 'assign']);
    expect(staffActions('CLOSED', 'ADMIN')).toEqual([]);
  });
});
