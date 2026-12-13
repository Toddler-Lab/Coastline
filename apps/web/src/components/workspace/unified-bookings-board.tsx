'use client';

import { useEffect, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { LogIn, Search, ShieldAlert, XCircle } from '@/components/ui/icons';
import type { PortalBookingEngine, UnifiedPortalBookingDto } from '@coastline/api-contracts';
import { PORTAL_BOOKING_ENGINES } from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { formatDateKey, formatMoney } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Card } from '@/components/ui/display';
import { Field, Input, TextArea } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { useSession } from '@/components/patterns/session';
import { ConfirmCancel } from './confirm-cancel';
import { enginesForServiceTypes, getApprovedServiceTypes } from './provider-service-gate';

const ENGINE_LABELS: Record<PortalBookingEngine, string> = {
  SUNBED: 'Sunbeds',
  STAY: 'Stays',
  TABLE: 'Tables',
  FOOD: 'Food',
  OFFERING: 'Activities',
  PHOTO_JOB: 'Photo Jobs',
  RIDE_JOB: 'Ride Jobs',
};

function statusTone(status: string): 'success' | 'info' | 'warn' | 'danger' | 'neutral' {
  switch (status) {
    case 'CHECKED_IN':
    case 'COMPLETED':
    case 'DELIVERED':
    case 'SETTLED':
      return 'success';
    case 'CONFIRMED':
    case 'SCHEDULED':
    case 'IN_PROGRESS':
    case 'READY':
      return 'info';
    case 'PENDING_PAYMENT':
    case 'PENDING_DEPOSIT':
    case 'AWAITING_APPROVAL':
    case 'PLACED':
    case 'PREPARING':
      return 'warn';
    case 'CANCELLED':
    case 'DISPUTED':
    case 'NO_SHOW':
    case 'EXPIRED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function UnifiedBookingsBoard({
  mode,
  initialBookings,
  allowedEngines,
}: {
  mode: 'admin' | 'provider' | 'desk';
  initialBookings: UnifiedPortalBookingDto[];
  allowedEngines?: PortalBookingEngine[];
}) {
  const nav = useNavigate();
  const toast = useToast();
  const { user } = useSession();
  const [bookings, setBookings] = useState(initialBookings);
  const [engineFilter, setEngineFilter] = useState<PortalBookingEngine | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [busyRef, setBusyRef] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resolving, setResolving] = useState<UnifiedPortalBookingDto | null>(null);
  const [resolutionText, setResolutionText] = useState('');
  const [resolutionTaka, setResolutionTaka] = useState('');

  useEffect(() => setBookings(initialBookings), [initialBookings]);

  const availableEngines: readonly PortalBookingEngine[] = allowedEngines
    ? allowedEngines
    : mode === 'desk'
      ? (['SUNBED', 'STAY', 'TABLE', 'OFFERING', 'PHOTO_JOB'] as const)
      : mode === 'provider' && user && user.role === 'PROVIDER'
        ? enginesForServiceTypes(getApprovedServiceTypes(user))
        : PORTAL_BOOKING_ENGINES;

  const filtered = bookings.filter((b) => {
    if (engineFilter !== 'ALL' && b.engine !== engineFilter) return false;
    if (query.trim()) {
      const hay =
        `${b.publicRef} ${b.title} ${b.subtitle} ${b.tourist.name} ${b.providerName} ${b.destinationName}`.toLowerCase();
      if (!hay.includes(query.trim().toLowerCase())) return false;
    }
    return true;
  });

  async function runAction(
    booking: UnifiedPortalBookingDto,
    action: 'check-in' | 'cancel' | 'no-show',
    reason?: string,
  ) {
    setBusyRef(booking.publicRef);
    setErrors((prev) => ({ ...prev, [booking.publicRef]: '' }));
    try {
      let endpoint = '';
      if (mode === 'desk' && action === 'check-in') {
        endpoint = `/desk/bookings/${encodeURIComponent(booking.publicRef)}/check-in`;
      } else {
        const prefix = mode === 'admin' ? '/admin/bookings' : '/provider/bookings';
        endpoint = `${prefix}/${booking.engine}/${encodeURIComponent(booking.publicRef)}/${action}`;
      }
      await clientApi(endpoint, {
        method: 'POST',
        body: JSON.stringify(reason ? { reason } : {}),
      });
      const nextStatus =
        action === 'check-in'
          ? booking.engine === 'PHOTO_JOB' || booking.engine === 'RIDE_JOB'
            ? 'IN_PROGRESS'
            : 'CHECKED_IN'
          : action === 'cancel'
            ? 'CANCELLED'
            : 'NO_SHOW';
      setBookings((prev) =>
        prev.map((item) =>
          item.publicRef === booking.publicRef
            ? {
                ...item,
                status: nextStatus,
                canCheckIn: false,
                canCancel: false,
                canMarkNoShow: false,
              }
            : item,
        ),
      );
      toast.push(`${booking.publicRef} updated (${nextStatus.replace(/_/g, ' ')}).`, 'success');
      nav.refresh();
    } catch (caught) {
      setErrors((prev) => ({
        ...prev,
        [booking.publicRef]:
          caught instanceof ApiError ? caught.message : 'Could not update booking.',
      }));
    } finally {
      setBusyRef(null);
    }
  }

  async function resolveDispute() {
    if (!resolving) return;
    const taka = Number(resolutionTaka);
    if (!Number.isFinite(taka) || taka < 0 || !resolutionText.trim()) {
      toast.push('Enter a valid final amount (Tk) and resolution summary.', 'danger');
      return;
    }
    setBusyRef(resolving.publicRef);
    try {
      await clientApi(`/admin/jobs/${encodeURIComponent(resolving.publicRef)}/resolve-dispute`, {
        method: 'POST',
        body: JSON.stringify({
          finalTotalMinor: Math.round(taka * 100),
          resolution: resolutionText.trim(),
        }),
      });
      setBookings((prev) =>
        prev.map((b) =>
          b.publicRef === resolving.publicRef
            ? { ...b, status: 'SETTLED', isDisputed: false, totalMinor: Math.round(taka * 100) }
            : b,
        ),
      );
      toast.push(`Dispute on ${resolving.publicRef} resolved.`, 'success');
      setResolving(null);
      setResolutionText('');
      nav.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not resolve dispute.',
        'danger',
      );
    } finally {
      setBusyRef(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {availableEngines.length > 1 ? (
          <ChipRow label="Service engine">
            <Chip selected={engineFilter === 'ALL'} onClick={() => setEngineFilter('ALL')}>
              All ({bookings.length})
            </Chip>
            {availableEngines.map((eng) => {
              const count = bookings.filter((b) => b.engine === eng).length;
              return (
                <Chip
                  key={eng}
                  selected={engineFilter === eng}
                  onClick={() => setEngineFilter(eng)}
                >
                  {ENGINE_LABELS[eng]} ({count})
                </Chip>
              );
            })}
          </ChipRow>
        ) : (
          <div />
        )}
        <div className="relative w-full md:w-72">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ref, guest, provider..."
            className="pl-9"
            aria-label="Filter bookings"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching bookings"
          body="Try clearing your search or switching the date or service filter."
        />
      ) : (
        <Card as="div" className="divide-y divide-line">
          {filtered.map((item) => {
            const busy = busyRef === item.publicRef;
            return (
              <div
                key={`${item.engine}-${item.id}`}
                className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-sm bg-surface-alt px-2 py-0.5 text-caption font-semibold text-primary">
                      {ENGINE_LABELS[item.engine]}
                    </span>
                    <StatusBadge
                      tone={statusTone(item.status)}
                      label={item.status.replace(/_/g, ' ')}
                    />
                    <span className="font-mono text-caption text-muted">{item.publicRef}</span>
                  </div>
                  <p className="text-title-sm">
                    {item.title}{' '}
                    <span className="font-normal text-muted">· {item.tourist.name}</span>
                  </p>
                  <p className="text-body-sm text-muted">
                    {item.subtitle} · {item.destinationName}
                    {item.spotName ? ` (${item.spotName})` : ''}
                  </p>
                  <p className="tabular text-caption text-muted">
                    {formatDateKey(item.dateKey)} · Provider: {item.providerName}
                  </p>
                  {item.disputeReason ? (
                    <p className="text-caption text-danger">Dispute: {item.disputeReason}</p>
                  ) : null}
                </div>

                {mode !== 'desk' ? (
                  <div className="text-body-sm lg:w-36 lg:text-right">
                    <p className="tabular font-semibold">
                      {formatMoney(item.totalMinor, item.currency)}
                    </p>
                    <p className="font-mono text-caption text-muted">
                      {item.paymentProvider}
                      {item.paymentMethod ? ` · ${item.paymentMethod}` : ''}
                    </p>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {item.canCheckIn ? (
                    <Button
                      size="sm"
                      pending={busy || nav.pending}
                      onClick={() => void runAction(item, 'check-in')}
                    >
                      <LogIn aria-hidden className="size-4" /> Check in
                    </Button>
                  ) : null}
                  {mode !== 'desk' && item.canMarkNoShow ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      pending={busy || nav.pending}
                      onClick={() => void runAction(item, 'no-show')}
                    >
                      <XCircle aria-hidden className="size-4" /> No-show
                    </Button>
                  ) : null}
                  {mode !== 'desk' && item.canCancel ? (
                    <ConfirmCancel
                      label="Cancel"
                      title={`Cancel ${item.publicRef}?`}
                      result={`Inventory is released and ${formatMoney(item.totalMinor, item.currency)} (${item.paymentProvider}) is refunded per policy.`}
                      disabled={busy}
                      onConfirm={(reason) => runAction(item, 'cancel', reason)}
                    />
                  ) : null}
                  {mode === 'admin' && item.isDisputed && item.engine === 'PHOTO_JOB' ? (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setResolving(item);
                        setResolutionTaka(String(Math.round(item.totalMinor / 100)));
                        setResolutionText('');
                      }}
                    >
                      <ShieldAlert aria-hidden className="size-4" /> Resolve dispute
                    </Button>
                  ) : null}
                </div>

                {errors[item.publicRef] ? (
                  <Notice tone="danger" className="lg:basis-full">
                    {errors[item.publicRef]}
                  </Notice>
                ) : null}
              </div>
            );
          })}
        </Card>
      )}

      <Sheet
        open={Boolean(resolving)}
        onClose={() => setResolving(null)}
        title={resolving ? `Resolve dispute · ${resolving.publicRef}` : 'Resolve dispute'}
        footer={
          <Button
            size="lg"
            block
            loading={busyRef === resolving?.publicRef}
            onClick={() => void resolveDispute()}
          >
            Confirm settlement
          </Button>
        }
      >
        <div className="space-y-4">
          {resolving?.disputeReason ? (
            <Notice tone="warn" title="Reported issue">
              {resolving.disputeReason}
            </Notice>
          ) : null}
          <Field label="Final settled amount (Tk)" htmlFor="dispute-taka">
            <Input
              id="dispute-taka"
              inputMode="decimal"
              value={resolutionTaka}
              onChange={(e) => setResolutionTaka(e.target.value)}
            />
          </Field>
          <Field label="Operator decision reason" htmlFor="dispute-note">
            <TextArea
              id="dispute-note"
              rows={3}
              value={resolutionText}
              onChange={(e) => setResolutionText(e.target.value)}
              placeholder="Explain the final agreed count and adjustment recorded in the audit log."
            />
          </Field>
        </div>
      </Sheet>
    </div>
  );
}
