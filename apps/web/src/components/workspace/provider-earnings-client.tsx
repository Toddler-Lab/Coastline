'use client';

import { useState } from 'react';
import type { PayoutDto, ProviderEarningsDto } from '@coastline/api-contracts';
import { Info } from '@/components/ui/icons';
import { ApiError, clientApi } from '@/lib/api';
import {
  LISTING_TYPE_LABELS,
  PAYOUT_STATUS_LABELS,
  PAYOUT_STATUS_TONES,
  formatRate,
} from '@/lib/finance';
import { formatDateTime, formatMoney } from '@/lib/format';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';
import { MetricCard } from '@/components/workspace/staff-page-shell';

export interface ProviderEarningsClientProps {
  initialEarnings: ProviderEarningsDto;
  initialPayouts: PayoutDto[];
}

export function ProviderEarningsClient({
  initialEarnings,
  initialPayouts,
}: ProviderEarningsClientProps) {
  const toast = useToast();
  const [earnings, setEarnings] = useState<ProviderEarningsDto>(initialEarnings);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(false);

  async function applyFilter(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', `${from}T00:00:00.000Z`);
      if (to) params.set('to', `${to}T23:59:59.999Z`);
      const qs = params.toString();
      const next = await clientApi<ProviderEarningsDto>(`/provider/earnings${qs ? `?${qs}` : ''}`);
      setEarnings(next);
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not filter earnings.',
        'danger',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <Notice tone="info" icon={Info} title="Sandbox settlements">
        Earnings and payouts reflect payments recorded through the SANDBOX payment provider. Each
        line shows the gateway provider that recorded it.
      </Notice>

      <section aria-labelledby="earnings-kpis" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="earnings-kpis" className="text-title-sm">
              {earnings.provider.name}
            </h2>
            <p className="font-mono text-caption text-muted">{earnings.provider.publicId}</p>
          </div>
          <form onSubmit={applyFilter} className="flex flex-wrap items-end gap-2">
            <Field label="From" htmlFor="earnings-from">
              <Input
                id="earnings-from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </Field>
            <Field label="To" htmlFor="earnings-to">
              <Input
                id="earnings-to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </Field>
            <Button type="submit" size="sm" variant="secondary" loading={loading}>
              Filter
            </Button>
          </form>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <MetricCard label="Gross" value={formatMoney(earnings.grossMinor, earnings.currency)} />
          <MetricCard
            label="Commission"
            value={formatMoney(earnings.commissionMinor, earnings.currency)}
          />
          <MetricCard
            label="Net earned"
            value={formatMoney(earnings.netEarnedMinor, earnings.currency)}
          />
          <MetricCard
            label="Paid out"
            value={formatMoney(earnings.paidOutMinor, earnings.currency)}
          />
          <MetricCard
            label="Payable balance"
            value={formatMoney(earnings.payableMinor, earnings.currency)}
          />
        </div>
      </section>

      <section aria-labelledby="earnings-lines-title" className="space-y-3">
        <h2 id="earnings-lines-title" className="text-title-sm">
          Itemized allocations
        </h2>
        {earnings.items.length === 0 ? (
          <EmptyState
            title="No earnings yet"
            body="Completed charges and refunds for your listings appear here."
          />
        ) : (
          <Card as="div" className="overflow-x-auto">
            <table className="w-full text-body-sm">
              <thead className="border-b border-line bg-surface-alt text-left text-caption text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Date
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Service
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Gateway
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Gross
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Commission
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Net
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Payout
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {earnings.items.map((item) => (
                  <tr key={item.allocationId}>
                    <td className="px-4 py-2.5 text-caption text-muted">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      {LISTING_TYPE_LABELS[item.listingType]}{' '}
                      <span className="text-caption text-muted">({item.paymentType})</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Badge tone="neutral" className="font-mono">
                          {item.paymentProvider}
                        </Badge>
                        {item.paymentMethod ? (
                          <span className="text-caption text-muted">{item.paymentMethod}</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="tabular px-4 py-2.5 text-right">
                      {formatMoney(item.grossMinor, item.currency)}
                    </td>
                    <td className="tabular px-4 py-2.5 text-right text-muted">
                      {formatMoney(item.commissionMinor, item.currency)} ({formatRate(item.rateBps)}
                      )
                    </td>
                    <td className="tabular px-4 py-2.5 text-right font-medium">
                      {formatMoney(item.providerNetMinor, item.currency)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-caption text-muted">
                      {item.payoutRef ?? 'Unpaid'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      <section aria-labelledby="provider-payouts-title" className="space-y-3">
        <h2 id="provider-payouts-title" className="text-title-sm">
          Payouts
        </h2>
        {initialPayouts.length === 0 ? (
          <EmptyState
            title="No payouts recorded"
            body="Payout batches appear here once drafted by the platform operator."
          />
        ) : (
          <Card as="div" className="divide-y divide-line">
            {initialPayouts.map((payout) => (
              <div
                key={payout.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-body-sm font-semibold">{payout.publicRef}</span>
                    <StatusBadge
                      tone={PAYOUT_STATUS_TONES[payout.status]}
                      label={PAYOUT_STATUS_LABELS[payout.status]}
                    />
                  </div>
                  <p className="text-caption text-muted">
                    {formatDateTime(payout.periodStart)} – {formatDateTime(payout.periodEnd)}
                    {payout.reference ? ` · Ref: ${payout.reference}` : ''}
                  </p>
                </div>
                <span className="tabular text-body font-semibold">
                  {formatMoney(payout.amountMinor, payout.currency)}
                </span>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
