'use client';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Clock, Minus, Plus, ShieldCheck, Sparkles } from '@/components/ui/icons';
import type { ListingDetailDto, OfferingSlotDto } from '@coastline/api-contracts';
import type { ActivityItem } from '@/lib/activities-data';
import { clientApi } from '@/lib/api';
import { saveDraft } from '@/lib/checkout';
import { cn } from '@/lib/cn';
import { addDays, dhakaDateKey, formatMoney, localizeDigits } from '@/lib/format';
import { listingHref, activityListingId } from '@/lib/places';
import { useLanguage } from '@/components/patterns/language';

function buildDateChoices(lang: 'en' | 'bn'): Array<{ key: string; label: string; sub: string }> {
  const today = dhakaDateKey();
  return [0, 1, 2, 3].map((offset) => {
    const key = addDays(today, offset);
    const d = new Date(`${key}T12:00:00+06:00`);
    const label =
      offset === 0
        ? 'Today'
        : offset === 1
          ? 'Tomorrow'
          : d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
              weekday: 'short',
              timeZone: 'Asia/Dhaka',
            });
    const sub = d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'Asia/Dhaka',
    });
    return { key, label, sub };
  });
}

function formatSlotTime(iso: string, lang: 'en' | 'bn' = 'en'): string {
  return new Date(iso).toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dhaka',
  });
}

function priceUnitText(unit: string): string {
  switch (unit) {
    case 'PER_TICKET':
      return 'ticket';
    case 'PER_SEAT':
      return 'seat';
    case 'PER_BOOKING':
      return 'booking';
    case 'PER_HOUR':
      return 'hour';
    case 'PER_PACKAGE':
      return 'package';
    default:
      return 'person';
  }
}

function serviceKeyForType(type?: string) {
  if (type === 'BOAT') return 'boats' as const;
  if (type === 'RIDE') return 'rides' as const;
  if (type === 'TICKET') return 'tickets' as const;
  if (type === 'TOUR') return 'tours' as const;
  return 'activities' as const;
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
  const bookingCopy = useBookingCopy();
  const router = useRouter();
  const { lang, t } = useLanguage();
  const dates = useMemo(() => buildDateChoices(bookingCopy.lang), [bookingCopy.lang]);
  const [selectedDate, setSelectedDate] = useState(dates[0].key);
  const [selectedOfferingId, setSelectedOfferingId] = useState<string>(
    liveListing?.offerings[0]?.id ?? '',
  );
  const [liveSlots, setLiveSlots] = useState<OfferingSlotDto[] | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const offerings = liveListing?.offerings ?? [];
  const primaryOffering =
    offerings.find((o) => o.id === selectedOfferingId) ?? offerings[0] ?? null;

  useEffect(() => {
    if (!liveListing || !primaryOffering) return;
    let cancelled = false;
    setLoadingSlots(true);
    clientApi<OfferingSlotDto[]>(
      `/listings/${encodeURIComponent(liveListing.slug)}/availability?date=${encodeURIComponent(selectedDate)}&offeringId=${encodeURIComponent(primaryOffering.id)}`,
    )
      .then((rows) => {
        if (cancelled) return;
        const nowMs = Date.now();
        const available = rows.filter((s) => !s.isBlocked && Date.parse(s.startsAt) > nowMs);
        setLiveSlots(available);
        const firstOpen = available.find((s) => s.remaining > 0) ?? available[0];
        setSelectedSlotId(firstOpen?.id ?? '');
      })
      .catch(() => {
        if (!cancelled) setLiveSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [liveListing, primaryOffering, selectedDate]);

  const slots = liveSlots ?? [];
  const selectedSlot = slots.find((s) => s.id === selectedSlotId) ?? slots[0] ?? null;
  const unitPriceMinor = primaryOffering?.priceMinor ?? activity.priceMinor;
  const currency = primaryOffering?.currency ?? activity.currency;
  const minQty = primaryOffering?.minQty ?? 1;
  const offeringMax = primaryOffering?.maxQty ?? 8;
  const maxQty = Math.max(
    minQty,
    Math.min(offeringMax, selectedSlot ? Math.max(1, selectedSlot.remaining) : offeringMax),
  );
  const clampedQty = Math.max(minQty, Math.min(quantity, maxQty));
  const totalMinor = unitPriceMinor * clampedQty;

  const bookingMode = liveListing?.bookingMode ?? activity.bookingMode;
  const slotHeading =
    bookingMode === 'ENTRY'
      ? t('Choose entry window', 'প্রবেশের সময় বেছে নিন')
      : bookingMode === 'DEPARTURE'
        ? t('Choose departure', 'যাত্রার সময় বেছে নিন')
        : t('Choose time slot', 'সময় বেছে নিন');
  const unitLabel = primaryOffering
    ? priceUnitText(primaryOffering.priceUnit)
    : activity.priceUnitLabel;

  const cancellationPolicy = liveListing?.cancellationPolicy;
  const cancellationCopy = cancellationPolicy
    ? t(
        `Free cancellation up to ${cancellationPolicy.freeUntilHours} hours before start; ${cancellationPolicy.lateRefundPercent}% refund later.`,
        `শুরুর ${localizeDigits(cancellationPolicy.freeUntilHours, lang)} ঘণ্টা আগে পর্যন্ত বিনা খরচে বাতিল; এরপর ${localizeDigits(cancellationPolicy.lateRefundPercent, lang)}% রিফান্ড।`,
      )
    : activity.cancellationText;

  const handleCheckout = () => {
    setErrorMsg(null);
    if (!liveListing || !primaryOffering) {
      setErrorMsg(
        t(
          'Live booking is unavailable for this listing right now.',
          'এই মুহূর্তে এই লিস্টিংয়ে লাইভ বুকিং পাওয়া যাচ্ছে না।',
        ),
      );
      return;
    }
    if (!selectedSlot || selectedSlot.remaining < clampedQty) {
      setErrorMsg(
        t(
          'Please pick an available time slot with enough spots.',
          'পর্যাপ্ত সিট আছে এমন একটি সময় বেছে নিন।',
        ),
      );
      return;
    }

    const slotTime = formatSlotTime(selectedSlot.startsAt, bookingCopy.lang);
    const draftId = saveDraft({
      service: serviceKeyForType(liveListing.type),
      title: liveListing.title,
      subtitle: `${liveListing.spotName ?? liveListing.destinationName} · ${liveListing.providerName}`,
      when: `${selectedDate} · ${slotTime}`,
      lines: [
        {
          label: `${liveListing.title} — ${primaryOffering.name}`,
          detail: `${formatMoney(unitPriceMinor, currency, bookingCopy.lang)} × ${clampedQty} ${unitLabel}`,
          amountMinor: totalMinor,
        },
      ],
      totalMinor,
      currency,
      cancellation: cancellationCopy,
      backHref: listingHref(activityListingId(liveListing.slug)),
      request: {
        kind: 'activity',
        body: {
          listingId: liveListing.id,
          offeringId: primaryOffering.id,
          slotId: selectedSlot.id,
          quantity: clampedQty,
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      },
    });
    onDone?.();
    router.push(`/checkout/${draftId}`);
  };

  return (
    <div className="space-y-5">
      {/* Offering variant selector when multiple packages exist */}
      {offerings.length > 1 ? (
        <div>
          <label className="mb-2 block text-xs font-semibold text-muted">
            {t('Choose option', 'প্যাকেজ বেছে নিন')}
          </label>
          <div className="space-y-2">
            {offerings.map((off) => {
              const active = off.id === primaryOffering?.id;
              return (
                <button
                  key={off.id}
                  type="button"
                  onClick={() => setSelectedOfferingId(off.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all',
                    active
                      ? 'border-primary bg-primary-soft font-semibold text-fg'
                      : 'border-line bg-surface/50 text-muted hover:border-primary/40 hover:text-fg',
                  )}
                >
                  <span>{off.name}</span>
                  <span className="tabular font-bold text-primary">
                    {formatMoney(off.priceMinor, off.currency, lang)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Step 1: Date (Asia/Dhaka) */}
      <div>
        <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Calendar className="size-3.5 text-primary" />
          {t('Choose date', 'তারিখ বেছে নিন')}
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
                <span className="text-xs font-bold"> {bookingCopy(d.label)} </span>
                <span className="text-[11px] opacity-80">{d.sub}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Time Slot / Departure / Entry Window */}
      <div>
        <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Clock className="size-3.5 text-primary" />
          {slotHeading}
        </label>
        {loadingSlots ? (
          <p className="rounded-xl border border-line bg-surface/50 px-3.5 py-3 text-xs text-muted">
            {t('Checking availability…', 'সময় দেখা হচ্ছে…')}
          </p>
        ) : slots.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface/50 px-3.5 py-3 text-xs text-muted">
            {t(
              'No departures or slots left for this date. Try Tomorrow.',
              'এই তারিখে কোনো স্লট বাকি নেই। আগামীকাল চেষ্টা করুন।',
            )}
          </p>
        ) : (
          <div className="space-y-2">
            {slots.map((slot, idx) => {
              const active = slot.id === selectedSlot?.id;
              const soldOut = slot.remaining <= 0;
              return (
                <button
                  key={slot.id}
                  type="button"
                  disabled={soldOut}
                  onClick={() => {
                    setSelectedSlotId(slot.id);
                    setQuantity((q) => Math.max(minQty, Math.min(q, Math.max(1, slot.remaining))));
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 active:scale-[0.99] disabled:opacity-45',
                    active
                      ? 'border-primary bg-primary-soft text-fg shadow-sm'
                      : 'border-line bg-surface/50 text-muted hover:border-primary/40 hover:text-fg',
                  )}
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-fg">
                    <span>{formatSlotTime(slot.startsAt, bookingCopy.lang)}</span>
                    {idx === 0 && !soldOut ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-warn/15 px-2 py-0.5 text-[10px] font-bold text-warn">
                        <Sparkles className="size-2.5" />
                        {t('Next', 'পরবর্তী')}
                      </span>
                    ) : null}
                  </span>
                  <span className="tabular text-[11px] font-semibold text-primary">
                    {soldOut
                      ? t('Full', 'পূর্ণ')
                      : t(`${slot.remaining} left`, `${localizeDigits(slot.remaining, lang)} বাকি`)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Step 3: Quantity stepper */}
      <div className="flex items-center justify-between rounded-xl border border-line bg-surface/50 px-3.5 py-2.5">
        <div>
          <p className="text-xs font-semibold text-fg">
            {t('Quantity', 'সংখ্যা')} ({unitLabel})
          </p>
          <p className="text-[11px] text-muted">
            {formatMoney(unitPriceMinor, currency, lang)} {t('each', 'প্রতি')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={t('Decrease quantity', 'সংখ্যা কমান')}
            disabled={clampedQty <= minQty}
            onClick={() => setQuantity((q) => Math.max(minQty, q - 1))}
            className="grid size-10 place-items-center rounded-xl border border-line bg-surface text-fg transition-all hover:border-primary/50 disabled:opacity-40 active:scale-95"
          >
            <Minus className="size-4" />
          </button>
          <span className="tabular w-7 text-center text-sm font-bold text-fg">
            {localizeDigits(clampedQty, lang)}
          </span>
          <button
            type="button"
            aria-label={t('Increase quantity', 'সংখ্যা বাড়ান')}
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
          {bookingMode === 'DEPARTURE'
            ? t('Boarding ghat or pickup note (optional)', 'বোর্ডিং ঘাট বা নোট (ঐচ্ছিক)')
            : t('Note for operator (optional)', 'অপারেটরের জন্য নোট (ঐচ্ছিক)')}
        </label>
        <input
          id="activity-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            bookingMode === 'DEPARTURE'
              ? 'e.g. Reserve Bazar ghat, 2 adults'
              : 'e.g. 2 adults, arriving 15 min early'
          }
          className="h-11 w-full rounded-xl border border-line bg-surface/70 px-3.5 text-sm text-fg placeholder:text-muted/70 focus:border-primary focus:outline-none"
        />
      </div>

      {errorMsg ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {errorMsg}
        </p>
      ) : null}

      {/* Total & Checkout CTA */}
      <div className="space-y-3 border-t border-line pt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-muted">
            {t('Total', 'মোট')} ({localizeDigits(clampedQty, lang)} ×{' '}
            {formatMoney(unitPriceMinor, currency, lang)})
          </span>
          <span className="tabular text-xl font-extrabold text-fg">
            {formatMoney(totalMinor, currency, lang)}
          </span>
        </div>

        <button
          type="button"
          disabled={!liveListing || !selectedSlot || selectedSlot.remaining < clampedQty}
          onClick={handleCheckout}
          className="flex min-h-12 w-full items-center justify-center rounded-xl bg-action-bg px-5 text-sm font-bold text-action-fg shadow-md transition-all duration-200 hover:bg-primary-hover active:scale-[0.98] disabled:opacity-50"
        >
          {t('Continue to checkout', 'চেকআউটে যান')} · {formatMoney(totalMinor, currency, lang)}
        </button>

        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 size-3.5 flex-none text-primary" />
          <span>{cancellationCopy}</span>
        </p>
      </div>
    </div>
  );
}
