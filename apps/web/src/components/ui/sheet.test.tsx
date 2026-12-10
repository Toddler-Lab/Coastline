import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Sheet } from './sheet';

describe('Sheet (native modal dialog)', () => {
  const showModalMock = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  const closeMock = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });

  beforeEach(() => {
    showModalMock.mockClear();
    closeMock.mockClear();
    HTMLDialogElement.prototype.showModal = showModalMock;
    HTMLDialogElement.prototype.close = closeMock;
  });

  afterEach(() => {
    cleanup();
  });

  it('calls showModal when opened and wires aria-labelledby/aria-describedby', () => {
    const onClose = vi.fn();
    render(
      <Sheet open={true} onClose={onClose} title="Filter options" description="Pick a service">
        <p>Sheet body</p>
      </Sheet>,
    );

    expect(showModalMock).toHaveBeenCalledTimes(1);
    const dialog = screen.getByRole('dialog');
    expect(dialog.hasAttribute('aria-labelledby')).toBe(true);
    expect(dialog.hasAttribute('aria-describedby')).toBe(true);
    expect(screen.getByText('Filter options')).toBeTruthy();
    expect(screen.getByText('Pick a service')).toBeTruthy();
  });

  it('calls onClose when Close button, backdrop, or native close event fires', () => {
    const onClose = vi.fn();
    render(
      <Sheet open={true} onClose={onClose} title="Booking sheet">
        <button type="button">Inner action</button>
      </Sheet>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    const dialog = screen.getByRole('dialog');
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent(dialog, new Event('close'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('plays the exit motion, then calls dialog.close() after --t-slow', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const { rerender } = render(
      <Sheet open={true} onClose={onClose} title="Booking sheet">
        <p>Content</p>
      </Sheet>,
    );

    rerender(
      <Sheet open={false} onClose={onClose} title="Booking sheet">
        <p>Content</p>
      </Sheet>,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.hasAttribute('data-closing')).toBe(true);
    expect(dialog.hasAttribute('inert')).toBe(true);
    // Content stays while it animates out.
    expect(screen.getByText('Content')).toBeTruthy();
    expect(closeMock).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(520));
    expect(closeMock).toHaveBeenCalledTimes(1);
    expect(dialog.hasAttribute('data-closing')).toBe(false);
    vi.useRealTimers();
  });

  it('closes at once under reduced motion', () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({
      matches: q.includes('reduce'),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    const { rerender } = render(
      <Sheet open={true} onClose={() => {}} title="Booking sheet">
        <p>Content</p>
      </Sheet>,
    );
    rerender(
      <Sheet open={false} onClose={() => {}} title="Booking sheet">
        <p>Content</p>
      </Sheet>,
    );
    expect(closeMock).toHaveBeenCalledTimes(1);
    window.matchMedia = original;
  });
});
