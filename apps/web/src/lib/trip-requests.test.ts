import { describe, expect, it, vi } from 'vitest';

const serverApi = vi.fn();
vi.mock('./server-api', () => ({ serverApi: (...args: unknown[]) => serverApi(...args) }));

import {
  loadTripRequests,
  openRequestCount,
  sortTripRequests,
  type TripRequest,
} from './trip-requests';

function req(over: Partial<TripRequest>): TripRequest {
  return {
    kind: 'PHOTO',
    ref: 'R',
    destinationSlug: 'coxs-bazar',
    destinationName: "Cox's Bazar",
    date: '2026-12-20',
    timeWindow: '08:00',
    status: 'OPEN',
    bidCount: 0,
    bidsCloseAt: '2026-12-15T10:00:00.000Z',
    createdAt: '2026-12-01T00:00:00.000Z',
    href: '/x',
    ...over,
  };
}

const photoDto = {
  publicRef: 'QR-1',
  destinationSlug: 'coxs-bazar',
  destinationName: "Cox's Bazar",
  shootDate: '2026-12-20',
  timeWindow: '16:30–17:30',
  status: 'OPEN',
  bidsCloseAt: '2026-12-15T10:00:00.000Z',
  createdAt: '2026-12-01T00:00:00.000Z',
  bids: [{}, {}],
};
const rideDto = {
  publicRef: 'RQ-1',
  destinationSlug: 'sylhet',
  destinationName: 'Sylhet',
  rideDate: '2026-12-22',
  timeWindow: '09:00 – 17:00',
  status: 'OPEN',
  bidsCloseAt: '2026-12-16T10:00:00.000Z',
  createdAt: '2026-12-02T00:00:00.000Z',
  bids: [{}, {}, {}],
};

describe('sortTripRequests', () => {
  it('puts OPEN first by closing time, then the rest by createdAt descending', () => {
    const sorted = sortTripRequests([
      req({ ref: 'old', status: 'EXPIRED', createdAt: '2026-11-01T00:00:00.000Z' }),
      req({ ref: 'late', bidsCloseAt: '2026-12-18T00:00:00.000Z' }),
      req({ ref: 'closed', status: 'CLOSED', createdAt: '2026-12-05T00:00:00.000Z' }),
      req({ ref: 'soon', bidsCloseAt: '2026-12-14T00:00:00.000Z' }),
      req({ ref: 'acc', status: 'ACCEPTED', createdAt: '2026-12-03T00:00:00.000Z' }),
    ]);
    expect(sorted.map((r) => r.ref)).toEqual(['soon', 'late', 'closed', 'acc', 'old']);
  });
});

describe('openRequestCount', () => {
  it('counts only OPEN', () => {
    expect(
      openRequestCount([req({}), req({ status: 'CLOSED' }), req({ status: 'ACCEPTED' }), req({})]),
    ).toBe(2);
  });
});

describe('loadTripRequests', () => {
  it('maps both sources with bid counts and hrefs', async () => {
    serverApi.mockImplementation(async (path: string) =>
      path === '/quote-requests/me' ? [photoDto] : [rideDto],
    );
    const { requests, failed } = await loadTripRequests('u1');
    expect(failed).toEqual([]);
    const photo = requests.find((r) => r.kind === 'PHOTO')!;
    const ride = requests.find((r) => r.kind === 'RIDE')!;
    expect(photo.bidCount).toBe(2);
    expect(photo.href).toBe('/d/coxs-bazar/photographers?tab=bids&request=QR-1');
    expect(photo.date).toBe('2026-12-20');
    expect(ride.bidCount).toBe(3);
    expect(ride.href).toBe('/d/sylhet/rides?tab=request&request=RQ-1');
    expect(ride.date).toBe('2026-12-22');
  });

  it('treats missing bids as zero', async () => {
    serverApi.mockImplementation(async (path: string) =>
      path === '/quote-requests/me' ? [{ ...photoDto, bids: undefined }] : [],
    );
    const { requests } = await loadTripRequests('u1');
    expect(requests[0]?.bidCount).toBe(0);
  });

  it('keeps photo requests when the ride source fails', async () => {
    serverApi.mockImplementation(async (path: string) => {
      if (path === '/quote-requests/me') return [photoDto];
      throw new Error('down');
    });
    const { requests, failed } = await loadTripRequests('u1');
    expect(requests.map((r) => r.ref)).toEqual(['QR-1']);
    expect(failed).toEqual(['RIDE']);
  });
});
