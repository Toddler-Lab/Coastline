'use client';

import { useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { LockKeyhole, Plus, Search, X } from '@/components/ui/icons';
import type {
  AdminDestinationDto,
  AdminResetPasswordResponse,
  AdminUserDto,
  AuditEventPageDto,
  PlatformSettingDto,
  Role,
} from '@coastline/api-contracts';
import { ROLES } from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input, Select } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';

/* -------------------------------------------------------------------------- */
/* Admin Users & Role Scopes                                                  */
/* -------------------------------------------------------------------------- */

export function AdminUsersClient({
  initialUsers,
  destinations,
}: {
  initialUsers: AdminUserDto[];
  destinations: AdminDestinationDto[];
}) {
  const nav = useNavigate();
  const toast = useToast();
  const [users, setUsers] = useState(initialUsers);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | 'ALL'>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedDestByUser, setSelectedDestByUser] = useState<Record<string, string>>({});
  const [resetResult, setResetResult] = useState<AdminResetPasswordResponse | null>(null);

  const filtered = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (query.trim()) {
      const hay = `${u.name} ${u.username} ${u.email ?? ''} ${u.role}`.toLowerCase();
      if (!hay.includes(query.trim().toLowerCase())) return false;
    }
    return true;
  });

  async function changeRole(userId: string, role: Role) {
    setBusyId(userId);
    try {
      const updated = await clientApi<AdminUserDto>(
        `/admin/users/${encodeURIComponent(userId)}/role`,
        { method: 'PATCH', body: JSON.stringify({ role }) },
      );
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      toast.push(`${updated.name} role set to ${role}.`, 'success');
      nav.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not change user role.',
        'danger',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(user: AdminUserDto) {
    setBusyId(user.id);
    try {
      const updated = await clientApi<AdminUserDto>(
        `/admin/users/${encodeURIComponent(user.id)}/status`,
        { method: 'PATCH', body: JSON.stringify({ isActive: !user.isActive }) },
      );
      setUsers((prev) => prev.map((u) => (u.id === user.id ? updated : u)));
      toast.push(
        updated.isActive ? `${updated.name} activated.` : `${updated.name} deactivated.`,
        'success',
      );
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not update status.',
        'danger',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function addDeskScope(userId: string) {
    const destId = selectedDestByUser[userId] || destinations[0]?.id;
    if (!destId) return;
    setBusyId(userId);
    try {
      const updated = await clientApi<AdminUserDto>('/admin/desk-assignments', {
        method: 'POST',
        body: JSON.stringify({ userId, destinationId: destId }),
      });
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      toast.push('Desk destination assigned.', 'success');
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not assign desk destination.',
        'danger',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function removeDeskScope(userId: string, assignmentId: string) {
    setBusyId(userId);
    try {
      await clientApi(`/admin/desk-assignments/${encodeURIComponent(assignmentId)}`, {
        method: 'DELETE',
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? { ...u, deskAssignments: u.deskAssignments.filter((d) => d.id !== assignmentId) }
            : u,
        ),
      );
      toast.push('Desk destination removed.', 'success');
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not remove assignment.',
        'danger',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function resetPassword(user: AdminUserDto) {
    setBusyId(user.id);
    try {
      const res = await clientApi<AdminResetPasswordResponse>(
        `/admin/users/${encodeURIComponent(user.id)}/reset-password`,
        { method: 'POST' },
      );
      setResetResult(res);
      toast.push(`Temporary password issued for @${res.username}.`, 'success');
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not reset password.',
        'danger',
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {resetResult ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary-soft px-4 py-3 text-body-sm"
        >
          <div>
            <p className="font-semibold text-fg">
              One-time temporary password for @{resetResult.username}
            </p>
            <p className="mt-0.5 text-muted">
              Share this once with the user; their active sessions have been signed out:{' '}
              <code className="rounded bg-surface px-2 py-0.5 font-mono font-bold text-fg">
                {resetResult.temporaryPassword}
              </code>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void navigator.clipboard?.writeText(resetResult.temporaryPassword);
                toast.push('Temporary password copied.', 'success');
              }}
            >
              Copy
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setResetResult(null)}>
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={roleFilter === 'ALL' ? 'primary' : 'secondary'}
            onClick={() => setRoleFilter('ALL')}
          >
            All ({users.length})
          </Button>
          {ROLES.map((r) => (
            <Button
              key={r}
              size="sm"
              variant={roleFilter === r ? 'primary' : 'secondary'}
              onClick={() => setRoleFilter(r)}
            >
              {r} ({users.filter((u) => u.role === r).length})
            </Button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, @username, or email..."
            className="pl-9"
            aria-label="Search users"
          />
        </div>
      </div>

      <Card as="div" className="divide-y divide-line">
        {filtered.map((user) => {
          const busy = busyId === user.id;
          return (
            <div key={user.id} className="space-y-3 p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-title-sm">{user.name}</span>
                    <span className="rounded-full bg-surface-alt px-2 py-0.5 font-mono text-caption text-muted">
                      @{user.username}
                    </span>
                    <StatusBadge
                      tone={user.isActive ? 'success' : 'danger'}
                      label={user.isActive ? 'Active' : 'Disabled'}
                    />
                  </div>
                  <p className="text-body-sm text-muted">
                    {user.email ?? user.id}
                    {user.phone ? ` · ${user.phone}` : ''}
                  </p>
                  {user.providerMemberships.length > 0 ? (
                    <p className="mt-1 text-caption text-muted">
                      Providers:{' '}
                      {user.providerMemberships
                        .map((m) => `${m.providerName} (${m.role})`)
                        .join(', ')}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    aria-label={`Role for ${user.name}`}
                    value={user.role}
                    disabled={busy}
                    onChange={(e) => void changeRole(user.id, e.target.value as Role)}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    variant="secondary"
                    pending={busy || nav.pending}
                    onClick={() => void toggleActive(user)}
                  >
                    {user.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void resetPassword(user)}
                  >
                    <LockKeyhole aria-hidden className="size-3.5" />
                    Reset password
                  </Button>
                </div>
              </div>

              {user.role === 'DESK' || user.deskAssignments.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 rounded-sm bg-surface-alt p-2.5 text-caption">
                  <span className="font-semibold text-muted">Desk destinations:</span>
                  {user.deskAssignments.map((da) => (
                    <span
                      key={da.id}
                      className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary-soft px-2.5 py-0.5 text-primary"
                    >
                      {da.destinationName}
                      <button
                        type="button"
                        aria-label={`Remove ${da.destinationName} from ${user.name}`}
                        onClick={() => void removeDeskScope(user.id, da.id)}
                        className="hover:text-fg"
                      >
                        <X aria-hidden className="size-3.5" />
                      </button>
                    </span>
                  ))}
                  <div className="ml-auto flex items-center gap-1.5">
                    <Select
                      aria-label={`Add desk destination for ${user.name}`}
                      value={selectedDestByUser[user.id] ?? destinations[0]?.id ?? ''}
                      onChange={(e) =>
                        setSelectedDestByUser((prev) => ({ ...prev, [user.id]: e.target.value }))
                      }
                    >
                      {destinations.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </Select>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void addDeskScope(user.id)}
                    >
                      <Plus aria-hidden className="size-3.5" /> Assign
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Admin Platform Settings                                                    */
/* -------------------------------------------------------------------------- */

const SETTING_LABELS: Record<string, string> = {
  default_commission_bps: 'Default platform commission (basis points, 1000 = 10%)',
  photo_deposit_percent: 'Accepted bid deposit percentage (%)',
  booking_hold_minutes: 'Checkout inventory hold duration (minutes)',
  complaint_ack_hours: 'Desk complaint acknowledgement target (hours)',
  lost_found_hold_days: 'Lost & found holding period before expiry (days)',
};

export function AdminSettingsClient({
  initialSettings,
}: {
  initialSettings: PlatformSettingDto[];
}) {
  const nav = useNavigate();
  const toast = useToast();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialSettings.map((s) => [s.key, String(s.value ?? '')])),
  );
  const [saving, setSaving] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = initialSettings.map((s) => {
        const raw = values[s.key] ?? '';
        const num = Number(raw);
        return {
          key: s.key,
          value: Number.isFinite(num) && raw.trim() !== '' ? num : raw,
        };
      });
      await clientApi<PlatformSettingDto[]>('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ settings: payload }),
      });
      toast.push('Platform settings saved and recorded in audit log.', 'success');
      nav.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not save settings.',
        'danger',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="max-w-2xl space-y-4">
      <Card className="space-y-4 p-5">
        {initialSettings.map((setting) => (
          <Field
            key={setting.key}
            label={SETTING_LABELS[setting.key] ?? setting.key}
            htmlFor={`set-${setting.key}`}
            hint={
              setting.description
                ? `${setting.description}${setting.updatedByName ? ` · Last updated by ${setting.updatedByName}` : ''}`
                : undefined
            }
          >
            <Input
              id={`set-${setting.key}`}
              inputMode="numeric"
              value={values[setting.key] ?? ''}
              onChange={(e) => setValues((prev) => ({ ...prev, [setting.key]: e.target.value }))}
            />
          </Field>
        ))}
        <Button type="submit" size="lg" pending={saving || nav.pending}>
          Save platform settings
        </Button>
      </Card>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Admin Append-Only Audit Log Explorer                                       */
/* -------------------------------------------------------------------------- */

export function AdminAuditClient({ initialPage }: { initialPage: AuditEventPageDto }) {
  const [items, setItems] = useState(initialPage.items);
  const [nextCursor, setNextCursor] = useState(initialPage.nextCursor);
  const [q, setQ] = useState('');
  const [entityType, setEntityType] = useState('');
  const [loading, setLoading] = useState(false);

  async function search(reset: boolean) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (entityType) params.set('entityType', entityType);
      if (!reset && nextCursor) params.set('cursor', nextCursor);
      const page = await clientApi<AuditEventPageDto>(`/admin/audit-events?${params.toString()}`);
      setItems((prev) => (reset ? page.items : [...prev, ...page.items]));
      setNextCursor(page.nextCursor);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void search(true);
        }}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search action, actor name, entity ID..."
          className="flex-1"
          aria-label="Search audit events"
        />
        <Select
          aria-label="Entity type"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="sm:w-48"
        >
          <option value="">All entities</option>
          <option value="Destination">Destination</option>
          <option value="Spot">Spot</option>
          <option value="SpotAlert">SpotAlert</option>
          <option value="Provider">Provider</option>
          <option value="Listing">Listing</option>
          <option value="ListingRevision">ListingRevision</option>
          <option value="User">User</option>
          <option value="Setting">Setting</option>
          <option value="OfferingBooking">OfferingBooking</option>
          <option value="order">Order</option>
          <option value="PhotoJob">PhotoJob</option>
        </Select>
        <Button type="submit" loading={loading}>
          Filter
        </Button>
      </form>

      {items.length === 0 ? (
        <EmptyState title="No audit events match" body="Try broadening your filter." />
      ) : (
        <Card as="div" className="divide-y divide-line">
          {items.map((ev) => (
            <div key={ev.id} className="space-y-1.5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-sm bg-primary-soft px-2 py-0.5 font-mono text-caption font-semibold text-primary">
                    {ev.action}
                  </span>
                  <span className="text-body-sm font-semibold">{ev.entityType}</span>
                  <span className="font-mono text-caption text-muted">{ev.entityId}</span>
                </div>
                <span className="tabular text-caption text-muted">
                  {formatDateTime(ev.createdAt)}
                </span>
              </div>
              <p className="text-caption text-muted">
                Actor: <span className="text-fg">{ev.actor?.name ?? 'System'}</span>
                {ev.requestId ? ` · Request ${ev.requestId}` : ''}
              </p>
              {ev.details ? (
                <details className="pt-1">
                  <summary className="cursor-pointer text-caption text-primary">
                    Inspect payload
                  </summary>
                  <pre className="mt-1.5 overflow-x-auto rounded-sm bg-surface-alt p-2.5 font-mono text-caption text-muted">
                    {JSON.stringify(ev.details, null, 2)}
                  </pre>
                </details>
              ) : null}
            </div>
          ))}
        </Card>
      )}

      {nextCursor ? (
        <div className="flex justify-center">
          <Button variant="secondary" loading={loading} onClick={() => void search(false)}>
            Load older events
          </Button>
        </div>
      ) : null}
    </div>
  );
}
