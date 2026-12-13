'use client';

import { useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import type { SessionUser } from '@coastline/api-contracts';
import { PASSWORD_MIN_LENGTH } from '@coastline/api-contracts';
import { ApiError } from '@/lib/api';
import { changeAccountPassword, logoutAllSessions, updateAccountProfile } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { LockKeyhole, TriangleAlert } from '@/components/ui/icons';
import { useToast } from '@/components/ui/toast';
import { clearTickets } from '@/lib/offline-tickets';
import { useSignOut } from '@/components/patterns/session';

export function AccountSettingsClient({ user }: { user: SessionUser }) {
  const nav = useNavigate();
  const toast = useToast();
  const signOut = useSignOut();

  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email ?? '');
  const [phone, setPhone] = useState(user.phone ?? '');
  const [profileBusy, setProfileBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [signOutBusy, setSignOutBusy] = useState(false);

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) {
      toast.push('Name must be at least 2 characters.', 'danger');
      return;
    }
    setProfileBusy(true);
    try {
      await updateAccountProfile({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() ? phone.trim() : null,
      });
      toast.push('Profile details updated.', 'success');
      nav.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not update profile.',
        'danger',
      );
    } finally {
      setProfileBusy(false);
    }
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      toast.push(`New password must be at least ${PASSWORD_MIN_LENGTH} characters.`, 'danger');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.push('New passwords do not match.', 'danger');
      return;
    }
    setPasswordBusy(true);
    try {
      await changeAccountPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.push('Password updated. Other sessions were signed out.', 'success');
      nav.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not change password.',
        'danger',
      );
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleLogoutAll() {
    setSignOutBusy(true);
    try {
      await logoutAllSessions();
      clearTickets();
      toast.push('Signed out from all devices.', 'success');
      nav.push('/');
      nav.refresh();
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Could not sign out.', 'danger');
    } finally {
      setSignOutBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {user.mustChangePassword ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-body-sm text-fg"
        >
          <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />
          <div>
            <p className="font-bold">Temporary password active</p>
            <p className="text-muted">
              An administrator reset your password. Please set a new private password below.
            </p>
          </div>
        </div>
      ) : null}

      <section
        aria-labelledby="profile-edit-title"
        className="bg-surface shadow-1 ring-1 ring-line rounded-3xl p-6"
      >
        <h2 id="profile-edit-title" className="mb-4 text-base font-bold text-fg">
          Account Details
        </h2>
        <form onSubmit={(e) => void saveProfile(e)} className="space-y-4">
          <Field
            label="Username"
            htmlFor="acct-username"
            hint="Your @username is permanent and used by support and admins."
          >
            <Input id="acct-username" value={`@${user.username}`} disabled />
          </Field>
          <Field label="Full name" htmlFor="acct-name">
            <Input
              id="acct-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={profileBusy}
            />
          </Field>
          <Field label="Email" htmlFor="acct-email">
            <Input
              id="acct-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={profileBusy}
            />
          </Field>
          <Field
            label="Phone (optional)"
            htmlFor="acct-phone"
            hint="International format supported; leave blank to remove."
          >
            <Input
              id="acct-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={profileBusy}
            />
          </Field>
          <Button type="submit" pending={profileBusy || nav.pending}>
            {profileBusy ? 'Saving...' : 'Save changes'}
          </Button>
        </form>
      </section>

      <section
        aria-labelledby="password-title"
        className="bg-surface shadow-1 ring-1 ring-line rounded-3xl p-6"
      >
        <h2
          id="password-title"
          className="mb-4 flex items-center gap-2 text-base font-bold text-fg"
        >
          <LockKeyhole aria-hidden className="size-4 text-primary" />
          Change Password
        </h2>
        <form onSubmit={(e) => void savePassword(e)} className="space-y-4">
          <Field label="Current password" htmlFor="pw-current">
            <Input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={passwordBusy}
            />
          </Field>
          <Field
            label="New password"
            htmlFor="pw-new"
            hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          >
            <Input
              id="pw-new"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={passwordBusy}
            />
          </Field>
          <Field label="Confirm new password" htmlFor="pw-confirm">
            <Input
              id="pw-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={passwordBusy}
            />
          </Field>
          <Button type="submit" variant="secondary" pending={passwordBusy || nav.pending}>
            {passwordBusy ? 'Updating...' : 'Update password'}
          </Button>
        </form>
      </section>

      <section
        aria-labelledby="sessions-title"
        className="bg-surface shadow-1 ring-1 ring-line rounded-3xl p-6"
      >
        <h2 id="sessions-title" className="text-base font-bold text-fg">
          Sessions
        </h2>
        <p className="mt-1 text-xs text-muted">
          Sign out of this browser or revoke all active sessions across devices.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            type="button"
            variant="secondary"
            disabled={signOutBusy}
            onClick={() => void signOut()}
          >
            Sign out
          </Button>
          <Button
            type="button"
            variant="ghost"
            pending={signOutBusy || nav.pending}
            onClick={() => void handleLogoutAll()}
          >
            Sign out all devices
          </Button>
        </div>
      </section>
    </div>
  );
}
