import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTickets, readTickets, saveTickets, type SavedTicket } from './offline-tickets';
const ticket = {
  trip: { ref: 'BK-ONE', title: 'Beach bed', timeLabel: '10:00' },
  ticket: { payload: 'COASTLINE:BK-ONE:signature', code: 'BK-ONE' },
  payments: [],
  status: 'CONFIRMED',
} as unknown as SavedTicket;
describe('offline ticket storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  it('saves QR payload and receipt summary for offline reads', () => {
    saveTickets('visitor-a', [ticket]);
    vi.stubGlobal('navigator', { onLine: false });
    expect(readTickets('visitor-a')).toEqual([ticket]);
    vi.unstubAllGlobals();
  });
  it('refreshes status and removes cancelled tickets and their QR', () => {
    saveTickets('visitor-a', [ticket]);
    saveTickets('visitor-a', [{ ...ticket, status: 'CHECKED_IN' }]);
    expect(readTickets('visitor-a')[0]?.status).toBe('CHECKED_IN');
    saveTickets('visitor-a', [{ ...ticket, status: 'CANCELLED' }]);
    expect(readTickets('visitor-a')).toEqual([]);
  });
  it('clears the previous account on user switch, including switching back', () => {
    saveTickets('visitor-a', [ticket]);
    expect(readTickets('visitor-b')).toEqual([]);
    expect(readTickets('visitor-a')).toEqual([]);
    saveTickets('visitor-b', [ticket]);
    clearTickets();
    expect(readTickets('visitor-b')).toEqual([]);
  });
  it('does not cache unpaid holds and survives corrupt or blocked storage', () => {
    saveTickets('visitor-a', [{ ...ticket, status: 'PENDING_PAYMENT' }]);
    expect(readTickets('visitor-a')).toEqual([]);
    localStorage.setItem('coastline_offline_tickets_v1', '{');
    expect(readTickets('visitor-a')).toEqual([]);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new Error('quota');
    });
    expect(() => saveTickets('visitor-a', [ticket])).not.toThrow();
  });
});
