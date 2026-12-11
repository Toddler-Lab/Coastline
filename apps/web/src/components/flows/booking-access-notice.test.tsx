import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingAccessNotice } from './booking-access-notice';

const session = vi.hoisted(() => ({
  user: null as null | { id: string; role: string; name: string },
  requireAuth: vi.fn(() => false),
  lang: 'en' as 'en' | 'bn',
}));

vi.mock('@/components/patterns/session', () => ({
  useSession: () => ({ user: session.user }),
  useAuthPrompt: () => ({ requireAuth: session.requireAuth }),
}));

vi.mock('@/components/patterns/language', () => ({
  useLanguage: () => ({ lang: session.lang, setLang: vi.fn() }),
}));

const STAFF = {
  staffTitle: 'Switch to a visitor account to book',
  staffBody: 'You are using a staff account. Open the account menu to switch.',
};

describe('BookingAccessNotice', () => {
  beforeEach(() => {
    session.user = null;
    session.lang = 'en';
    session.requireAuth.mockClear();
  });

  it('asks a signed-out visitor to sign in, never calling them staff', () => {
    render(<BookingAccessNotice {...STAFF} />);
    expect(screen.getByText('Sign in to book')).toBeTruthy();
    expect(screen.queryByText(/staff account/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(session.requireAuth).toHaveBeenCalledTimes(1);
  });

  it('tells a signed-in staff account to switch to a visitor account', () => {
    session.user = { id: 'p1', role: 'PROVIDER', name: 'Arif' };
    render(<BookingAccessNotice {...STAFF} />);
    expect(screen.getByText(STAFF.staffTitle)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  it('shows nothing to a visitor who can book', () => {
    session.user = { id: 'u1', role: 'TOURIST', name: 'Rafiq' };
    const { container } = render(<BookingAccessNotice {...STAFF} />);
    expect(container.textContent).toBe('');
  });

  it('speaks Bangla to a signed-out visitor', () => {
    session.lang = 'bn';
    render(<BookingAccessNotice {...STAFF} />);
    expect(screen.getByText('বুক করতে সাইন ইন করুন')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'সাইন ইন' })).toBeTruthy();
  });
});
