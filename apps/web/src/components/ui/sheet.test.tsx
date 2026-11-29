import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

  it('calls dialog.close() when open transitions from true to false', () => {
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

    expect(closeMock).toHaveBeenCalledTimes(1);
  });
});
