'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useNavigate } from '@/components/ui/progress-line';
import type {
  DiningVenueDetail,
  TableAvailability,
  TableAvailabilityDto,
} from '@coastline/api-contracts';
import {
  MAX_RESERVATION_ADVANCE_DAYS,
  MAX_RESERVATION_HOURS,
  RESERVATION_CANCEL_CUTOFF_MINUTES,
} from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { saveDraft } from '@/lib/checkout';
import { cn } from '@/lib/cn';
import { maxConsecutiveHours } from '@/lib/dining/reservations';
import { formatDateKey, formatIsoTime, formatMoney, formatTimeRange } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { ChoiceGroup, Stepper } from '@/components/ui/display';
import { Field, TextArea } from '@/components/ui/field';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/feedback-states';
import { CircleX, List, UtensilsCrossed } from '@/components/ui/icons';
import { useLanguage } from '@/components/patterns/language';
import { useSession } from '@/components/patterns/session';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';
import { BookingAccessNotice } from './booking-access-notice';
import { DateStrip } from '@/components/patterns/booking-flow-shell';
import { OrderSummary } from '@/components/patterns/order-summary';
import Dining3DCanvas from '@/components/dining/dining-3d-canvas';
import type { DiningTable3DItem, DiningTable3DState } from '@/components/dining/dining-3d-layout';

type Load =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; data: TableAvailabilityDto };

function shortTableCode(code: string): string {
  const parts = code.split('-');
  const last = parts[parts.length - 1];
  return parts.length > 1 && last ? last : code;
}

/** Smallest table that seats the party and is free for the whole window. */
function bestTable(
  tables: TableAvailability[],
  startsAt: string,
  hours: number,
  party: number,
): TableAvailability | null {
  return (
    tables
      .filter((table) => table.seats >= party && maxConsecutiveHours(table, startsAt) >= hours)
      .sort((a, b) => a.seats - b.seats)[0] ?? null
  );
}

function isTableEligible(
  table: TableAvailability,
  startsAt: string | null,
  hours: number,
  party: number,
): boolean {
  if (!startsAt) return false;
  return table.seats >= party && maxConsecutiveHours(table, startsAt) >= hours;
}

export function TableFlow({
  venue,
  today,
  backHref,
}: {
  venue: DiningVenueDetail;
  today: string;
  backHref: string;
}) {
  const bookingCopy = useBookingCopy();
  const { lang } = useLanguage();
  const bn = lang === 'bn';
  const nav = useNavigate();
  const { user } = useSession();

  const [date, setDate] = useState(today);
  const [party, setParty] = useState(2);
  const [hours, setHours] = useState(1);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [reload, setReload] = useState(0);
  const [nowMs, setNowMs] = useState(0);
  const canBook = user?.role === 'TOURIST';

  useEffect(() => setNowMs(Date.now()), [load]);

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'loading' });
    clientApi<TableAvailabilityDto>(
      `/dining/venues/${encodeURIComponent(venue.code)}/availability?date=${date}`,
    )
      .then((data) => !cancelled && setLoad({ state: 'ready', data }))
      .catch((error: unknown) => {
        if (!cancelled)
          setLoad({
            state: 'error',
            message:
              error instanceof ApiError
                ? error.message
                : bookingCopy('Tables could not be loaded.'),
          });
      });
    return () => {
      cancelled = true;
    };
  }, [venue.code, date, reload]);

  const data = load.state === 'ready' ? load.data : null;
  const maxSeats = data ? Math.max(1, ...data.tables.map((table) => table.seats)) : 12;

  const times = useMemo(() => {
    if (!data || data.tables.length === 0) return [];
    const slots = data.tables[0].slots;
    return slots.map((slot) => {
      const past = nowMs > 0 && Date.parse(slot.startsAt) <= nowMs;
      const table = past ? null : bestTable(data.tables, slot.startsAt, hours, party);
      return { start: slot.startsAt, hour: slot.hour, table };
    });
  }, [data, hours, party, nowMs]);

  // Auto-select the first future available start time when current selection becomes invalid or unset.
  useEffect(() => {
    if (times.length === 0) {
      setStartsAt(null);
      return;
    }
    setStartsAt((current) => {
      if (current && times.some((time) => time.start === current && time.table)) return current;
      return times.find((time) => time.table)?.start ?? null;
    });
  }, [times]);

  // Auto-select the smallest fitting free table whenever current selection is unset or no longer eligible.
  useEffect(() => {
    if (!data || !startsAt) {
      setSelectedTableId(null);
      return;
    }
    setSelectedTableId((current) => {
      const existing = current ? data.tables.find((t) => t.id === current) : undefined;
      if (existing && isTableEligible(existing, startsAt, hours, party)) return existing.id;
      return bestTable(data.tables, startsAt, hours, party)?.id ?? null;
    });
  }, [data, startsAt, hours, party]);

  const chosen = useMemo(() => {
    if (!data || !selectedTableId) return null;
    const found = data.tables.find((t) => t.id === selectedTableId);
    return found && isTableEligible(found, startsAt, hours, party) ? found : null;
  }, [data, selectedTableId, startsAt, hours, party]);

  const sceneTables = useMemo<DiningTable3DItem[]>(() => {
    if (!data) return [];
    return data.tables.map((table) => {
      let state: DiningTable3DState;
      if (table.seats < party) {
        state = 'too-small';
      } else if (chosen?.id === table.id) {
        state = 'selected';
      } else if (isTableEligible(table, startsAt, hours, party)) {
        state = 'free';
      } else {
        state = 'booked';
      }
      return {
        id: table.id,
        code: table.code,
        seats: table.seats,
        state,
      };
    });
  }, [data, party, chosen, startsAt, hours]);

  const fittingFreeCount = sceneTables.filter(
    (t) => t.state === 'free' || t.state === 'selected',
  ).length;

  const groupedTables = useMemo(() => {
    const groups = new Map<number, DiningTable3DItem[]>();
    for (const table of sceneTables) {
      const list = groups.get(table.seats) ?? [];
      list.push(table);
      groups.set(table.seats, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a - b);
  }, [sceneTables]);

  const selectedHour = useMemo(() => {
    if (!startsAt) return 18;
    return times.find((t) => t.start === startsAt)?.hour ?? 18;
  }, [times, startsAt]);

  function handleSelectTable(tableId: string) {
    if (!data || !startsAt) return;
    const target = data.tables.find((t) => t.id === tableId);
    if (!target || !isTableEligible(target, startsAt, hours, party)) return;
    setSelectedTableId(target.id);
  }

  const depositMinor = data?.depositMinor ?? venue.reservationDepositMinor;
  const endIso = startsAt ? new Date(Date.parse(startsAt) + hours * 3_600_000).toISOString() : null;
  const when = `${formatDateKey(date, bookingCopy.lang)}${startsAt && endIso ? ` · ${formatTimeRange(startsAt, endIso)}` : ''} · ${party} ${party === 1 ? bookingCopy('guest') : bookingCopy('guests')}`;
  const cancellation =
    bn
      ? `টেবিলের সময়ের ${RESERVATION_CANCEL_CUTOFF_MINUTES.toLocaleString('bn-BD')} মিনিট আগে পর্যন্ত বিনামূল্যে বাতিল করা যায়${depositMinor > 0 ? '; অগ্রিম পুরো ফেরত দেওয়া হবে' : ''}।`
      : `Free cancellation until ${RESERVATION_CANCEL_CUTOFF_MINUTES} minutes before your table time${depositMinor > 0 ? bookingCopy('; the deposit is refunded in full') : ''}.`;
  const lines =
    depositMinor > 0
      ? [
          {
            label: bookingCopy('Table deposit'),
            detail: 'Paid now, held by the venue',
            amountMinor: depositMinor,
          },
        ]
      : [];

  function goToCheckout() {
    if (!chosen || !startsAt) return;
    const id = saveDraft({
      service: 'food',
      title: venue.name,
      subtitle: `Table ${chosen.code} · seats ${chosen.seats}`,
      when,
      lines,
      totalMinor: depositMinor,
      currency: data?.currency ?? venue.currency,
      payNowLabel: depositMinor > 0 ? 'Deposit to pay now' : undefined,
      cancellation,
      backHref: `${backHref}/book?mode=table`,
      request: {
        kind: 'table',
        body: {
          tableId: chosen.id,
          startsAt,
          hours,
          partySize: party,
          note: note.trim() || undefined,
        },
      },
    });
    nav.push(`/checkout/${id}`);
  }

  const summary = (
    <OrderSummary
      lang={bookingCopy.lang}
      service="food"
      title={venue.name}
      subtitle={chosen ? `Table ${chosen.code} · ${chosen.seats} seats` : bookingCopy('Table reservation')}
      when={when}
      lines={lines}
      totalMinor={depositMinor}
      payNowLabel="Deposit to pay now"
      cancellation={cancellation}
      emptyHint="No deposit needed. You pay at the venue."
    />
  );

  return (
    <div className="page py-6 pb-16 space-y-6">
      <div className="flex items-center gap-3 border-b border-line pb-4">
        <Link
          href={backHref}
          aria-label={bn ? 'বন্ধ করুন' : 'Close'}
          className="-ml-2 inline-flex size-11 items-center justify-center rounded-full hover:bg-surface-alt"
        >
          <CircleX aria-hidden className="size-6" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-primary">
            {bn ? 'টেবিল বুকিং' : 'Table reservation'}
          </p>
          <h1 className="truncate text-xl font-bold tracking-tight text-fg sm:text-2xl">
            {bn ? `${venue.name}-এ টেবিল রিজার্ভ করুন` : `Reserve at ${venue.name}`}
          </h1>
        </div>
      </div>

      <BookingAccessNotice
        staffTitle="Switch to a visitor account to book"
        staffBody="You are using a staff account. Open the account menu to switch."
      />

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left sticky 3D dining floor */}
        <section
          aria-label={bn ? 'থ্রিডি ডাইনিং ফ্লোর' : '3D Dining Floor'}
          className="bg-surface shadow-1 ring-1 ring-line overflow-hidden rounded-3xl lg:sticky lg:top-[calc(var(--topbar-h)+24px)] lg:col-span-7"
        >
          <div className="h-[54dvh] min-h-[340px] lg:h-[620px]">
            <Dining3DCanvas
              venueName={venue.name}
              tables={sceneTables}
              hour={selectedHour}
              party={party}
              lang={lang}
              onSelectTable={handleSelectTable}
            />
          </div>
          <ul
            aria-label={bn ? 'ডাইনিং ফ্লোর কী' : '3D dining key'}
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line bg-surface/85 px-5 py-3 text-xs backdrop-blur-md"
          >
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-full bg-emerald-500 shadow-sm" />
              <span className="font-medium text-fg">{bn ? 'খালি' : 'Free'}</span>
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-full bg-primary shadow-sm" />
              <span className="font-medium text-fg">{bn ? 'নির্বাচিত' : 'Selected'}</span>
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-full bg-rose-500/80" />
              <span className="font-medium text-fg">{bn ? 'বুকড' : 'Booked'}</span>
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-full bg-slate-400" />
              <span className="font-medium text-fg">{bn ? 'ছোট টেবিল' : 'Too small'}</span>
            </li>
            <li className="ml-auto font-medium text-muted">
              <span className="tabular font-bold text-primary">{fittingFreeCount}</span>{' '}
              {bn ? 'টি উপযোগী টেবিল খালি' : 'tables fit your party'}
            </li>
          </ul>
        </section>

        {/* Right controls, table list, note, and summary */}
        <div className="space-y-5 lg:col-span-5">
          <section className="bg-surface shadow-2 ring-1 ring-line rounded-3xl p-4 sm:p-5 space-y-5">
            <DateStrip
              today={today}
              days={MAX_RESERVATION_ADVANCE_DAYS + 1}
              value={date}
              onChange={setDate}
              label={bookingCopy('Date')}
            />

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface-alt/50 p-3.5">
              <div>
                <p className="text-label">{bookingCopy('Guests')}</p>
                <p className="text-body-sm text-muted">
                  {bookingCopy('Largest table seats')} {maxSeats}
                </p>
              </div>
              <Stepper
                label={bookingCopy('guests')}
                value={party}
                min={1}
                max={maxSeats}
                onChange={setParty}
              />
            </div>

            <ChoiceGroup
              name="hours"
              legend={bn ? 'সময়কাল' : 'How long'}
              value={hours}
              onChange={setHours}
              columns={3}
              options={Array.from({ length: MAX_RESERVATION_HOURS }, (_, index) => ({
                value: index + 1,
                label: `${index + 1} ${index === 0 ? bookingCopy('hour') : bookingCopy('hours')}`,
              }))}
            />

            {load.state === 'loading' ? (
              <div className="grid grid-cols-3 gap-2" aria-busy>
                {Array.from({ length: 6 }, (_, index) => (
                  <Skeleton key={index} className="h-11 rounded-xl" />
                ))}
              </div>
            ) : load.state === 'error' ? (
              <ErrorState message={load.message} onRetry={() => setReload((n) => n + 1)} />
            ) : data && data.tables.length === 0 ? (
              <EmptyState
                title={bookingCopy('No tables open for booking')}
                body="This venue has no tables open for reservations right now."
              />
            ) : times.some((time) => time.table) ? (
              <ChoiceGroup
                name="start"
                legend={bn ? 'শুরুর সময়' : 'Start time'}
                value={startsAt}
                onChange={setStartsAt}
                columns={3}
                options={times.map((time) => ({
                  value: time.start,
                  label: formatIsoTime(time.start, bookingCopy.lang),
                  hint: time.table ? undefined : bookingCopy('Full'),
                  disabled: !time.table,
                }))}
              />
            ) : (
              <EmptyState
                title={bookingCopy('No free tables for this choice')}
                body="Try fewer hours, a smaller party or another day."
              />
            )}
          </section>

          {/* Accessible Seat-Grouped Table List */}
          {data && data.tables.length > 0 ? (
            <details className="bg-surface shadow-1 ring-1 ring-line group rounded-3xl" open>
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-5 text-sm font-semibold text-fg">
                <span className="flex items-center gap-2">
                  <List aria-hidden className="size-5 text-primary" />
                  {bn ? 'টেবিল তালিকা' : 'Table List'}
                </span>
                <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary tabular">
                  {fittingFreeCount} {bn ? 'টি খালি' : 'free'}
                </span>
              </summary>
              <div className="border-t border-line p-4 sm:p-5">
                <fieldset>
                  <legend className="sr-only">{bn ? 'টেবিল সমূহ' : 'Tables'}</legend>
                  <div className="space-y-4">
                    {groupedTables.map(([seats, groupTables]) => (
                      <div key={seats} className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                          {seats} {bn ? 'আসন' : seats === 1 ? 'seat' : 'seats'}
                        </p>
                        <div className="space-y-2">
                          {groupTables.map((table) => {
                            const selected = table.state === 'selected';
                            const interactive =
                              table.state === 'free' || table.state === 'selected';
                            const shortCode = shortTableCode(table.code);
                            const statusText =
                              table.state === 'selected'
                                ? bn
                                  ? 'নির্বাচিত'
                                  : 'Selected'
                                : table.state === 'free'
                                  ? bn
                                    ? 'খালি'
                                    : 'Free'
                                  : table.state === 'booked'
                                    ? bn
                                      ? 'বুকড'
                                      : 'Booked'
                                    : bn
                                      ? 'ছোট'
                                      : 'Too small';

                            return (
                              <label
                                key={table.id}
                                className={cn(
                                  'flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
                                  interactive ? 'cursor-pointer' : 'cursor-not-allowed opacity-60',
                                  selected
                                    ? 'border-primary bg-primary-soft/60 ring-1 ring-primary/25'
                                    : table.state === 'free'
                                      ? 'border-line bg-surface hover:border-primary/40 hover:bg-surface-alt/50'
                                      : 'border-line/60 bg-surface-alt/50',
                                )}
                              >
                                <input
                                  type="radio"
                                  name="table-choice"
                                  className="sr-only"
                                  checked={selected}
                                  disabled={!interactive}
                                  onChange={() => handleSelectTable(table.id)}
                                />
                                <span className="flex min-w-0 items-center gap-3">
                                  <span
                                    className={cn(
                                      'grid size-8 shrink-0 place-items-center rounded-xl',
                                      selected
                                        ? 'bg-primary text-action-fg'
                                        : 'bg-surface-alt text-muted',
                                    )}
                                  >
                                    <UtensilsCrossed className="size-4" aria-hidden />
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm font-bold text-fg tabular">
                                      {bn ? `টেবিল ${shortCode}` : `Table ${shortCode}`}
                                    </span>
                                    {shortCode !== table.code ? (
                                      <span className="block truncate text-xs text-muted tabular">
                                        {table.code}
                                      </span>
                                    ) : null}
                                  </span>
                                </span>
                                <span
                                  className={cn(
                                    'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                                    selected && 'bg-primary text-action-fg',
                                    table.state === 'free' && 'bg-emerald-500/12 text-emerald-700',
                                    table.state === 'booked' && 'bg-rose-500/12 text-rose-700',
                                    table.state === 'too-small' && 'bg-surface-alt text-muted',
                                  )}
                                >
                                  {statusText}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </fieldset>
              </div>
            </details>
          ) : null}

          <section className="bg-surface shadow-1 ring-1 ring-line rounded-3xl p-4 sm:p-5 space-y-4">
            <Field
              label={bookingCopy('Note for the venue')}
              htmlFor="table-note"
              optional
              hint="Allergies, a high chair, a birthday"
            >
              <TextArea
                id="table-note"
                value={note}
                maxLength={500}
                rows={2}
                onChange={(event) => setNote(event.target.value)}
              />
            </Field>

            {summary}

            <Button
              size="lg"
              block
              pending={nav.pending}
              disabled={!canBook || !chosen}
              onClick={goToCheckout}
            >
              {chosen && startsAt
                ? `${bn ? 'চালিয়ে যান' : 'Continue'} · ${chosen.code} · ${formatIsoTime(startsAt, bookingCopy.lang)}`
                : bookingCopy('Pick a time')}
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}
