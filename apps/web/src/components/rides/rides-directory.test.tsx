vi.mock(
  '@/lib/rides-api',
  async () => (await import('@/lib/rides-api.test-fixture')).rideApiFixture,
);
const { pushMock, sessionState } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  sessionState: { user: null as null | { id: string } },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: pushMock }) }));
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
import { listRidePackages, bookRidePackage } from '@/lib/rides-api';
import { loadDraft } from '@/lib/checkout';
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

  it('switches to Custom Request & Sealed Bids tab', async () => {
    render(<RidesDirectory />);

    fireEvent.click(screen.getByRole('button', { name: /Custom Request & Sealed Bids/i }));

    expect(screen.getByRole('heading', { name: /Post a custom vehicle request/i })).toBeTruthy();
    expect(screen.queryByText('RREQ-84A2F1')).toBeNull();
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
      fireEvent.click(screen.getByRole('button', { name: /Custom Request & Sealed Bids/i }));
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
