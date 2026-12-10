import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from './toast';

function Trigger({ withUndo = false }: { withUndo?: boolean }) {
  const { push } = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        push(
          'Booking saved',
          'success',
          withUndo ? { label: 'Undo', onClick: () => {} } : undefined,
        )
      }
    >
      go
    </button>
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Toast (design.md §3.7 success feedback)', () => {
  it('announces in a polite status region under the top bar', () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    const region = screen.getByRole('status');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.className).toContain('top-[');
    expect(region.textContent).toContain('Booking saved');
    expect(region.querySelector('[data-toast-icon="success"]')).not.toBeNull();
  });

  it('leaves after 3 seconds', () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    act(() => vi.advanceTimersByTime(2900));
    expect(screen.queryByText('Booking saved')).not.toBeNull();
    act(() => vi.advanceTimersByTime(1200));
    expect(screen.queryByText('Booking saved')).toBeNull();
  });

  it('stays longer when it offers an undo action', () => {
    render(
      <ToastProvider>
        <Trigger withUndo />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
  });
});
