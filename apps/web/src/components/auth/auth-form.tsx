'use client';

import { useEffect, useId, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { motion } from 'motion/react';
import type { SessionUser } from '@coastline/api-contracts';
import {
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_REGEX,
} from '@coastline/api-contracts';
import { ApiError } from '@/lib/api';
import {
  checkUsernameAvailable,
  loginAccount,
  registerAccount,
  sanitizeNextPath,
} from '@/lib/auth';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/display';
import { Field, Input } from '@/components/ui/field';
import { Check, LockKeyhole, LogIn, UserPlus, X } from '@/components/ui/icons';
import { useLanguage } from '@/components/patterns/language';
import { TIDAL_SPRING } from '@/components/motion/primitives';
import { defaultLandingForRole, useSession, useSwitchAccount } from '@/components/patterns/session';

export interface AuthFormProps {
  initialMode?: 'sign-in' | 'sign-up';
  nextPath?: string | null;
  reason?: string;
  compact?: boolean;
  onSuccess?: (user: SessionUser) => void;
}

export function AuthForm({
  initialMode = 'sign-in',
  nextPath,
  reason,
  compact = false,
  onSuccess,
}: AuthFormProps) {
  const nav = useNavigate();
  const tabGroupId = useId();
  const { lang } = useLanguage();
  const { accounts } = useSession();
  const switchAccount = useSwitchAccount();
  const bn = lang === 'bn';

  const [mode, setMode] = useState<'sign-in' | 'sign-up'>(initialMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Sign-in state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Sign-up state
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [usernameState, setUsernameState] = useState<
    'idle' | 'invalid' | 'checking' | 'available' | 'taken'
  >('idle');

  const normalizedUsername = username.trim().toLowerCase();

  useEffect(() => {
    if (mode !== 'sign-up') return;
    if (!normalizedUsername) {
      setUsernameState('idle');
      return;
    }
    if (
      normalizedUsername.length < USERNAME_MIN_LENGTH ||
      normalizedUsername.length > USERNAME_MAX_LENGTH ||
      !USERNAME_REGEX.test(normalizedUsername)
    ) {
      setUsernameState('invalid');
      return;
    }

    setUsernameState('checking');
    let cancelled = false;
    const timer = setTimeout(() => {
      void checkUsernameAvailable(normalizedUsername)
        .then((res) => {
          if (!cancelled) {
            setUsernameState(res.available ? 'available' : 'taken');
          }
        })
        .catch(() => {
          if (!cancelled) setUsernameState('idle');
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, normalizedUsername]);

  function finishAuth(user: SessionUser) {
    if (onSuccess) {
      onSuccess(user);
      nav.refresh();
      return;
    }
    const safeNext = sanitizeNextPath(nextPath);
    const target = user.mustChangePassword
      ? '/account'
      : (safeNext ?? defaultLandingForRole(user.role));
    nav.push(target);
    nav.refresh();
  }

  async function handleSignIn(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!identifier.trim() || !loginPassword) {
      setError(
        bn ? 'ইউজারনেম বা ইমেইল এবং পাসওয়ার্ড দিন।' : 'Enter your username or email and password.',
      );
      return;
    }
    setBusy(true);
    try {
      const res = await loginAccount({
        identifier: identifier.trim().toLowerCase(),
        password: loginPassword,
      });
      finishAuth(res.user);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : bn
            ? 'সাইন ইন করা যায়নি। আবার চেষ্টা করুন।'
            : 'Could not sign in. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError(bn ? 'আপনার পুরো নাম দিন।' : 'Enter your full name.');
      return;
    }
    if (!USERNAME_REGEX.test(normalizedUsername)) {
      setError(
        bn
          ? 'ইউজারনেমে ৩–৩০টি ছোট হাতের অক্ষর, সংখ্যা, ডট, আন্ডারস্কোর বা হাইফেন থাকতে হবে।'
          : 'Username must be 3–30 lowercase letters, numbers, dots, underscores, or hyphens.',
      );
      return;
    }
    if (usernameState === 'taken') {
      setError(bn ? 'এই ইউজারনেমটি নেওয়া হয়ে গেছে।' : 'That username is already taken.');
      return;
    }
    if (!email.trim().includes('@')) {
      setError(bn ? 'সঠিক ইমেইল ঠিকানা দিন।' : 'Enter a valid email address.');
      return;
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(
        bn
          ? `পাসওয়ার্ড কমপক্ষে ${PASSWORD_MIN_LENGTH} অক্ষরের হতে হবে।`
          : `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
      );
      return;
    }

    setBusy(true);
    try {
      const res = await registerAccount({
        name: name.trim(),
        username: normalizedUsername,
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim() ? phone.trim() : null,
      });
      finishAuth(res.user);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : bn
            ? 'অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।'
            : 'Could not create account. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {reason ? (
        <div className="rounded-xl border border-primary/30 bg-primary-soft/60 px-3.5 py-2.5 text-body-sm text-fg">
          {reason}
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label={bn ? 'সাইন ইন বা অ্যাকাউন্ট তৈরি' : 'Sign in or create account'}
        className="grid grid-cols-2 rounded-full border border-line bg-surface-alt p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'sign-in'}
          onClick={() => {
            setMode('sign-in');
            setError(null);
          }}
          className={cn(
            'relative min-h-10 rounded-full px-3 text-label transition-colors',
            mode === 'sign-in' ? 'text-fg' : 'text-muted hover:text-fg',
          )}
        >
          {mode === 'sign-in' ? (
            <motion.span
              layoutId={`auth-tab-${tabGroupId}`}
              transition={TIDAL_SPRING}
              className="absolute inset-0 rounded-full bg-surface shadow-sm"
            />
          ) : null}
          <span className="relative z-10">{bn ? 'সাইন ইন' : 'Sign in'}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'sign-up'}
          onClick={() => {
            setMode('sign-up');
            setError(null);
          }}
          className={cn(
            'relative min-h-10 rounded-full px-3 text-label transition-colors',
            mode === 'sign-up' ? 'text-fg' : 'text-muted hover:text-fg',
          )}
        >
          {mode === 'sign-up' ? (
            <motion.span
              layoutId={`auth-tab-${tabGroupId}`}
              transition={TIDAL_SPRING}
              className="absolute inset-0 rounded-full bg-surface shadow-sm"
            />
          ) : null}
          <span className="relative z-10">{bn ? 'নতুন অ্যাকাউন্ট' : 'Create account'}</span>
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-body-sm text-danger"
        >
          {error}
        </div>
      ) : null}

      {mode === 'sign-in' ? (
        <form onSubmit={(e) => void handleSignIn(e)} className="space-y-4">
          <Field label={bn ? 'ইউজারনেম বা ইমেইল' : 'Username or email'} htmlFor="signin-identifier">
            <Input
              id="signin-identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder={bn ? 'যেমন rafiq বা rafiq@example.com' : 'e.g. rafiq or you@example.com'}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              disabled={busy}
            />
          </Field>

          <Field label={bn ? 'পাসওয়ার্ড' : 'Password'} htmlFor="signin-password">
            <div className="relative">
              <Input
                id="signin-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                disabled={busy}
                className="pr-20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-0 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-md px-3 text-caption font-medium text-muted hover:text-fg"
              >
                {showPassword ? (bn ? 'লুকান' : 'Hide') : bn ? 'দেখুন' : 'Show'}
              </button>
            </div>
          </Field>

          <Button type="submit" pending={busy || nav.pending} className="w-full">
            <LogIn aria-hidden className="size-4" />
            {busy ? (bn ? 'সাইন ইন হচ্ছে...' : 'Signing in...') : bn ? 'সাইন ইন' : 'Sign in'}
          </Button>
        </form>
      ) : (
        <form onSubmit={(e) => void handleSignUp(e)} className="space-y-4">
          <Field label={bn ? 'পুরো নাম' : 'Full name'} htmlFor="signup-name">
            <Input
              id="signup-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder={bn ? 'আপনার নাম' : 'Your full name'}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={busy}
            />
          </Field>

          <Field
            label={bn ? 'ইউজারনেম' : 'Username'}
            htmlFor="signup-username"
            hint={
              bn
                ? 'তৈরির পর ইউজারনেম পরিবর্তন করা যাবে না।'
                : 'Immutable handle used across bookings and support.'
            }
          >
            <div className="space-y-1.5">
              <div className="relative">
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-body font-semibold text-muted"
                >
                  @
                </span>
                <Input
                  id="signup-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="coastal.traveler"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  disabled={busy}
                  className="pl-8"
                />
              </div>
              {usernameState === 'available' ? (
                <p className="inline-flex items-center gap-1 text-caption text-success">
                  <Check aria-hidden className="size-3.5" />@{normalizedUsername}{' '}
                  {bn ? 'ব্যবহারযোগ্য' : 'is available'}
                </p>
              ) : usernameState === 'taken' ? (
                <p className="inline-flex items-center gap-1 text-caption text-danger">
                  <X aria-hidden className="size-3.5" />@{normalizedUsername}{' '}
                  {bn ? 'ইতিমধ্যেই নেওয়া হয়েছে' : 'is already taken'}
                </p>
              ) : usernameState === 'invalid' ? (
                <p className="text-caption text-danger">
                  {bn
                    ? '৩–৩০ অক্ষর: ছোট হাতের অক্ষর, সংখ্যা, ডট, আন্ডারস্কোর বা হাইফেন।'
                    : '3–30 chars: lowercase letters, numbers, dots, underscores, or hyphens.'}
                </p>
              ) : usernameState === 'checking' ? (
                <p className="text-caption text-muted">
                  {bn ? 'যাচাই করা হচ্ছে...' : 'Checking availability...'}
                </p>
              ) : null}
            </div>
          </Field>

          <Field label={bn ? 'ইমেইল' : 'Email'} htmlFor="signup-email">
            <Input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
            />
          </Field>

          <Field
            label={bn ? 'পাসওয়ার্ড' : 'Password'}
            htmlFor="signup-password"
            hint={
              bn
                ? `কমপক্ষে ${PASSWORD_MIN_LENGTH} অক্ষর।`
                : `At least ${PASSWORD_MIN_LENGTH} characters.`
            }
          >
            <div className="relative">
              <Input
                id="signup-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
                className="pr-20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-0 top-1/2 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-md px-3 text-caption font-medium text-muted hover:text-fg"
              >
                {showPassword ? (bn ? 'লুকান' : 'Hide') : bn ? 'দেখুন' : 'Show'}
              </button>
            </div>
          </Field>

          <Field
            label={bn ? 'ফোন নম্বর (ঐচ্ছিক)' : 'Phone number (optional)'}
            htmlFor="signup-phone"
            hint={
              bn
                ? 'যেকোনো আন্তর্জাতিক নম্বর ব্যবহার করা যাবে।'
                : 'Optional — international numbers supported.'
            }
          >
            <Input
              id="signup-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="+880 1700 000000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={busy}
            />
          </Field>

          <Button
            type="submit"
            pending={busy || nav.pending}
            disabled={usernameState === 'taken'}
            className="w-full"
          >
            <UserPlus aria-hidden className="size-4" />
            {busy
              ? bn
                ? 'অ্যাকাউন্ট তৈরি হচ্ছে...'
                : 'Creating account...'
              : bn
                ? 'অ্যাকাউন্ট তৈরি করুন'
                : 'Create account'}
          </Button>
        </form>
      )}

      {!compact && accounts.length > 0 ? (
        <details className="rounded-2xl border border-line bg-surface-alt/60 p-3.5 text-body-sm">
          <summary className="cursor-pointer select-none font-semibold text-fg flex items-center gap-2">
            <LockKeyhole aria-hidden className="size-4 text-primary" />
            {bn ? 'লোকাল ডেমো অ্যাকাউন্ট (ডেভেলপমেন্ট)' : 'Local Demo Personas (dev only)'}
          </summary>
          <p className="mt-2 text-caption text-muted">
            {bn
              ? 'দ্রুত ভূমিকা পরিবর্তনের জন্য লোকাল ডেমো তালিকা, অথবা উপরে পাসওয়ার্ড (Coastline123!) দিয়ে সাইন ইন করুন।'
              : 'Quick role switcher for local testing, or sign in above with @username and password Coastline123!.'}
          </p>
          <ul className="mt-3 grid gap-2">
            {accounts.map((account) => (
              <li key={account.id}>
                <button
                  type="button"
                  onClick={() => {
                    switchAccount(account, sanitizeNextPath(nextPath) ?? undefined);
                  }}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-1.5 text-left hover:bg-surface-alt"
                >
                  <Avatar name={account.name} className="size-8" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-label">{account.name}</span>
                    <span className="block truncate text-caption text-muted">
                      @{account.username} · {account.role}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
