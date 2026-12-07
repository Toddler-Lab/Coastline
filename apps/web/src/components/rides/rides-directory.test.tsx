vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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
  it('renders vehicle classes and filters by Noah / Hiace', () => {
    render(<RidesDirectory />);

    expect(screen.getAllByText('Bike / Scooter').length).toBeGreaterThan(0);
    expect(screen.getAllByText('TomTom / CNG').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sedan Car').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Noah / Hiace').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Chander Gari / Jeep').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Noah \/ Hiace/i }));

    expect(screen.getByText('Toyota Hiace Super GL (12-Seat) — Group Charter')).toBeTruthy();
    expect(screen.queryByText('Coastal 155cc Bike Hire — Laboni to Inani')).toBeNull();
  });

  it('switches to Custom Request & Sealed Bids tab', () => {
    render(<RidesDirectory />);

    fireEvent.click(screen.getByRole('button', { name: /Custom Request & Sealed Bids/i }));

    expect(screen.getByRole('heading', { name: /Post a custom vehicle request/i })).toBeTruthy();
    expect(screen.getByText('RREQ-84A2F1')).toBeTruthy();
    expect(screen.getByText('Coastal Caravan BD')).toBeTruthy();
  });

  it('allows tourists to switch to Bid Your Fare inside the booking sheet', () => {
    render(<RidesDirectory />);

    const hireButtons = screen.getAllByRole('button', { name: /Hire Vehicle/i });
    fireEvent.click(hireButtons[0]);

    const bidTab = screen.getByRole('tab', { name: /Bid Your Fare/i });
    fireEvent.click(bidTab);

    expect(screen.getByLabelText(/Proposed fare \(BDT\)/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Send Bid/i })).toBeTruthy();
  });

  it('scopes to a destination when destination prop is provided', () => {
    render(<RidesDirectory destination={{ slug: 'coxs-bazar', name: "Cox's Bazar" }} />);

    expect(screen.getByText('Coastline rides')).toBeTruthy();
    expect(screen.getByRole('link', { name: "Cox's Bazar" }).getAttribute('href')).toBe(
      '/d/coxs-bazar',
    );
    expect(screen.queryByRole('button', { name: 'All Destinations' })).toBeNull();
  });
});
