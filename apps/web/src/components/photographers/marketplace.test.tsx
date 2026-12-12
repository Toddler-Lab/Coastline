const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PhotographerMarketplace } from './marketplace';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('Photographers marketplace', () => {
  it('keeps a destination page scoped when filters are cleared', () => {
    render(<PhotographerMarketplace destination={{ slug: 'sylhet', name: 'Sylhet' }} />);
    expect(screen.getByRole('heading', { name: 'Arif Chowdhury' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Rafi Hasan' })).toBeNull();
    expect(screen.getByLabelText('Destination').hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Family' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('heading', { name: 'Arif Chowdhury' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Rafi Hasan' })).toBeNull();
  });

  it('shows an empty result for a destination without matching profiles', () => {
    render(<PhotographerMarketplace destination={{ slug: 'bandarban', name: 'Bandarban' }} />);
    expect(screen.getByText('No matches this time')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'View Rafi’s profile' })).toBeNull();
  });

  it('combines discovery filters and recovers from an empty result', () => {
    render(<PhotographerMarketplace />);
    fireEvent.change(screen.getByLabelText('Destination'), { target: { value: 'Sylhet' } });
    expect(screen.getByRole('heading', { name: 'Arif Chowdhury' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Rafi Hasan' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Family' }));
    expect(screen.getByText('No matches this time')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('4 demo photographers')).toBeTruthy();
  });

  it('has exactly the Discover and Request bids tabs and no studio, shoots or sample copy', () => {
    render(<PhotographerMarketplace />);
    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent?.trim());
    expect(tabs).toEqual(['Discover', 'Request bids']);
    expect(screen.queryByRole('tab', { name: /My shoots/ })).toBeNull();
    expect(screen.queryByRole('tab', { name: /For photographers/ })).toBeNull();
    for (const tab of ['discover', 'bids'] as const) {
      cleanup();
      render(<PhotographerMarketplace initialTab={tab} />);
      const text = document.body.textContent ?? '';
      expect(text).not.toMatch(/UI preview/i);
      expect(text).not.toMatch(/samples/i);
      expect(text).not.toMatch(/My shoots|For photographers/);
    }
  });

  it('opens the tab named by the URL and writes tab changes back with router.replace', () => {
    render(<PhotographerMarketplace initialTab="bids" />);
    expect(screen.getByRole('tab', { name: 'Request bids' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByRole('button', { name: 'Post request' })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Discover' }));
    expect(router.replace).toHaveBeenLastCalledWith(expect.stringMatching(/[?&]tab=discover\b/), {
      scroll: false,
    });
    expect(screen.queryByRole('button', { name: 'Post request' })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Request bids' }));
    expect(router.replace).toHaveBeenLastCalledWith(expect.stringMatching(/[?&]tab=bids\b/), {
      scroll: false,
    });
  });

  it('sends "Post a shoot request" to the Request bids form', () => {
    render(<PhotographerMarketplace />);
    fireEvent.click(screen.getByRole('button', { name: 'Post a shoot request' }));
    expect(screen.getByRole('tab', { name: 'Request bids' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByLabelText('Shoot date')).toBeTruthy();
    expect(router.replace).toHaveBeenLastCalledWith(expect.stringMatching(/[?&]tab=bids\b/), {
      scroll: false,
    });
  });

  it('declutters embeddedInShell mode with expandable filters and listings before how-it-works', () => {
    render(
      <PhotographerMarketplace
        destination={{ slug: 'coxs-bazar', name: "Cox's Bazar" }}
        embeddedInShell
      />,
    );

    expect(screen.queryByText('Your people. Your perspective.')).toBeNull();
    expect(screen.queryByLabelText('Destination')).toBeNull();

    const filtersBtn = screen.getByRole('button', { name: /Filters/ });
    expect(filtersBtn.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByLabelText('Preferred date')).toBeNull();

    fireEvent.click(filtersBtn);
    expect(filtersBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByLabelText('Preferred date')).toBeTruthy();
    expect(screen.getByLabelText('Name or spot')).toBeTruthy();
    expect(screen.getByLabelText('Starting budget')).toBeTruthy();
    expect(screen.queryByLabelText('Destination')).toBeNull();

    const firstCardHeading = screen.getByRole('heading', { name: 'Rafi Hasan' });
    const howItWorksHeading = screen.getByRole('heading', { name: 'Find your fit' });
    expect(
      firstCardHeading.compareDocumentPosition(howItWorksHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Post a shoot request' }));
    expect(screen.getByRole('tab', { name: 'Request bids' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });
});
