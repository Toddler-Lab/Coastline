import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BeachPointSummary } from '@coastline/api-contracts';
import { BeachScene, type SceneBed } from './beach-scene';

const beds: SceneBed[] = Array.from({ length: 7 }, (_, index) => ({
  id: `bed-${index + 1}`,
  code: `K-${index + 1}`,
  latitude: 0,
  longitude: 0,
  state: 'free',
  selectable: true,
  hourlyPriceMinor: 12500,
  currency: 'BDT',
}));
const point = { code: 'KOL', name: 'Kolatoli Beach' } as BeachPointSummary;
const stateLabel = {
  free: 'Free',
  selected: 'Selected',
  mine: 'Yours',
  booked: 'Booked',
  off: 'Out of service',
};

afterEach(cleanup);
describe('BeachScene inventory paging', () => {
  it('opens later inventory in the popup, updates availability live, and returns focus on Escape', () => {
    const toggle = vi.fn();
    const props = {
      point,
      beds,
      bn: false,
      loading: false,
      date: '2099-01-01',
      startIso: '2099-01-01T04:00:00Z',
      hours: 2,
      stateLabel,
      onToggleBed: toggle,
    };
    const { rerender } = render(<BeachScene {...props} />);
    expect(screen.queryByRole('button', { name: 'K-7 · Free' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next loungers' }));
    const chair = screen.getByRole('button', { name: 'K-7 · Free' });
    fireEvent.click(chair);
    const popup = screen.getByRole('dialog', { name: 'K-7' });
    expect(within(popup).getByText('Tk 250')).toBeTruthy();
    fireEvent.click(within(popup).getByRole('button', { name: 'Select this lounger' }));
    expect(toggle).toHaveBeenCalledWith('bed-7');
    rerender(
      <BeachScene
        {...props}
        beds={beds.map((bed) =>
          bed.id === 'bed-7' ? { ...bed, state: 'booked', selectable: false } : bed,
        )}
      />,
    );
    expect(
      within(popup)
        .getByRole('button', { name: 'Unavailable for this time' })
        .hasAttribute('disabled'),
    ).toBe(true);
    fireEvent.keyDown(popup, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(chair);
    fireEvent.click(screen.getByRole('button', { name: 'Previous loungers' }));
    expect(screen.queryByRole('button', { name: /K-7/ })).toBeNull();
  });
});
