'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Search, X } from '@/components/ui/icons';
import type {
  ListingDecisionAction,
  ListingRevisionDto,
  ListingStatus,
  PortalListingDetailDto,
  PortalListingSummaryDto,
} from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { formatDateTime, formatMoney } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Card } from '@/components/ui/display';
import { Field, Input, TextArea } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/feedback-states';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { ApprovalDiff } from './approval-diff';

const LISTING_STATUSES: ListingStatus[] = [
  'PENDING_REVIEW',
  'ACTIVE',
  'CHANGES_REQUESTED',
  'SUSPENDED',
  'DRAFT',
  'REJECTED',
  'ARCHIVED',
];

function listingTone(status: ListingStatus) {
  if (status === 'ACTIVE') return 'success' as const;
  if (status === 'PENDING_REVIEW') return 'info' as const;
  if (status === 'CHANGES_REQUESTED' || status === 'DRAFT') return 'warn' as const;
  if (status === 'REJECTED' || status === 'SUSPENDED') return 'danger' as const;
  return 'neutral' as const;
}

export function AdminListingsClient({
  initialListings,
  initialRevisions,
}: {
  initialListings: PortalListingSummaryDto[];
  initialRevisions: ListingRevisionDto[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<'listings' | 'revisions'>(
    initialRevisions.some((r) => r.status === 'PENDING') ? 'revisions' : 'listings',
  );
  const [listings, setListings] = useState(initialListings);
  const [revisions, setRevisions] = useState(initialRevisions);
  const [statusFilter, setStatusFilter] = useState<ListingStatus | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Reason modal for negative listing/revision decisions
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'listing'; id: string; title: string; action: ListingDecisionAction }
    | { kind: 'revision'; id: string; title: string }
    | null
  >(null);
  const [reason, setReason] = useState('');

  const filteredListings = listings.filter((l) => {
    if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
    if (query.trim()) {
      const hay = `${l.title} ${l.publicId} ${l.providerName} ${l.destinationName} ${l.type}`.toLowerCase();
      if (!hay.includes(query.trim().toLowerCase())) return false;
    }
    return true;
  });

  const pendingRevCount = revisions.filter((r) => r.status === 'PENDING').length;

  async function decideListing(id: string, action: ListingDecisionAction, note?: string) {
    setBusyId(id);
    try {
      const updated = await clientApi<PortalListingDetailDto>(
        `/admin/listings/${encodeURIComponent(id)}/decision`,
        {
          method: 'POST',
          body: JSON.stringify({ action, reason: note?.trim() || undefined }),
        },
      );
      setListings((prev) =>
        prev.map((l) =>
          l.id === id ? { ...l, status: updated.status, statusReason: updated.statusReason } : l,
        ),
      );
      setPendingAction(null);
      setReason('');
      toast.push(`Listing marked ${updated.status}.`, 'success');
      router.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not update listing.',
        'danger',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function decideRevision(id: string, action: 'approve' | 'reject', note?: string) {
    setBusyId(id);
    try {
      const updated = await clientApi<ListingRevisionDto>(
        `/admin/revisions/${encodeURIComponent(id)}/decision`,
        {
          method: 'POST',
          body: JSON.stringify({ action, reason: note?.trim() || undefined }),
        },
      );
      setRevisions((prev) => prev.map((r) => (r.id === id ? updated : r)));
      setListings((prev) =>
        prev.map((l) =>
          l.id === updated.listingId
            ? {
                ...l,
                hasPendingRevision: false,
                ...(action === 'approve' && typeof updated.payload.title === 'string'
                  ? { title: updated.payload.title }
                  : {}),
              }
            : l,
        ),
      );
      setPendingAction(null);
      setReason('');
      toast.push(
        action === 'approve'
          ? 'Revision approved and applied to live listing.'
          : 'Revision rejected.',
        'success',
      );
      router.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not review revision.',
        'danger',
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        <Button
          size="sm"
          variant={tab === 'listings' ? 'primary' : 'secondary'}
          onClick={() => setTab('listings')}
        >
          All Listings ({listings.length})
        </Button>
        <Button
          size="sm"
          variant={tab === 'revisions' ? 'primary' : 'secondary'}
          onClick={() => setTab('revisions')}
        >
          Revision Diff Queue ({pendingRevCount} pending)
        </Button>
      </div>

      {tab === 'listings' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <ChipRow label="Listing status">
              <Chip selected={statusFilter === 'ALL'} onClick={() => setStatusFilter('ALL')}>
                All ({listings.length})
              </Chip>
              {LISTING_STATUSES.map((st) => (
                <Chip key={st} selected={statusFilter === st} onClick={() => setStatusFilter(st)}>
                  {st.replace(/_/g, ' ')} ({listings.filter((l) => l.status === st).length})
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
                placeholder="Search listing, provider, type..."
                className="pl-9"
                aria-label="Search listings"
              />
            </div>
          </div>

          {filteredListings.length === 0 ? (
            <EmptyState title="No listings match" body="Adjust your status filter or search." />
          ) : (
            <Card as="div" className="divide-y divide-line">
              {filteredListings.map((l) => {
                const busy = busyId === l.id;
                return (
                  <div
                    key={l.id}
                    className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-sm bg-surface-alt px-2 py-0.5 text-caption font-semibold text-primary">
                          {l.type}
                        </span>
                        <StatusBadge
                          tone={listingTone(l.status)}
                          label={l.status.replace(/_/g, ' ')}
                        />
                        {l.hasPendingRevision ? (
                          <StatusBadge tone="info" label="Pending revision" />
                        ) : null}
                        <span className="font-mono text-caption text-muted">{l.publicId}</span>
                      </div>
                      <p className="text-title-sm">{l.title}</p>
                      <p className="text-body-sm text-muted">
                        {l.providerName} ({l.providerStatus}) · {l.destinationName}
                        {l.spotName ? ` · ${l.spotName}` : ''} · From{' '}
                        <span className="tabular font-semibold text-fg">
                          {formatMoney(l.fromPriceMinor, l.currency)}
                        </span>
                      </p>
                      {l.statusReason ? (
                        <p className="text-caption text-warn">Note: {l.statusReason}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(l.status === 'PENDING_REVIEW' ||
                        l.status === 'CHANGES_REQUESTED' ||
                        l.status === 'DRAFT') ? (
                        <>
                          <Button
                            size="sm"
                            loading={busy}
                            onClick={() => void decideListing(l.id, 'approve')}
                          >
                            <Check aria-hidden className="size-4" /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() =>
                              setPendingAction({
                                kind: 'listing',
                                id: l.id,
                                title: l.title,
                                action: 'request-changes',
                              })
                            }
                          >
                            Request changes
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={busy}
                            onClick={() =>
                              setPendingAction({
                                kind: 'listing',
                                id: l.id,
                                title: l.title,
                                action: 'reject',
                              })
                            }
                          >
                            Reject
                          </Button>
                        </>
                      ) : null}
                      {l.status === 'ACTIVE' ? (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={busy}
                          onClick={() =>
                            setPendingAction({
                              kind: 'listing',
                              id: l.id,
                              title: l.title,
                              action: 'suspend',
                            })
                          }
                        >
                          Suspend
                        </Button>
                      ) : null}
                      {l.status === 'SUSPENDED' ? (
                        <Button
                          size="sm"
                          loading={busy}
                          onClick={() => void decideListing(l.id, 'reinstate')}
                        >
                          Reinstate
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </Card>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {revisions.length === 0 ? (
            <EmptyState
              title="No revisions submitted"
              body="Material edits submitted by providers for active listings appear here with side-by-side diffs."
            />
          ) : (
            revisions.map((rev) => {
              const busy = busyId === rev.id;
              return (
                <Card key={rev.id} className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-title-sm">{rev.listingTitle}</span>
                        <StatusBadge
                          tone={
                            rev.status === 'APPROVED'
                              ? 'success'
                              : rev.status === 'REJECTED'
                                ? 'danger'
                                : 'info'
                          }
                          label={rev.status}
                        />
                        <span className="font-mono text-caption text-muted">
                          {rev.listingPublicId}
                        </span>
                      </div>
                      <p className="text-body-sm text-muted">
                        {rev.providerName} · {rev.destinationName} · Submitted{' '}
                        {formatDateTime(rev.createdAt)}
                        {rev.submittedByName ? ` by ${rev.submittedByName}` : ''}
                      </p>
                      {rev.reason ? (
                        <p className="mt-1 text-caption text-warn">Decision note: {rev.reason}</p>
                      ) : null}
                    </div>
                    {rev.status === 'PENDING' ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          loading={busy}
                          onClick={() => void decideRevision(rev.id, 'approve')}
                        >
                          <Check aria-hidden className="size-4" /> Approve & apply live
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={busy}
                          onClick={() =>
                            setPendingAction({
                              kind: 'revision',
                              id: rev.id,
                              title: rev.listingTitle,
                            })
                          }
                        >
                          <X aria-hidden className="size-4" /> Reject
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <ApprovalDiff fields={rev.diff} />
                </Card>
              );
            })
          )}
        </div>
      )}

      <Sheet
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        title={
          pendingAction?.kind === 'revision'
            ? `Reject revision · ${pendingAction.title}`
            : `${pendingAction?.action.replace(/-/g, ' ') ?? ''} · ${pendingAction?.title ?? ''}`
        }
        footer={
          <Button
            size="lg"
            block
            variant="danger"
            loading={Boolean(pendingAction && busyId === pendingAction.id)}
            onClick={() => {
              if (!pendingAction) return;
              if (pendingAction.kind === 'revision') {
                void decideRevision(pendingAction.id, 'reject', reason);
              } else {
                void decideListing(pendingAction.id, pendingAction.action, reason);
              }
            }}
          >
            Confirm
          </Button>
        }
      >
        <Field label="Reason (recorded in audit log and shown to provider)" htmlFor="rev-reason">
          <TextArea
            id="rev-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why changes are needed or why this item is suspended/rejected."
          />
        </Field>
      </Sheet>
    </div>
  );
}
