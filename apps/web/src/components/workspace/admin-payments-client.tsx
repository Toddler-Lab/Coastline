'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LISTING_TYPES,
  type CommissionRuleDto,
  type FinanceProviderRefDto,
  type LedgerBalanceDto,
  type LedgerEntryDto,
  type LedgerPageDto,
  type ListingType,
} from '@coastline/api-contracts';
import { Info } from '@/components/ui/icons';
import { ApiError, clientApi } from '@/lib/api';
import {
  ACCOUNT_HINTS,
  ACCOUNT_LABELS,
  LISTING_TYPE_LABELS,
  SOURCE_LABELS,
  formatRate,
  parseRatePercent,
  summarizeBalances,
} from '@/lib/finance';
import { formatDateTime, formatMoney } from '@/lib/format';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input, Select } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';
import { MetricCard } from '@/components/workspace/staff-page-shell';

export interface AdminPaymentsProps {
  balances: LedgerBalanceDto[];
  ledger: LedgerPageDto;
  rules: CommissionRuleDto[];
  providers: FinanceProviderRefDto[];
  /** The `default_commission_bps` setting, when set. */
  defaultBps: number | null;
}

export function AdminPaymentsClient({
  balances,
  ledger,
  rules,
  providers,
  defaultBps,
}: AdminPaymentsProps) {
  const { totals, owed } = summarizeBalances(balances);
  return (
    <div className="space-y-8">
      <Notice tone="info" icon={Info} title="Sandbox payments">
        Every charge, refund and commission below is recorded through the SANDBOX payment provider.
        No money has moved. Each payment shows the provider that recorded it.
      </Notice>

      <section aria-labelledby="balances-title" className="space-y-3">
        <h2 id="balances-title" className="text-title-sm">
          Balances
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {totals.map((total) => (
            <MetricCard
              key={`${total.account}-${total.currency}`}
              label={ACCOUNT_LABELS[total.account]}
              value={formatMoney(total.amountMinor, total.currency)}
              hint={ACCOUNT_HINTS[total.account]}
            />
          ))}
        </div>
        {owed.length > 0 ? (
          <Card as="div" className="divide-y divide-line">
            <p className="px-4 py-3 text-label">Owed per provider</p>
            {owed.map((row) => (
              <div
                key={`${row.provider?.id ?? 'none'}-${row.currency}`}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="min-w-0 truncate text-body-sm">
                  {row.provider ? (
                    <>
                      {row.provider.name}{' '}
                      <span className="font-mono text-caption text-muted">
                        {row.provider.publicId}
                      </span>
                    </>
                  ) : (
                    <span className="text-muted">No provider linked</span>
                  )}
                </span>
                <span className="tabular text-body-sm font-semibold">
                  {formatMoney(row.amountMinor, row.currency)}
                </span>
              </div>
            ))}
          </Card>
        ) : null}
      </section>

      <CommissionRules rules={rules} providers={providers} defaultBps={defaultBps} />

      <Ledger initial={ledger} providers={providers} />
    </div>
  );
}

/* Commission rules --------------------------------------------------------- */

function CommissionRules({
  rules,
  providers,
  defaultBps,
}: {
  rules: CommissionRuleDto[];
  providers: FinanceProviderRefDto[];
  defaultBps: number | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [listingType, setListingType] = useState<ListingType>('SUNBED');
  const [providerId, setProviderId] = useState('');
  const [rate, setRate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const rateBps = parseRatePercent(rate);
    if (rateBps === null) {
      setError('Enter a rate from 0 to 100, with at most two decimals.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await clientApi<CommissionRuleDto>('/admin/commission-rules', {
        method: 'POST',
        body: JSON.stringify({ listingType, providerId: providerId || null, rateBps }),
      });
      toast.push('Commission rule added.', 'success');
      setRate('');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The rule could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="rules-title" className="space-y-3">
      <div>
        <h2 id="rules-title" className="text-title-sm">
          Commission rules
        </h2>
        <p className="text-body-sm text-muted">
          A provider&apos;s own override wins, then a rule for that provider, then a rule for the
          service type, then the default
          {defaultBps !== null ? ` (${formatRate(defaultBps)})` : ''}. Each payment keeps the rate
          it was charged at; a new rule replaces the open one from now on.
        </p>
      </div>

      {rules.length === 0 ? (
        <EmptyState
          title="No commission rules yet"
          body="Every booking uses the default rate until you add one."
        />
      ) : (
        <Card as="div" className="divide-y divide-line">
          {rules.map((rule) => (
            <div key={rule.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div className="min-w-0">
                <p className="text-body-sm font-semibold">
                  {LISTING_TYPE_LABELS[rule.listingType]}
                  {rule.provider ? ` · ${rule.provider.name}` : ' · All providers'}
                </p>
                <p className="text-caption text-muted">
                  From {formatDateTime(rule.effectiveFrom)}
                  {rule.createdByName ? ` · by ${rule.createdByName}` : ''}
                </p>
              </div>
              <span className="tabular text-title-sm">{formatRate(rule.rateBps)}</span>
            </div>
          ))}
        </Card>
      )}

      <Card as="div" className="p-4">
        <form
          onSubmit={(event) => void add(event)}
          className="grid gap-3 sm:grid-cols-4 sm:items-end"
        >
          <Field label="Service type" htmlFor="rule-type">
            <Select
              id="rule-type"
              value={listingType}
              onChange={(event) => setListingType(event.target.value as ListingType)}
            >
              {LISTING_TYPES.map((type) => (
                <option key={type} value={type}>
                  {LISTING_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Provider" htmlFor="rule-provider">
            <Select
              id="rule-provider"
              value={providerId}
              onChange={(event) => setProviderId(event.target.value)}
            >
              <option value="">All providers</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Rate (%)" htmlFor="rule-rate" error={error}>
            <Input
              id="rule-rate"
              inputMode="decimal"
              placeholder="10"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
            />
          </Field>
          <Button type="submit" loading={saving}>
            Add rule
          </Button>
        </form>
      </Card>
    </section>
  );
}

/* Ledger ------------------------------------------------------------------- */

function Ledger({
  initial,
  providers,
}: {
  initial: LedgerPageDto;
  providers: FinanceProviderRefDto[];
}) {
  const [items, setItems] = useState(initial.items);
  const [nextCursor, setNextCursor] = useState(initial.nextCursor);
  const [providerId, setProviderId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(options: { reset: boolean; provider: string }) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '20' });
      if (options.provider) params.set('providerId', options.provider);
      if (!options.reset && nextCursor) params.set('cursor', nextCursor);
      const page = await clientApi<LedgerPageDto>(`/admin/ledger?${params.toString()}`);
      setItems((previous) => (options.reset ? page.items : [...previous, ...page.items]));
      setNextCursor(page.nextCursor);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'The ledger could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section aria-labelledby="ledger-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="ledger-title" className="text-title-sm">
            Ledger
          </h2>
          <p className="text-body-sm text-muted">
            Append-only. Every entry balances; mistakes are corrected by a reversing entry.
          </p>
        </div>
        <Select
          aria-label="Filter by provider"
          className="sm:w-64"
          value={providerId}
          onChange={(event) => {
            setProviderId(event.target.value);
            void load({ reset: true, provider: event.target.value });
          }}
        >
          <option value="">All providers</option>
          {providers.map((provider) => (
            <option key={provider.id} value={provider.id}>
              {provider.name}
            </option>
          ))}
        </Select>
      </div>

      {error ? (
        <Notice tone="danger" title="Ledger not loaded">
          {error}
        </Notice>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          title="No ledger entries"
          body="Entries appear when a payment is approved or refunded."
        />
      ) : (
        <ul className="space-y-3">
          {items.map((entry) => (
            <li key={entry.id}>
              <LedgerEntryCard entry={entry} />
            </li>
          ))}
        </ul>
      )}

      {nextCursor ? (
        <Button
          variant="secondary"
          loading={loading}
          onClick={() => void load({ reset: false, provider: providerId })}
        >
          Load more
        </Button>
      ) : null}
    </section>
  );
}

function LedgerEntryCard({ entry }: { entry: LedgerEntryDto }) {
  const payment = entry.payment;
  return (
    <Card as="article" className="overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-alt px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            tone={entry.sourceType === 'PAYMENT_REFUND' ? 'warn' : 'success'}
            label={SOURCE_LABELS[entry.sourceType] ?? entry.sourceType}
          />
          {payment ? (
            <>
              <span className="tabular text-body-sm font-semibold">
                {formatMoney(payment.amountMinor, payment.currency)}
              </span>
              <Badge tone="neutral" className="font-mono">
                {payment.provider}
              </Badge>
              {payment.method ? (
                <span className="text-caption text-muted">{payment.method}</span>
              ) : null}
              {payment.externalRef ? (
                <span className="font-mono text-caption text-muted">{payment.externalRef}</span>
              ) : null}
            </>
          ) : (
            <span className="text-caption text-muted">{entry.memo}</span>
          )}
        </div>
        <time className="tabular text-caption text-muted" dateTime={entry.postedAt}>
          {formatDateTime(entry.postedAt)}
        </time>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-body-sm">
          <caption className="sr-only">Lines of this ledger entry</caption>
          <thead>
            <tr className="text-left text-caption text-muted">
              <th scope="col" className="px-4 py-2 font-medium">
                Account
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Provider
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Debit
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Credit
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {entry.lines.map((line, index) => (
              <tr key={index}>
                <td className="px-4 py-2">{ACCOUNT_LABELS[line.account]}</td>
                <td className="px-4 py-2 text-muted">{line.provider?.name ?? '—'}</td>
                <td className="tabular px-4 py-2 text-right">
                  {line.debitMinor ? formatMoney(line.debitMinor, line.currency) : ''}
                </td>
                <td className="tabular px-4 py-2 text-right">
                  {line.creditMinor ? formatMoney(line.creditMinor, line.currency) : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
