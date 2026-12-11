vi.mock(
  '@/lib/rides-api',
  async () => (await import('@/lib/rides-api.test-fixture')).rideApiFixture,
);
const { pushMock, replaceMock, sessionState } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  replaceMock: vi.fn(),
  sessionState: { user: null as null | { id: string } },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: pushMock, replace: replaceMock }) }));
vi.mock('@/components/patterns/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/patterns/session')>();
  return {
    ...actual,
    useSession: () => ({
      user: sessionState.user,
      userId: sessionState.user?.id ?? '',
      accounts: [],
    }),
  };
});
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listRidePackages, bookRidePackage, listMyRideRequests } from '@/lib/rides-api';
import { loadDraft } from '@/lib/checkout';
import { translateBookingText } from '@/lib/booking-copy';
import { RidesDirectory } from './rides-directory';

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
    };
  }
});

describe('RidesDirectory', () => {
  it('renders vehicle classes and filters by Noah / Hiace', async () => {
    render(<RidesDirectory />);

    expect(screen.getAllByText('Bike / Scooter').length).toBeGreaterThan(0);
    expect(screen.getAllByText('TomTom / CNG').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sedan Car').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Noah / Hiace').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Chander Gari / Jeep').length).toBeGreaterThan(0);

    await screen.findByText('Toyota Hiace Super GL (12-Seat) — Group Charter');
    fireEvent.click(screen.getByRole('button', { name: /Noah \/ Hiace/i }));

    expect(screen.getByText('Toyota Hiace Super GL (12-Seat) — Group Charter')).toBeTruthy();
    expect(screen.queryByText('Coastal 155cc Bike Hire — Laboni to Inani')).toBeNull();
  });

  it('switches to the Request a ride tab', async () => {
    render(<RidesDirectory />);

    fireEvent.click(screen.getByRole('tab', { name: /Request a ride/i }));

    expect(screen.getByRole('heading', { name: /Post a custom vehicle request/i })).toBeTruthy();
    expect(screen.queryByText('RREQ-84A2F1')).toBeNull();
  });

  it('names the tabs Fixed fares and Request a ride, in Bangla too', () => {
    render(<RidesDirectory />);
    expect(screen.getByRole('tab', { name: /Fixed fares/i })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Request a ride/i })).toBeTruthy();
    expect(translateBookingText('Fixed fares', 'bn')).not.toBe('Fixed fares');
    expect(translateBookingText('Request a ride', 'bn')).not.toBe('Request a ride');
  });

  it('opens the request tab for initialTab="request" and mirrors tab changes in the URL', () => {
    replaceMock.mockClear();
    render(<RidesDirectory initialTab="request" />);
    expect(screen.getByRole('heading', { name: /Post a custom vehicle request/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /Fixed fares/i }));
    const url = replaceMock.mock.calls.at(-1)![0] as string;
    expect(url).toContain('tab=fixed');
    expect(url).not.toContain('request=');
  });

  it('still opens the request tab for initialRouteCode', () => {
    render(<RidesDirectory initialRouteCode="ROUTE-1" />);
    expect(screen.getByRole('heading', { name: /Post a custom vehicle request/i })).toBeTruthy();
  });

  describe('initialRequestRef', () => {
    const request = {
      id: 'rq-1',
      publicRef: 'RREQ-OPEN1',
      destinationId: 'd1',
      destinationSlug: 'coxs-bazar',
      destinationName: "Cox's Bazar",
      vehicleType: 'MICROBUS',
      withDriver: true,
      rideDate: '2027-12-20',
      timeWindow: '08:00 – 18:00',
      pickupPoint: 'Laboni',
      dropoffPoint: 'Inani',
      passengerCount: 6,
      priceUnit: 'FULL_DAY',
      estimatedHours: 10,
      budgetMinor: 600000,
      currency: 'BDT',
      notes: null,
      bidsCloseAt: '2027-12-19T10:00:00.000Z',
      status: 'OPEN',
      createdAt: '2027-12-10T10:00:00.000Z',
      bids: [
        {
          id: 'b1',
          requestId: 'rq-1',
          providerId: 'p1',
          providerName: 'Sea Wheels Transport',
          vehicleType: 'MICROBUS',
          vehicleLabel: 'Toyota Hiace',
          withDriver: true,
          priceUnit: 'FULL_DAY',
          unitPriceMinor: 550000,
          includedHours: 10,
          extraHourPriceMinor: 50000,
          estimatedTotalMinor: 550000,
          message: null,
          status: 'ACTIVE',
          revision: 1,
          currency: 'BDT',
          counter: null,
          createdAt: '2027-12-10T11:00:00.000Z',
        },
      ],
    };
    it('opens the request tab and shows the request with its bids', async () => {
      vi.mocked(listMyRideRequests).mockResolvedValueOnce([request] as never);
      render(<RidesDirectory initialRequestRef="RREQ-OPEN1" />);
      expect(await screen.findByText('Sea Wheels Transport')).toBeTruthy();
      expect(screen.getAllByText('RREQ-OPEN1').length).toBeGreaterThan(0);
      expect(screen.queryByText('Request not found')).toBeNull();
    });
    it('says the request was not found and keeps the form usable', async () => {
      vi.mocked(listMyRideRequests).mockResolvedValueOnce([request] as never);
      render(<RidesDirectory initialRequestRef="RREQ-GONE" />);
      expect(await screen.findByText('Request not found')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Post Request for Sealed Bids' })).toBeTruthy();
    });
  });

  it('allows tourists to switch to Bid Your Fare inside the booking sheet', async () => {
    render(<RidesDirectory />);

    const hireButtons = await screen.findAllByRole('button', { name: /Hire Vehicle/i });
    fireEvent.click(hireButtons[0]);

    const bidTab = screen.getByRole('tab', { name: /Bid Your Fare/i });
    fireEvent.click(bidTab);

    expect(screen.getByLabelText(/Proposed fare \(BDT\)/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Send Bid/i })).toBeTruthy();
  });

  it('scopes to a destination when destination prop is provided', async () => {
    render(<RidesDirectory destination={{ slug: 'coxs-bazar', name: "Cox's Bazar" }} />);

    expect(screen.getByText('Coastline rides')).toBeTruthy();
    expect(screen.getByRole('link', { name: "Cox's Bazar" }).getAttribute('href')).toBe(
      '/d/coxs-bazar',
    );
    expect(screen.queryByRole('button', { name: 'All Destinations' })).toBeNull();
  });
  it('does not restore static vehicle prices when the catalogue fails', async () => {
    vi.mocked(listRidePackages).mockRejectedValueOnce(new Error('Offline'));
    render(<RidesDirectory />);
    await screen.findByRole('alert');
    expect(screen.queryByText('Coastal 155cc Bike Hire — Laboni to Inani')).toBeNull();
  });
  it('uses the returned server job and deposit when handing a fixed booking to checkout', async () => {
    pushMock.mockClear();
    render(<RidesDirectory />);
    fireEvent.click((await screen.findAllByRole('button', { name: /Hire Vehicle/ }))[0]);
    fireEvent.click(screen.getByRole('button', { name: /Continue to checkout/ }));
    await waitFor(() => expect(pushMock).toHaveBeenCalled());
    const path = pushMock.mock.calls.at(-1)![0] as string;
    const draft = loadDraft(path.split('/').at(-1)!);
    expect(draft).toMatchObject({
      totalMinor: 14000,
      request: { kind: 'ride', body: { ref: 'RIDE-SERVER-REF' } },
    });
    const payload = vi.mocked(bookRidePackage).mock.calls.at(-1)![1];
    expect(payload).not.toHaveProperty('providerId');
    expect(payload).not.toHaveProperty('listedFareMinor');
  });
  it('shows API booking failures instead of a local confirmed reservation', async () => {
    vi.mocked(bookRidePackage).mockRejectedValueOnce(new Error('Package was hidden'));
    pushMock.mockClear();
    render(<RidesDirectory />);
    fireEvent.click((await screen.findAllByRole('button', { name: /Hire Vehicle/ }))[0]);
    fireEvent.click(screen.getByRole('button', { name: /Continue to checkout/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('Package was hidden');
    expect(pushMock).not.toHaveBeenCalled();
    expect(screen.queryByText(/Reservation held/)).toBeNull();
  });

  it('keeps a single request form when the signed-in user arrives after the first render', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      sessionState.user = null;
      const view = render(<RidesDirectory />);
      fireEvent.click(screen.getByRole('tab', { name: /Request a ride/i }));
      // The session loads after hydration: user-keyed children remount for the new account.
      sessionState.user = { id: 'user-tourist-1' } as never;
      view.rerender(<RidesDirectory />);
      await waitFor(() =>
        expect(
          screen.getAllByRole('heading', { name: /Post a custom vehicle request/i }),
        ).toHaveLength(1),
      );
      expect(screen.getAllByRole('button', { name: 'Post Request for Sealed Bids' })).toHaveLength(
        1,
      );
      const duplicateKeys = errors.mock.calls.filter((call) =>
        String(call[0]).includes('same key'),
      );
      expect(duplicateKeys).toEqual([]);
    } finally {
      sessionState.user = null;
      errors.mockRestore();
    }
  });
});
