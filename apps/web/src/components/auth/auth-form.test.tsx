import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { sanitizeNextPath } from '@/lib/auth';
import { LanguageProvider } from '@/components/patterns/language';
import { AuthForm } from './auth-form';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/sign-in',
}));

describe('AuthForm', () => {
  it('switches between Sign in and Create account tabs and validates empty sign-in', () => {
    render(
      <LanguageProvider initial="en">
        <AuthForm />
      </LanguageProvider>,
    );

    expect(screen.getByLabelText(/Username or email/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('alert').textContent).toContain(
      'Enter your username or email and password.',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Create account' }));
    expect(screen.getByLabelText(/Username/i)).toBeTruthy();
    expect(screen.getByLabelText(/Phone number/i)).toBeTruthy();
  });

  it('sanitizes next redirect paths against open redirects and auth loops', () => {
    expect(sanitizeNextPath('/trips')).toBe('/trips');
    expect(sanitizeNextPath('/d/coxs-bazar?tab=stays')).toBe('/d/coxs-bazar?tab=stays');
    expect(sanitizeNextPath('https://evil.example')).toBeNull();
    expect(sanitizeNextPath('//evil.example')).toBeNull();
    expect(sanitizeNextPath('/sign-in')).toBeNull();
    expect(sanitizeNextPath('/sign-up?next=/trips')).toBeNull();
  });
});
