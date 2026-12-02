'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, ExternalLink, Search, Trash2, UserPlus } from '@/components/ui/icons';
import type {
  AdminProviderDetailDto,
  AdminProviderSummaryDto,
  AdminUserDto,
  ListingType,
  ProviderDecisionAction,
  ProviderMemberRole,
  ProviderStatus,
} from '@coastline/api-contracts';
import { PROVIDER_STATUSES } from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { StatusBadge } from '@/components/ui/badge';
import { Button, IconButton } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Card } from '@/components/ui/display';
import { Field, Input, Select, TextArea } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';

const ALL_SERVICE_TYPES: ListingType[] = [
  'STAY',
  'DINING',
  'SUNBED',
  'BOAT',
  'TOUR',
  'ACTIVITY',
  'RIDE',
  'TICKET',
  'PHOTOGRAPHER',
  'GUIDE',
  'FACILITY',
];

function providerTone(status: ProviderStatus) {
  switch (status) {
    case 'APPROVED':
      return 'success' as const;
    case 'APPLIED':
      return 'info' as const;
    case 'CHANGES_REQUESTED':
      return 'warn' as const;
    case 'REJECTED':
    case 'SUSPENDED':
      return 'danger' as const;
  }
}

export function AdminProvidersClient({
  initialProviders,
}: {
  initialProviders: AdminProviderSummaryDto[];
}) {
  const [statusFilter, setStatusFilter] = useState<ProviderStatus | 'ALL'>('ALL');
  const [query, setQuery] = useState('');

  const filtered = initialProviders.filter((p) => {
    if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    if (query.trim()) {
      const hay = `${p.name} ${p.publicId} ${p.destinationName} ${p.email ?? ''}`.toLowerCase();
      if (!hay.includes(query.trim().toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <ChipRow label="Provider status">
          <Chip selected={statusFilter === 'ALL'} onClick={() => setStatusFilter('ALL')}>
            All ({initialProviders.length})
          </Chip>
          {PROVIDER_STATUSES.map((st) => (
            <Chip key={st} selected={statusFilter === st} onClick={() => setStatusFilter(st)}>
              {st.replace(/_/g, ' ')} ({initialProviders.filter((p) => p.status === st).length})
            </Chip>
          ))}
        </ChipRow>
        <div className="relative w-full md:w-72">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search business, ID, email..."
            className="pl-9"
            aria-label="Filter providers"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No providers match" body="Try switching the status filter." />
      ) : (
        <Card as="div" className="divide-y divide-line">
          {filtered.map((p) => (
            <Link
              key={p.id}
              href={`/admin/providers/${p.id}`}
              className="flex flex-col gap-2 p-4 hover:bg-surface-alt md:flex-row md:items-center"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-title-sm">{p.name}</span>
                  <StatusBadge tone={providerTone(p.status)} label={p.status.replace(/_/g, ' ')} />
                  <span className="font-mono text-caption text-muted">{p.publicId}</span>
                </div>
                <p className="text-body-sm text-muted">
                  {p.destinationName} · {p.listingCount} listings · {p.memberCount} members
                  {p.serviceTypes.length > 0
                    ? ` · ${p.serviceTypes.map((st) => st.listingType).join(', ')}`
                    : ''}
                </p>
                {p.reviewNote ? (
                  <p className="text-caption text-warn">Note: {p.reviewNote}</p>
                ) : null}
              </div>
              <ChevronRight aria-hidden className="hidden size-5 text-muted md:block" />
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}

export function AdminProviderDetailClient({
  initialProvider,
  users,
}: {
  initialProvider: AdminProviderDetailDto;
  users: AdminUserDto[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [provider, setProvider] = useState(initialProvider);
  const [decisionAction, setDecisionAction] = useState<ProviderDecisionAction | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  // Add member state
  const [memberUserId, setMemberUserId] = useState(users[0]?.id ?? '');
  const [memberRole, setMemberRole] = useState<ProviderMemberRole>('STAFF');

  async function runDecision(action: ProviderDecisionAction, note?: string) {
    setBusy(true);
    try {
      const updated = await clientApi<AdminProviderDetailDto>(
        `/admin/providers/${encodeURIComponent(provider.id)}/decision`,
        {
          method: 'POST',
          body: JSON.stringify({ action, reason: note?.trim() || undefined }),
        },
      );
      setProvider(updated);
      setDecisionAction(null);
      setReason('');
      toast.push(`Provider status updated to ${updated.status}.`, 'success');
      router.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not update provider status.',
        'danger',
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleServiceType(listingType: ListingType) {
    const existing = provider.serviceTypes.find((st) => st.listingType === listingType);
    const nextStatus: ProviderStatus =
      existing?.status === 'APPROVED' ? 'SUSPENDED' : 'APPROVED';
    try {
      const updated = await clientApi<AdminProviderDetailDto>(
        `/admin/providers/${encodeURIComponent(provider.id)}/service-types`,
        {
          method: 'POST',
          body: JSON.stringify({ listingType, status: nextStatus }),
        },
      );
      setProvider(updated);
      toast.push(`${listingType}: ${nextStatus}.`, 'success');
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not update service type.',
        'danger',
      );
    }
  }

  async function addMember() {
    if (!memberUserId) return;
    setBusy(true);
    try {
      const updated = await clientApi<AdminProviderDetailDto>(
        `/admin/providers/${encodeURIComponent(provider.id)}/members`,
        {
          method: 'POST',
          body: JSON.stringify({ userId: memberUserId, role: memberRole }),
        },
      );
      setProvider(updated);
      toast.push('Member assigned.', 'success');
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not assign member.',
        'danger',
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(userId: string) {
    try {
      const updated = await clientApi<AdminProviderDetailDto>(
        `/admin/providers/${encodeURIComponent(provider.id)}/members/${encodeURIComponent(userId)}`,
        { method: 'DELETE' },
      );
      setProvider(updated);
      toast.push('Member removed.', 'success');
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not remove member.',
        'danger',
      );
    }
  }

  return (
    <div className="space-y-6">
      <Card className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={providerTone(provider.status)}
              label={provider.status.replace(/_/g, ' ')}
            />
            <span className="font-mono text-caption text-muted">{provider.publicId}</span>
            <span className="text-caption text-muted">{provider.destinationName}</span>
          </div>
          <p className="text-body-sm text-muted">
            {provider.phone ?? 'No phone'} · {provider.email ?? 'No email'} · Payout label:{' '}
            {provider.payoutMethodLabel ?? 'Not set'}
          </p>
          {provider.about ? <p className="text-body-sm text-fg">{provider.about}</p> : null}
          {provider.reviewNote ? (
            <Notice tone="warn" className="mt-2">
              Last decision note: {provider.reviewNote}
            </Notice>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {provider.status !== 'APPROVED' && provider.status !== 'SUSPENDED' ? (
            <Button loading={busy} onClick={() => void runDecision('approve')}>
              Approve provider
            </Button>
          ) : null}
          {provider.status === 'SUSPENDED' ? (
            <Button loading={busy} onClick={() => void runDecision('reinstate')}>
              Reinstate
            </Button>
          ) : null}
          {provider.status === 'APPROVED' ? (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => setDecisionAction('suspend')}
            >
              Suspend
            </Button>
          ) : null}
          {provider.status === 'APPLIED' ? (
            <>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => setDecisionAction('request-changes')}
              >
                Request changes
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => setDecisionAction('reject')}
              >
                Reject
              </Button>
            </>
          ) : null}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3 p-5">
          <h2 className="text-title">Approved service types</h2>
          <p className="text-body-sm text-muted">
            Providers may publish listings only for approved service types. Toggle to grant or
            revoke.
          </p>
          <div className="flex flex-wrap gap-2">
            {ALL_SERVICE_TYPES.map((t) => {
              const st = provider.serviceTypes.find((entry) => entry.listingType === t);
              const approved = st?.status === 'APPROVED';
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => void toggleServiceType(t)}
                  className={
                    approved
                      ? 'rounded-full border border-primary bg-primary-soft px-3 py-1.5 text-caption font-semibold text-primary'
                      : 'rounded-full border border-line bg-surface-alt px-3 py-1.5 text-caption text-muted hover:text-fg'
                  }
                >
                  {t} {st ? `(${st.status})` : ''}
                </button>
              );
            })}
          </div>
          {provider.documentMediaIds.length > 0 ? (
            <div className="pt-3 border-t border-line">
              <p className="mb-2 text-label">Private verification documents</p>
              <div className="flex flex-wrap gap-2">
                {provider.documentMediaIds.map((mediaId, i) => (
                  <a
                    key={mediaId}
                    href={`/api/v1/media/${mediaId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-sm border border-line px-3 py-1.5 text-caption text-primary hover:bg-surface-alt"
                  >
                    Document #{i + 1} <ExternalLink aria-hidden className="size-3.5" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="text-title">Members (`OWNER` / `STAFF`)</h2>
          <div className="divide-y divide-line">
            {provider.members.length === 0 ? (
              <p className="py-2 text-body-sm text-muted">No members assigned yet.</p>
            ) : (
              provider.members.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="text-label">
                      {m.name}{' '}
                      <span className="rounded-sm bg-primary-soft px-1.5 py-0.5 text-caption text-primary">
                        {m.role}
                      </span>
                    </p>
                    <p className="text-caption text-muted">{m.email ?? m.userId}</p>
                  </div>
                  <IconButton
                    label={`Remove ${m.name}`}
                    onClick={() => void removeMember(m.userId)}
                  >
                    <Trash2 aria-hidden className="size-4 text-danger" />
                  </IconButton>
                </div>
              ))
            )}
          </div>
          <div className="grid gap-2 border-t border-line pt-3 sm:grid-cols-[1fr_110px_auto]">
            <Select
              aria-label="Select user"
              value={memberUserId}
              onChange={(e) => setMemberUserId(e.target.value)}
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </Select>
            <Select
              aria-label="Member role"
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value as ProviderMemberRole)}
            >
              <option value="OWNER">OWNER</option>
              <option value="STAFF">STAFF</option>
            </Select>
            <Button size="sm" loading={busy} onClick={() => void addMember()}>
              <UserPlus aria-hidden className="size-4" /> Assign
            </Button>
          </div>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-title">Listings ({provider.listings.length})</h2>
        {provider.listings.length === 0 ? (
          <EmptyState title="No listings yet" body="This provider has not created listings yet." />
        ) : (
          <Card as="div" className="divide-y divide-line">
            {provider.listings.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div>
                  <p className="text-label">{l.title}</p>
                  <p className="text-caption text-muted">
                    {l.type} · {l.status} · {l.destinationName}
                  </p>
                </div>
                <Link href="/admin/listings" className="text-label text-primary">
                  Open in review queue →
                </Link>
              </div>
            ))}
          </Card>
        )}
      </section>

      <Sheet
        open={Boolean(decisionAction)}
        onClose={() => setDecisionAction(null)}
        title={`Confirm: ${decisionAction?.replace(/-/g, ' ') ?? ''}`}
        footer={
          <Button
            size="lg"
            block
            variant="danger"
            loading={busy}
            onClick={() => decisionAction && void runDecision(decisionAction, reason)}
          >
            Confirm decision
          </Button>
        }
      >
        <Field label="Reason (recorded in audit log and shown to provider)" htmlFor="prv-reason">
          <TextArea
            id="prv-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="State what needs to be updated or why this action is taken."
          />
        </Field>
      </Sheet>
    </div>
  );
}
