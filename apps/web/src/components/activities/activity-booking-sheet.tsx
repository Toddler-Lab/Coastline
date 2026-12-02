'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
} from '@/components/ui/icons';
import type {
  ListingDetailDto,
  OfferingBookingDto,
  OfferingSlotDto,
} from '@coastline/api-contracts';
import type { ActivityItem, ActivitySlot } from '@/lib/activities-data';
import { clientApi, ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/cn';

function buildDateChoices(): Array<{ key: string; label: string; sub: string }> {
  const now = new Date();
  return [0, 1, 2, 3].map((offset) => {
    const d = new Date(now.getTime() + offset * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    const label =
      offset === 0
        ? 'Today'
        : offset === 1
          ? 'Tomorrow'
          : d.toLocaleDateString('en-US', { weekday: 'short' });
    const sub = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { key, label, sub };
  });
}

function formatSlotTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dhaka',
  });
}

export function ActivityBookingPanel({
  activity,
  liveListing,
  onDone,
}: {
  activity: ActivityItem;
  liveListing?: ListingDetailDto | null;
  onDone?: () => void;
}) {
  const dates = useMemo(() => buildDateChoices(), []);
  const [selectedDate, setSelectedDate] = useState(dates[0].key);
  const [liveSlots, setLiveSlots] = useState<ActivitySlot[] | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState(activity.slots[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    ref: string;
    isLive: boolean;
    ticketCode?: string;
  } | null>(null);

  const primaryOffering = liveListing?.offerings[0] ?? null;

  useEffect(() => {
    if (!liveListing || !primaryOffering) return;
    let cancelled = false;
    clientApi<OfferingSlotDto[]>(
      `/listings/${encodeURIComponent(liveListing.slug)}/availability?date=${encodeURIComponent(selectedDate)}&offeringId=${encodeURIComponent(primaryOffering.id)}`,
    )
      .then((rows) => {
        if (cancelled) return;
        const mapped: ActivitySlot[] = rows.map((s) => ({
          id: s.id,
          time: formatSlotTime(s.startsAt),
          label: `${formatSlotTime(s.startsAt)}`,
          remaining: s.remaining,
        }));
        setLiveSlots(mapped);
        if (mapped.length > 0) {
          setSelectedSlotId(mapped[0].id);
        }
      })
      .catch(() => {
        if (!cancelled) setLiveSlots(null);
      });
    return () => {
      cancelled = true;
    };
  }, [liveListing, primaryOffering, selectedDate]);

  const slots = liveSlots && liveSlots.length > 0 ? liveSlots : activity.slots;
  const selectedSlot = slots.find((s) => s.id === selectedSlotId) ?? slots[0];
  const unitPriceMinor = primaryOffering?.priceMinor ?? activity.priceMinor;
  const currency = primaryOffering?.currency ?? activity.currency;
  const maxQty = Math.max(1, Math.min(8, selectedSlot?.remaining ?? 4));
  const clampedQty = Math.min(quantity, maxQty);
  const totalMinor = unitPriceMinor * clampedQty;

  const handleConfirm = async () => {
    setErrorMsg(null);
    if (liveListing && primaryOffering && liveSlots && liveSlots.length > 0 && selectedSlot) {
      setSubmitting(true);
      try {
        const draft = await clientApi<OfferingBookingDto>('/bookings', {
          method: 'POST',
          body: JSON.stringify({
            listingId: liveListing.id,
            offeringId: primaryOffering.id,
            slotId: selectedSlot.id,
            quantity: clampedQty,
            ...(note.trim() ? { note: note.trim() } : {}),
          }),
        });
        const paid = await clientApi<OfferingBookingDto>(
          `/bookings/${encodeURIComponent(draft.publicRef)}/pay`,
          {
            method: 'POST',
            body: JSON.stringify({ method: 'BKASH' }),
          },
        );
        setConfirmed({
          ref: paid.publicRef,
          isLive: true,
          ticketCode: paid.ticket?.payload,
        });
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError ? err.message : 'Could not complete reservation. Try again.',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const code = `ACT-${activity.slug.slice(0, 4).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
    setConfirmed({ ref: code, isLive: false });
  };

  if (confirmed) {
    return (
      <div className="activity-reveal space-y-4 rounded-2xl border border-success/35 bg-success/10 p-5">
        <div className="flex items-start gap-3">
          <div className="grid size-10 flex-none place-items-center rounded-full bg-success/20 text-success">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-fg">
              {confirmed.isLive ? 'Booking Confirmed (Sandbox)' : 'Reservation Preview Ready'}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Reference <span className="font-mono font-bold text-fg">{confirmed.ref}</span> ·{' '}
              {selectedDate} · {selectedSlot?.label}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/70 p-3.5">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-fg">{activity.title}</p>
            <p className="text-xs text-muted">
              {clampedQty} × {activity.priceUnitLabel} ·{' '}
              <span className="font-bold text-primary">
                {formatMoney(totalMinor, currency)}
              </span>
            </p>
            <p className="text-[11px] text-muted">
              {confirmed.isLive
                ? 'Confirmed via SANDBOX payment. Ticket saved to Trips.'
                : 'UI Preview — open listing detail to book live slots.'}
            </p>
          </div>
          <div className="grid size-12 flex-none place-items-center rounded-xl bg-primary-soft text-primary">
            <QrCode className="size-6" />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setConfirmed(null)}
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-fg transition-colors hover:border-primary/50"
          >
            Book Another
          </button>
          {confirmed.isLive ? (
            <Link
              href="/trips"
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-action-bg px-4 text-xs font-bold text-action-fg transition-colors hover:bg-primary-hover"
            >
              View in Trips
            </Link>
          ) : onDone ? (
            <button
              type="button"
              onClick={onDone}
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-action-bg px-4 text-xs font-bold text-action-fg transition-colors hover:bg-primary-hover"
            >
              Done
            </button>
          ) : (
            <Link
              href="/activities"
              className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-action-bg px-4 text-xs font-bold text-action-fg transition-colors hover:bg-primary-hover"
            >
              More Activities
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Step 1: Date */}
      <div>
        <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Calendar className="size-3.5 text-primary" />
          Choose date
        </label>
        <div className="grid grid-cols-4 gap-2">
          {dates.map((d) => {
            const active = selectedDate === d.key;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => setSelectedDate(d.key)}
                className={cn(
                  'flex flex-col items-center rounded-xl border px-2 py-2 text-center transition-all duration-200 active:scale-95',
                  active
                    ? 'border-primary bg-primary-soft text-fg shadow-sm'
                    : 'border-line bg-surface/50 text-muted hover:border-primary/40 hover:text-fg',
                )}
              >
                <span className="text-xs font-bold">{d.label}</span>
                <span className="text-[11px] opacity-80">{d.sub}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Time Slot / Departure */}
      <div>
        <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Clock className="size-3.5 text-primary" />
          Choose {activity.bookingMode === 'ENTRY' ? 'entry window' : 'time slot'}
        </label>
        <div className="space-y-2">
          {slots.map((slot) => {
            const active = slot.id === selectedSlot?.id;
            const soldOut = slot.remaining <= 0;
            return (
              <button
                key={slot.id}
                type="button"
                disabled={soldOut}
                onClick={() => {
                  setSelectedSlotId(slot.id);
                  setQuantity((q) => Math.min(q, Math.max(1, slot.remaining)));
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 active:scale-[0.99] disabled:opacity-45',
                  active
                    ? 'border-primary bg-primary-soft text-fg shadow-sm'
                    : 'border-line bg-surface/50 text-muted hover:border-primary/40 hover:text-fg',
                )}
              >
                <span className="flex items-center gap-2 text-xs font-semibold text-fg">
                  <span>{slot.label}</span>
                  {slot.popular ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-sun/15 px-2 py-0.5 text-[10px] font-bold text-sun">
                      <Sparkles className="size-2.5" />
                      Popular
                    </span>
                  ) : null}
                </span>
                <span className="tabular text-[11px] font-semibold text-primary">
                  {soldOut ? 'Full' : `${slot.remaining} left`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 3: Quantity stepper */}
      <div className="flex items-center justify-between rounded-xl border border-line bg-surface/50 px-3.5 py-2.5">
        <div>
          <p className="text-xs font-semibold text-fg">
            Quantity ({activity.priceUnitLabel})
          </p>
          <p className="text-[11px] text-muted">
            {formatMoney(unitPriceMinor, currency)} each
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={clampedQty <= 1}
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="grid size-10 place-items-center rounded-xl border border-line bg-surface text-fg transition-all hover:border-primary/50 disabled:opacity-40 active:scale-95"
          >
            <Minus className="size-4" />
          </button>
          <span className="tabular w-7 text-center text-sm font-bold text-fg">
            {clampedQty}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={clampedQty >= maxQty}
            onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
            className="grid size-10 place-items-center rounded-xl border border-line bg-surface text-fg transition-all hover:border-primary/50 disabled:opacity-40 active:scale-95"
          >
            <Plus className="size-4" />
          </button>
        </div>
      </div>

      {/* Optional pickup / note */}
      <div>
        <label htmlFor="activity-note" className="mb-1.5 block text-xs font-semibold text-muted">
          Pickup point or note (optional)
        </label>
        <input
          id="activity-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Laboni Point arch, 2 adults"
          className="h-11 w-full rounded-xl border border-line bg-surface/70 px-3.5 text-sm text-fg placeholder:text-muted/70 focus:border-primary focus:outline-none"
        />
      </div>

      {errorMsg ? (
        <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
          {errorMsg}
        </p>
      ) : null}

      {/* Total & CTA */}
      <div className="space-y-3 border-t border-line pt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-muted">
            Total ({clampedQty} × {formatMoney(unitPriceMinor, currency)})
          </span>
          <span className="tabular text-xl font-extrabold text-fg">
            {formatMoney(totalMinor, currency)}
          </span>
        </div>

        <button
          type="button"
          disabled={submitting || (selectedSlot?.remaining ?? 0) <= 0}
          onClick={handleConfirm}
          className="flex min-h-12 w-full items-center justify-center rounded-xl bg-action-bg px-5 text-sm font-bold text-action-fg shadow-md transition-all duration-200 hover:bg-primary-hover active:scale-[0.98] disabled:opacity-50"
        >
          {submitting
            ? 'Confirming...'
            : `Reserve Activity · ${formatMoney(totalMinor, currency)}`}
        </button>

        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 size-3.5 flex-none text-primary" />
          <span>{activity.cancellationText}</span>
        </p>
      </div>
    </div>
  );
}
