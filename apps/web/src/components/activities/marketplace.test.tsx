import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ActivitiesMarketplace } from './marketplace';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
afterEach(cleanup);

function postRequest() {
  fireEvent.click(screen.getAllByRole('button', { name: 'Plan a custom ride' })[0]);
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-12-20' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create request preview' }));
}

function bookJetSki() {
  fireEvent.click(screen.getAllByRole('button', { name: 'View ride' })[0]);
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-12-20' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review deposit' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm demo deposit' }));
}

describe('Activities marketplace preview', () => {
  it('keeps Cox’s Bazar activities scoped after clearing filters', () => {
    render(<ActivitiesMarketplace destination={{ slug: 'coxs-bazar', name: "Cox's Bazar" }} />);
    expect(screen.getByRole('heading', { name: 'A rush along the shoreline' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'A slow afternoon on the lake' })).toBeNull();
    expect(screen.getByLabelText('Destination').hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText(/Maximum budget/), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.queryByRole('heading', { name: 'A slow afternoon on the lake' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'A rush along the shoreline' })).toBeTruthy();
  });

  it('includes the existing Sylhet activity catalogue', () => {
    render(<ActivitiesMarketplace destination={{ slug: 'sylhet', name: 'Sylhet' }} />);
    expect(
      screen.getByRole('heading', { name: 'Ratargul Swamp Forest Country Boat' }),
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'A rush along the shoreline' })).toBeNull();
  });

  it('shows no unrelated coastal rides or extra place guides for Bandarban', () => {
    render(<ActivitiesMarketplace destination={{ slug: 'bandarban', name: 'Bandarban' }} />);
    expect(screen.queryByRole('heading', { name: 'Nilgiri' })).toBeNull();
    expect(screen.queryByRole('heading', { name: /Places & things to do/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'A rush along the shoreline' })).toBeNull();
  });

  it('filters rides by destination, kind and group size', () => {
    render(<ActivitiesMarketplace />);
    fireEvent.change(screen.getByLabelText('Destination'), { target: { value: 'Rangamati' } });
    expect(screen.getByText('2 sample activities')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Boat trip' }));
    expect(screen.getByText('1 sample activities')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Group size'), { target: { value: '8' } });
    expect(screen.getByText('1 sample activities')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Group size'), { target: { value: '9' } });
    expect(screen.getByText('1 sample activities')).toBeTruthy();
  });

  it('shows safety details before the deposit and settles agreed extra time', () => {
    render(<ActivitiesMarketplace />);
    bookJetSki();
    expect(screen.getAllByText('Tk 240').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Preview completed ride' }));
    fireEvent.change(screen.getByLabelText('Extra minutes'), { target: { value: '5' } });
    const confirmation = screen.getByRole('heading', { name: 'Confirm your ride' }).parentElement!;
    expect(within(confirmation).getByText('Tk 1,600')).toBeTruthy();
    expect(within(confirmation).getByText('Tk 1,360')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm demo completion' }));
    expect(screen.getByText('Demo settled')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save demo review' }));
    expect(screen.getByText('Demo review saved.')).toBeTruthy();
  });

  it('does not invent an offer for a ride at another place', () => {
    render(<ActivitiesMarketplace />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Plan a custom ride' })[0]);
    fireEvent.change(screen.getByLabelText('Place'), { target: { value: 'Kaptai Lake' } });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-12-20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create request preview' }));
    expect(screen.getByText(/No sample offer fits this place/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept & review deposit' })).toBeNull();
  });

  it('requires a new deposit review after changing the group', () => {
    render(<ActivitiesMarketplace />);
    fireEvent.click(screen.getAllByRole('button', { name: 'View ride' })[0]);
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-12-20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review deposit' }));
    fireEvent.change(screen.getByLabelText('People'), { target: { value: '1' } });
    expect(screen.queryByRole('button', { name: 'Confirm demo deposit' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Review deposit' })).toBeTruthy();
  });

  it('keeps a request open after a separate direct booking', () => {
    render(<ActivitiesMarketplace />);
    postRequest();
    fireEvent.click(screen.getByRole('button', { name: 'Discover rides' }));
    bookJetSki();
    fireEvent.click(screen.getByRole('button', { name: 'My requests' }));
    expect(screen.getByText('Open for bids')).toBeTruthy();
  });

  it('uses the sample offer price and closes bids after acceptance', () => {
    render(<ActivitiesMarketplace />);
    postRequest();
    fireEvent.click(screen.getByRole('button', { name: 'Make one counter-offer' }));
    fireEvent.change(screen.getByLabelText('Proposed total (Tk)'), { target: { value: '2000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Preview counter-offer' }));
    expect(
      screen
        .getByRole('button', { name: 'Counter sent · awaiting reply' })
        .hasAttribute('disabled'),
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Accept & review deposit' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByText('Tk 2,500').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm demo deposit' }));
    fireEvent.click(screen.getByRole('button', { name: 'My requests' }));
    expect(screen.getByText('Accepted')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept & review deposit' })).toBeNull();
  });
});
