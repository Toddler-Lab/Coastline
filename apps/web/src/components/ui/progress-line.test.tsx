import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  NavLink,
  NavigationResetObserver,
  ProgressLine,
  navigationProgress,
  useNavigate,
} from './progress-line';

let mockLinkPending = false;
let mockPathname = '/';
const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockRefresh = vi.fn();

vi.mock('next/link', () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a {...props}>{children}</a>
  ),
  useLinkStatus: () => ({ pending: mockLinkPending }),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: mockRefresh,
  }),
}));

afterEach(() => {
  cleanup();
  navigationProgress.reset();
  mockLinkPending = false;
  mockPathname = '/';
  vi.clearAllMocks();
});

describe('ProgressLine', () => {
  it('is hidden and silent while nothing is pending', () => {
    render(<ProgressLine />);
    expect(screen.getByTestId('progress-line').getAttribute('data-state')).toBe('idle');
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('runs and announces loading while a navigation is pending', () => {
    render(<ProgressLine />);
    act(() => navigationProgress.start());
    expect(screen.getByTestId('progress-line').getAttribute('data-state')).toBe('loading');
    expect(screen.getByRole('status').textContent).toMatch(/Loading/);
  });

  it('finishes only when every pending source has stopped', () => {
    render(<ProgressLine />);
    act(() => {
      navigationProgress.start();
      navigationProgress.start();
      navigationProgress.stop();
    });
    expect(screen.getByTestId('progress-line').getAttribute('data-state')).toBe('loading');
    act(() => navigationProgress.stop());
    expect(screen.getByTestId('progress-line').getAttribute('data-state')).toBe('done');
  });

  it('never counts below zero', () => {
    act(() => navigationProgress.stop());
    expect(navigationProgress.pending()).toBe(0);
  });
});

function NavigateHarness() {
  const nav = useNavigate();
  return (
    <div>
      <button type="button" onClick={() => nav.refresh()}>
        Refresh
      </button>
      <span data-testid="nav-pending">{String(nav.pending)}</span>
    </div>
  );
}

describe('useNavigate', () => {
  it('exposes refresh() and calls router.refresh inside a transition', () => {
    render(<NavigateHarness />);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('NavLink', () => {
  it('renders button pending state with spinner and aria-busy when pendingStyle="button"', () => {
    mockLinkPending = true;
    render(
      <NavLink href="/trips" pendingStyle="button">
        View trips
      </NavLink>,
    );
    const link = screen.getByRole('link', { name: 'View trips' });
    expect(link.getAttribute('data-pending')).toBe('true');
    expect(link.getAttribute('aria-busy')).toBe('true');
    expect(link.getAttribute('aria-disabled')).toBe('true');
    expect(link.querySelector('[data-spinner="true"]')).toBeTruthy();
  });

  it('renders subtle pending state without veil or spinner when pendingStyle="subtle"', () => {
    mockLinkPending = true;
    render(
      <NavLink href="/trips" pendingStyle="subtle">
        View trips
      </NavLink>,
    );
    const link = screen.getByRole('link', { name: 'View trips' });
    expect(link.getAttribute('data-pending')).toBe('true');
    expect(link.getAttribute('aria-busy')).toBe('true');
    expect(link.querySelector('[data-pending-veil]')).toBeNull();
    expect(link.querySelector('[data-spinner]')).toBeNull();
  });

  it('renders veil overlay when veil prop is true', () => {
    mockLinkPending = true;
    render(
      <NavLink href="/d/coxs-bazar" veil>
        Coxs Bazar
      </NavLink>,
    );
    const link = screen.getByRole('link', { name: 'Coxs Bazar' });
    expect(link.querySelector('[data-pending-veil="true"]')).toBeTruthy();
  });

  it('prevents duplicate clicks while pending', () => {
    mockLinkPending = true;
    const onClick = vi.fn();
    render(
      <NavLink href="/trips" pendingStyle="button" onClick={onClick}>
        View trips
      </NavLink>,
    );
    const link = screen.getByRole('link', { name: 'View trips' });
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('NavigationResetObserver', () => {
  it('clears leaked navigationProgress counts when pathname changes', () => {
    const { rerender } = render(<NavigationResetObserver />);
    act(() => navigationProgress.start());
    expect(navigationProgress.pending()).toBe(1);
    mockPathname = '/trips';
    rerender(<NavigationResetObserver />);
    expect(navigationProgress.pending()).toBe(0);
  });
});
