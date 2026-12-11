import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TripRequestCard } from './trip-request-card';
import type { TripRequest } from '@/lib/trip-requests';

const base: TripRequest = {
  kind: 'PHOTO',
  ref: 'QR-1',
  destinationSlug: 'coxs-bazar',
  destinationName: "Cox's Bazar",
  date: '2026-12-20',
  timeWindow: '16:30–17:30',
  status: 'OPEN',
  bidCount: 3,
  bidsCloseAt: '2026-12-15T10:00:00.000Z',
  createdAt: '2026-12-01T00:00:00.000Z',
  href: '/d/coxs-bazar/photographers?tab=bids&request=QR-1',
};

describe('TripRequestCard', () => {
  it('shows closing time in Dhaka, bid count and links to the request', () => {
    render(<TripRequestCard request={base} lang="en" />);
    expect(screen.getByRole('link').getAttribute('href')).toBe(base.href);
    expect(screen.getByText(/Bids close/).textContent).toContain('4 pm');
    expect(screen.getByText('3 bids')).toBeTruthy();
    expect(screen.getByText('QR-1')).toBeTruthy();
    expect(screen.getByText('Open')).toBeTruthy();
  });

  it('shows no closing line for an expired request', () => {
    render(<TripRequestCard request={{ ...base, status: 'EXPIRED', bidCount: 1 }} lang="en" />);
    expect(screen.queryByText(/Bids close/)).toBeNull();
    expect(screen.getByText('1 bid')).toBeTruthy();
  });

  it('renders Bangla', () => {
    render(<TripRequestCard request={{ ...base, kind: 'RIDE' }} lang="bn" />);
    expect(screen.getByText('৩টি বিড')).toBeTruthy();
  });
});
