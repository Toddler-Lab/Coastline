import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JobCheckoutButton } from './job-checkout-button';

const pushSpy = vi.fn();

vi.mock('@/components/ui/progress-line', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui/progress-line')>();
  return {
    ...actual,
    useNavigate: () => ({
      pending: true,
      push: pushSpy,
      replace: vi.fn(),
      refresh: vi.fn(),
    }),
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('JobCheckoutButton', () => {
  it('shows pending state on the button while navigation is in flight', () => {
    render(
      <JobCheckoutButton
        kind="photo"
        jobRef="JOB-1"
        title="Beach session"
        amountMinor={150000}
        when="2026-12-20"
      />,
    );
    const button = screen.getByRole('button');
    expect(button.getAttribute('data-pending')).toBe('true');
    expect(button.getAttribute('aria-busy')).toBe('true');
    fireEvent.click(button);
    expect(pushSpy).not.toHaveBeenCalled();
  });
});
