import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RideOffers } from './ride-offers';

const acceptSpy = vi.fn(
  (_ref: string) =>
    new Promise<{
      publicRef: string;
      vehicleLabel: string;
      depositMinor: number;
      rideDate: string;
      timeWindow: string;
    }>(() => {}),
);

vi.mock('@/lib/rides-api', () => ({
  listMyRideVehicleOffers: () =>
    Promise.resolve([
      {
        id: 'offer-1',
        publicRef: 'OFF-1',
        packageSlug: 'pkg-1',
        vehicleLabel: 'Sedan',
        rideDate: '2026-12-20',
        timeWindow: '09:00',
        offeredFareMinor: 100000,
        counterFareMinor: 120000,
        status: 'COUNTERED',
        jobRef: null,
      },
    ]),
  listMyRideJobs: () => Promise.resolve([]),
  acceptRideVehicleCounter: (ref: string) => acceptSpy(ref),
}));

vi.mock('@/components/ui/progress-line', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui/progress-line')>();
  return {
    ...actual,
    useNavigate: () => ({
      pending: false,
      push: vi.fn(),
      replace: vi.fn(),
      refresh: vi.fn(),
    }),
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('RideOffers', () => {
  it('prevents duplicate acceptRideVehicleCounter calls while pending', async () => {
    render(<RideOffers />);
    const button = await screen.findByRole('button', {
      name: /Accept counter and continue to checkout/i,
    });
    fireEvent.click(button);
    await waitFor(() => expect(acceptSpy).toHaveBeenCalledTimes(1));
    expect(button.getAttribute('data-pending')).toBe('true');
    fireEvent.click(button);
    expect(acceptSpy).toHaveBeenCalledTimes(1);
  });
});
