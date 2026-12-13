'use client';

import { useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import type { FinanceProviderRefDto, PayoutDto } from '@coastline/api-contracts';
import { Info } from '@/components/ui/icons';
import { ApiError, clientApi } from '@/lib/api';
import { PAYOUT_STATUS_LABELS, PAYOUT_STATUS_TONES } from '@/lib/finance';
import { formatDateTime, formatMoney } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input, Select } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';

export interface AdminPayoutsClientProps {
  initialPayouts: PayoutDto[];
  providers: FinanceProviderRefDto[];
}

function defaultPeriod(): { start: string; end: string } {
  const now = new Date();
  const start = new Date(now.getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
  const end = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);
  return { start, end };
}

export function AdminPayoutsClient({ initialPayouts, providers }: AdminPayoutsClientProps) {
  const nav = useNavigate();
  const toast = useToast();
  const defaults = defaultPeriod();
  const [payouts, setPayouts] = useState<PayoutDto[]>(initialPayouts);
  const [providerId, setProviderId] = useState(providers[0]?.id ?? '');
  const [periodStart, setPeriodStart] = useState(defaults.start);
  const [periodEnd, setPeriodEnd] = useState(defaults.end);
  const [methodLabel, setMethodLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [reference, setReference] = useState('');

  async function refresh() {
    const next = await clientApi<PayoutDto[]>('/admin/payouts');
    setPayouts(next);
    nav.refresh();
  }

  async function createDraft(event: React.FormEvent) {
    event.preventDefault();
    if (!providerId) return;
    setCreating(true);
    try {
      await clientApi<PayoutDto>('/admin/payouts', {
        method: 'POST',
        headers: {
          'Idempotency-Key': `payout-${providerId}-${periodStart}-${periodEnd}-${Date.now()}`,
        },
        body: JSON.stringify({
          providerId,
          periodStart: `${periodStart}T00:00:00.000Z`,
          periodEnd: `${periodEnd}T00:00:00.000Z`,
          ...(methodLabel.trim() ? { methodLabel: methodLabel.trim() } : {}),
        }),
      });
      toast.push('Payout draft created.', 'success');
      setMethodLabel('');
      await refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not create payout draft.',
        'danger',
      );
    } finally {
      setCreating(false);
    }
  }

  async function approve(id: string) {
    setBusyId(id);
    try {
      await clientApi<PayoutDto>(`/admin/payouts/${id}/approve`, { method: 'POST' });
      toast.push('Payout approved.', 'success');
      await refresh();
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Approve failed.', 'danger');
    } finally {
      setBusyId(null);
    }
  }

  async function markPaid(id: string) {
    if (!reference.trim()) {
      toast.push('Enter a payment reference.', 'danger');
      return;
    }
    setBusyId(id);
    try {
      await clientApi<PayoutDto>(`/admin/payouts/${id}/mark-paid`, {
        method: 'POST',
        body: JSON.stringify({ reference: reference.trim() }),
      });
      toast.push('Payout marked paid and posted to ledger.', 'success');
      setPayingId(null);
      setReference('');
      await refresh();
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Mark paid failed.', 'danger');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <Notice tone="info" icon={Info} title="Recorded payouts (SANDBOX)">
        Payouts settle unpaid provider allocations net of pay-at-venue commissions and post to the
        ledger when marked paid. No real money moves.
      </Notice>

      <Card as="section" aria-labelledby="draft-payout-title" className="p-4 sm:p-5">
        <h2 id="draft-payout-title" className="mb-3 text-title-sm">
          Draft a payout
        </h2>
        <form onSubmit={createDraft} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Provider" htmlFor="payout-provider">
            <Select
              id="payout-provider"
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.publicId})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Period start" htmlFor="payout-period-start">
            <Input
              id="payout-period-start"
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              required
            />
          </Field>
          <Field label="Period end" htmlFor="payout-period-end">
            <Input
              id="payout-period-end"
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              required
            />
          </Field>
          <Field label="Method label (optional)" htmlFor="payout-method-label">
            <Input
              id="payout-method-label"
              placeholder="e.g. bKash Merchant"
              value={methodLabel}
              onChange={(e) => setMethodLabel(e.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <Button type="submit" pending={creating || nav.pending} className="w-full sm:w-auto">
              Create draft
            </Button>
          </div>
        </form>
      </Card>

      <section aria-labelledby="payouts-list-title" className="space-y-3">
        <h2 id="payouts-list-title" className="text-title-sm">
          Payouts
        </h2>
        {payouts.length === 0 ? (
          <EmptyState
            title="No payouts yet"
            body="Create a payout draft for a provider with payable bookings."
          />
        ) : (
          <Card as="div" className="divide-y divide-line">
            {payouts.map((payout) => (
              <div key={payout.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-body-sm font-semibold">
                        {payout.publicRef}
                      </span>
                      <StatusBadge
                        tone={PAYOUT_STATUS_TONES[payout.status]}
                        label={PAYOUT_STATUS_LABELS[payout.status]}
                      />
                      <span className="text-body-sm">{payout.provider.name}</span>
                      {payout.methodLabel ? (
                        <span className="text-caption text-muted">· {payout.methodLabel}</span>
                      ) : null}
                    </div>
                    <p className="text-caption text-muted">
                      {payout.itemCount} allocation{payout.itemCount === 1 ? '' : 's'} ·{' '}
                      {formatDateTime(payout.periodStart)} – {formatDateTime(payout.periodEnd)}
                      {payout.reference ? ` · Ref: ${payout.reference}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="tabular text-body font-semibold">
                      {formatMoney(payout.amountMinor, payout.currency)}
                    </span>
                    {payout.status === 'DRAFT' ? (
                      <Button
                        size="sm"
                        loading={busyId === payout.id}
                        onClick={() => void approve(payout.id)}
                      >
                        Approve
                      </Button>
                    ) : null}
                    {payout.status === 'APPROVED' ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setPayingId(payingId === payout.id ? null : payout.id);
                          setReference('');
                        }}
                      >
                        Mark paid
                      </Button>
                    ) : null}
                  </div>
                </div>
                {payingId === payout.id ? (
                  <div className="flex flex-wrap items-end gap-3 rounded-md border border-line bg-surface-alt p-3">
                    <Field
                      label="Settlement reference"
                      htmlFor={`payout-ref-${payout.id}`}
                      className="min-w-56 flex-1"
                    >
                      <Input
                        id={`payout-ref-${payout.id}`}
                        placeholder="SANDBOX-PO-20261206-01"
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                      />
                    </Field>
                    <Button
                      size="sm"
                      loading={busyId === payout.id}
                      onClick={() => void markPaid(payout.id)}
                    >
                      Confirm paid
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setPayingId(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
