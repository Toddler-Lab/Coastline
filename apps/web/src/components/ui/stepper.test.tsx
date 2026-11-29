import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Stepper } from './display';

describe('Stepper', () => {
  afterEach(() => {
    cleanup();
  });

  it('enforces min/max bounds and updates quantity via accessible buttons', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Stepper label="guests" value={1} min={1} max={3} onChange={onChange} />,
    );

    const group = screen.getByRole('group', { name: 'guests' });
    expect(group).toBeTruthy();

    const fewer = screen.getByRole('button', { name: 'Fewer guests' }) as HTMLButtonElement;
    const more = screen.getByRole('button', { name: 'More guests' }) as HTMLButtonElement;

    expect(fewer.disabled).toBe(true);
    expect(more.disabled).toBe(false);
    expect(screen.getByText('1')).toBeTruthy();

    more.focus();
    expect(document.activeElement).toBe(more);
    fireEvent.click(more);
    expect(onChange).toHaveBeenCalledWith(2);

    rerender(<Stepper label="guests" value={3} min={1} max={3} onChange={onChange} />);
    expect(
      (screen.getByRole('button', { name: 'Fewer guests' }) as HTMLButtonElement).disabled,
    ).toBe(false);
    expect(
      (screen.getByRole('button', { name: 'More guests' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
