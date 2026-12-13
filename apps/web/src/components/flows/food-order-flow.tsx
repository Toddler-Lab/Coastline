'use client';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, NavLink } from '@/components/ui/progress-line';
import { ArrowRight, Clock, Umbrella, UtensilsCrossed } from '@/components/ui/icons';
import type {
  DeliverableBedDto,
  DeliverableTableDto,
  DiningVenueDetail,
  OrderDto,
  OrderItemDto,
} from '@coastline/api-contracts';
import { MAX_FOOD_ITEM_QUANTITY, MAX_FOOD_ORDER_LINES } from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { saveDraft } from '@/lib/checkout';
import { cartTotalMinor, orderableItems } from '@/lib/dining/delivery';
import { formatIsoTime, formatMoney, hoursRange, toDhaka } from '@/lib/format';
import { sunbedPickerHref } from '@/lib/places';
import { Button, buttonClass } from '@/components/ui/button';
import { ChoiceGroup, Stepper } from '@/components/ui/display';
import { Field, TextArea } from '@/components/ui/field';
import { EmptyState, ErrorState, Notice, Skeleton } from '@/components/ui/feedback-states';
import { useSession } from '@/components/patterns/session';
import { BookingAccessNotice } from './booking-access-notice';
import { FlowShell } from '@/components/patterns/booking-flow-shell';
import { OrderSummary } from '@/components/patterns/order-summary';

const STEPS = ['Deliver to', 'Choose food'];

type DeliveryTarget =
  | { key: string; kind: 'sunbed'; bed: DeliverableBedDto }
  | { key: string; kind: 'table'; table: DeliverableTableDto };

type TargetsState =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | {
      state: 'ready';
      targets: DeliveryTarget[];
      upcomingHere: OrderItemDto[];
      otherBeachBeds: DeliverableBedDto[];
    };

export function FoodOrderFlow({
  venue,
  backHref,
  initialReservationId,
}: {
  venue: DiningVenueDetail;
  backHref: string;
  initialReservationId?: string;
}) {
  const bookingCopy = useBookingCopy();
  const nav = useNavigate();
  const { user } = useSession();
  const canBook = user?.role === 'TOURIST';
  const [step, setStep] = useState(0);
  const [targetsState, setTargetsState] = useState<TargetsState>({ state: 'loading' });
  const [targetKey, setTargetKey] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const [openNow, setOpenNow] = useState(true);

  const loadTargets = useCallback(async () => {
    if (!canBook) {
      setTargetsState({ state: 'ready', targets: [], upcomingHere: [], otherBeachBeds: [] });
      return;
    }
    setTargetsState({ state: 'loading' });
    try {
      const [allBeds, allTables] = await Promise.all([
        venue.deliveryEnabled
          ? clientApi<DeliverableBedDto[]>('/dining/delivery/beds')
          : Promise.resolve<DeliverableBedDto[]>([]),
        venue.reservationsEnabled
          ? clientApi<DeliverableTableDto[]>('/dining/delivery/tables')
          : Promise.resolve<DeliverableTableDto[]>([]),
      ]);

      const bedsHere = allBeds.filter((bed) => bed.beachPointCode === venue.beachPointCode);
      const otherBeachBeds = allBeds.filter((bed) => bed.beachPointCode !== venue.beachPointCode);
      const tablesHere = allTables.filter(
        (table) => table.venueId === venue.id || table.venueCode === venue.code,
      );

      const targets: DeliveryTarget[] = [
        ...tablesHere.map((table) => ({
          key: `table:${table.reservationId}`,
          kind: 'table' as const,
          table,
        })),
        ...bedsHere.map((bed) => ({
          key: `sunbed:${bed.orderItemId}`,
          kind: 'sunbed' as const,
          bed,
        })),
      ];

      let upcomingHere: OrderItemDto[] = [];
      if (targets.length === 0 && venue.deliveryEnabled && venue.beachPointCode) {
        try {
          const ordersPayload = await clientApi<OrderDto[] | { orders: OrderDto[] }>('/orders/me');
          const orders = Array.isArray(ordersPayload)
            ? ordersPayload
            : (ordersPayload.orders ?? []);
          const nowMs = Date.now();
          upcomingHere = orders
            .filter((order) => order.status === 'CONFIRMED')
            .flatMap((order) => order.items ?? [])
            .filter(
              (item) =>
                item.beachPointCode === venue.beachPointCode &&
                item.status === 'RESERVED' &&
                new Date(item.startAt).getTime() > nowMs,
            )
            .sort((a, b) => a.startAt.localeCompare(b.startAt));
        } catch {
          // Best-effort lookup; never block food ordering on /orders/me failure.
        }
      }

      setTargetsState({ state: 'ready', targets, upcomingHere, otherBeachBeds });
      const preferredKey = initialReservationId ? `table:${initialReservationId}` : null;
      setTargetKey((current) => {
        if (preferredKey && targets.some((t) => t.key === preferredKey)) return preferredKey;
        if (current && targets.some((t) => t.key === current)) return current;
        return targets[0]?.key ?? null;
      });
    } catch (error) {
      setTargetsState({
        state: 'error',
        message:
          error instanceof ApiError
            ? error.message
            : bookingCopy('Your sunbed bookings could not be checked.'),
      });
    }
  }, [
    venue.id,
    venue.code,
    venue.beachPointCode,
    venue.deliveryEnabled,
    venue.reservationsEnabled,
    canBook,
    initialReservationId,
  ]);

  useEffect(() => {
    void loadTargets();
    const hour = toDhaka(new Date()).getUTCHours();
    setOpenNow(venue.openHour <= hour && hour < venue.closeHour);
  }, [loadTargets, venue.openHour, venue.closeHour]);

  const items = useMemo(() => orderableItems(venue), [venue]);
  const lines = items.filter((item) => (quantities[item.id] ?? 0) > 0);
  const totalMinor = cartTotalMinor(items, quantities);
  const selected =
    targetsState.state === 'ready'
      ? (targetsState.targets.find((item) => item.key === targetKey) ?? null)
      : null;

  const when = selected
    ? selected.kind === 'table'
      ? `To table ${selected.table.tableCode} · ${venue.name}`
      : `To sunbed ${selected.bed.sunbedCode} · ${selected.bed.beachPointName}`
    : venue.reservationsEnabled && !venue.deliveryEnabled
      ? 'To your booked table'
      : bookingCopy('To your booked sunbed');

  const cancellation =
    bookingCopy.lang === 'bn'
      ? 'রান্না শুরু হওয়ার আগে বিনামূল্যে বাতিল করুন।'
      : 'Cancel free until the kitchen starts preparing.';
  const draftLines = lines.map((item) => ({
    label: `${quantities[item.id]} × ${item.name}`,
    amountMinor: item.priceMinor * (quantities[item.id] ?? 0),
  }));

  function setQuantity(id: string, value: number) {
    setQuantities((current) => {
      const next = { ...current, [id]: value };
      const used = Object.values(next).filter((quantity) => quantity > 0).length;
      return used > MAX_FOOD_ORDER_LINES ? current : next;
    });
  }

  function goToCheckout() {
    if (!selected || lines.length === 0) return;
    const body =
      selected.kind === 'table'
        ? {
            reservationId: selected.table.reservationId,
            venueId: venue.id,
            lines: lines.map((item) => ({ menuItemId: item.id, quantity: quantities[item.id] ?? 0 })),
            note: note.trim() || undefined,
          }
        : {
            orderItemId: selected.bed.orderItemId,
            venueId: venue.id,
            lines: lines.map((item) => ({ menuItemId: item.id, quantity: quantities[item.id] ?? 0 })),
            note: note.trim() || undefined,
          };

    const id = saveDraft({
      service: 'food',
      title: venue.name,
      subtitle:
        selected.kind === 'table'
          ? 'Food served to your table'
          : 'Food delivered to your sunbed',
      when,
      lines: draftLines,
      totalMinor,
      currency: venue.currency,
      cancellation,
      backHref: `${backHref}/book?mode=order${selected.kind === 'table' ? `&reservation=${encodeURIComponent(selected.table.reservationId)}` : ''}`,
      request: {
        kind: 'food',
        body,
      },
    });
    nav.push(`/checkout/${id}`);
  }

  const summary = (
    <OrderSummary
      lang={bookingCopy.lang}
      service="food"
      title={venue.name}
      subtitle={
        selected?.kind === 'table'
          ? bookingCopy.lang === 'bn'
            ? 'আপনার টেবিলে খাবার পরিবেশন'
            : 'Served to your table'
          : bookingCopy('Delivery to your sunbed')
      }
      when={when}
      lines={draftLines}
      totalMinor={totalMinor}
      cancellation={cancellation}
      emptyHint="Add something from the menu."
    />
  );

  const noTargets = targetsState.state === 'ready' && targetsState.targets.length === 0;

  return (
    <FlowShell
      title={`Order from ${venue.name}`}
      step={step}
      steps={STEPS}
      onBack={() => setStep(0)}
      exitHref={backHref}
      summary={summary}
      footer={
        step === 0 ? (
          <Button size="lg" block disabled={!selected} onClick={() => setStep(1)}>
            {bookingCopy('Choose food')}
          </Button>
        ) : (
          <Button
            size="lg"
            block
            pending={nav.pending}
            disabled={!canBook || !selected || lines.length === 0}
            onClick={goToCheckout}
          >
            {lines.length === 0
              ? bookingCopy('Add an item')
              : `Continue · ${formatMoney(totalMinor, undefined, bookingCopy.lang)}`}
          </Button>
        )
      }
    >
      <BookingAccessNotice
        className="mb-5"
        staffTitle="Switch to a visitor account to order"
        staffBody="Food goes to a visitor's booked sunbed or table. Open the account menu to switch."
      />
      {!openNow ? (
        <Notice
          tone="warn"
          icon={Clock}
          className="mb-5"
          title={bookingCopy('The kitchen is closed now')}
        >
          {bookingCopy('It delivers')}{' '}
          {hoursRange(venue.openHour, venue.closeHour, bookingCopy.lang)}.
        </Notice>
      ) : null}

      {step === 0 ? (
        targetsState.state === 'loading' ? (
          <Skeleton className="h-24" />
        ) : targetsState.state === 'error' ? (
          <ErrorState message={targetsState.message} onRetry={() => void loadTargets()} />
        ) : noTargets ? (
          targetsState.upcomingHere.length > 0 ? (
            <EmptyState
              icon={Clock}
              title={
                bookingCopy.lang === 'bn'
                  ? 'আপনার সানবেড স্লট এখনো শুরু হয়নি'
                  : 'Your sunbed slot has not started yet'
              }
              body={
                bookingCopy.lang === 'bn'
                  ? `আপনার সানবেড ${targetsState.upcomingHere[0]!.sunbedCode} (${venue.beachPointName ?? targetsState.upcomingHere[0]!.beachPointName}) বুক করা আছে ${formatIsoTime(targetsState.upcomingHere[0]!.startAt, 'bn')} থেকে। স্লট শুরু হলে বা বিচ ডেস্কে চেক-ইন করার পর এখান থেকে খাবার অর্ডার করতে পারবেন।`
                  : `Your sunbed ${targetsState.upcomingHere[0]!.sunbedCode} at ${venue.beachPointName ?? targetsState.upcomingHere[0]!.beachPointName} starts at ${formatIsoTime(targetsState.upcomingHere[0]!.startAt, 'en')}. Food ordering opens when your slot begins or once you check in at the beach desk.`
              }
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <NavLink pendingStyle="button" href="/trips" className={buttonClass('primary')}>
                    {bookingCopy.lang === 'bn' ? 'আমার ট্রিপ দেখুন' : 'View in Trips'}
                  </NavLink>
                  {venue.beachPointCode ? (
                    <NavLink pendingStyle="button"
                      href={sunbedPickerHref({ code: venue.beachPointCode })}
                      className={buttonClass('secondary')}
                    >
                      {bookingCopy('Book a sunbed')}
                    </NavLink>
                  ) : null}
                </div>
              }
            />
          ) : targetsState.otherBeachBeds.length > 0 && !venue.reservationsEnabled ? (
            <EmptyState
              icon={Umbrella}
              title={
                bookingCopy.lang === 'bn'
                  ? 'আপনার সক্রিয় সানবেড অন্য সৈকতে'
                  : 'Your active sunbed is at another beach'
              }
              body={
                bookingCopy.lang === 'bn'
                  ? `আপনার সানবেড ${targetsState.otherBeachBeds[0]!.sunbedCode} (${targetsState.otherBeachBeds[0]!.beachPointName}) সক্রিয় আছে, কিন্তু ${venue.name} শুধু ${venue.beachPointName ?? 'নিজস্ব সৈকতে'} ডেলিভারি দেয়।`
                  : `Your active sunbed ${targetsState.otherBeachBeds[0]!.sunbedCode} is at ${targetsState.otherBeachBeds[0]!.beachPointName}, while ${venue.name} only delivers to ${venue.beachPointName ?? 'its own beach'}.`
              }
              action={
                venue.beachPointCode ? (
                  <NavLink pendingStyle="button"
                    href={sunbedPickerHref({ code: venue.beachPointCode })}
                    className={buttonClass('primary')}
                  >
                    {bookingCopy('Book a sunbed')}
                  </NavLink>
                ) : null
              }
            />
          ) : venue.reservationsEnabled && !venue.deliveryEnabled ? (
            <EmptyState
              icon={UtensilsCrossed}
              title={
                bookingCopy.lang === 'bn'
                  ? 'এখানে একটি টেবিল বুক করা দরকার'
                  : 'You need a table reservation here'
              }
              body={
                bookingCopy.lang === 'bn'
                  ? `আপনার সক্রিয় বা আসন্ন টেবিল বুকিংয়ে খাবার অর্ডার করতে প্রথমে ${venue.name}-এ একটি টেবিল রিজার্ভ করুন।`
                  : `Reserve a table at ${venue.name} first, then order your meal straight to your table.`
              }
              action={
                <NavLink pendingStyle="button" href={`${backHref}/book?mode=table`} className={buttonClass('primary')}>
                  {bookingCopy.lang === 'bn' ? 'টেবিল রিজার্ভ করুন' : 'Reserve a table'}
                </NavLink>
              }
            />
          ) : venue.reservationsEnabled && venue.deliveryEnabled ? (
            <EmptyState
              icon={UtensilsCrossed}
              title={
                bookingCopy.lang === 'bn'
                  ? 'কিভাবে অর্ডার করতে চান?'
                  : 'How would you like to dine?'
              }
              body={
                bookingCopy.lang === 'bn'
                  ? `${venue.name}-এ খাবার অর্ডার করতে একটি টেবিল রিজার্ভ করুন অথবা ${venue.beachPointName ?? 'সৈকতে'} সানবেড বুক করুন।`
                  : `Reserve a table at ${venue.name} to dine in, or book a sunbed${venue.beachPointName ? ` at ${venue.beachPointName}` : ''} for beach delivery.`
              }
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <NavLink pendingStyle="button" href={`${backHref}/book?mode=table`} className={buttonClass('primary')}>
                    {bookingCopy.lang === 'bn' ? 'টেবিল রিজার্ভ করুন' : 'Reserve a table'}
                  </NavLink>
                  {venue.beachPointCode ? (
                    <NavLink pendingStyle="button"
                      href={sunbedPickerHref({ code: venue.beachPointCode })}
                      className={buttonClass('secondary')}
                    >
                      {bookingCopy('Book a sunbed')}
                    </NavLink>
                  ) : null}
                </div>
              }
            />
          ) : (
            <EmptyState
              icon={Umbrella}
              title={bookingCopy('You need a sunbed booking here')}
              body={`Food is delivered to a sunbed you have booked${venue.beachPointName ? ` at ${venue.beachPointName}` : ''}, during your booked hours.`}
              action={
                venue.beachPointCode ? (
                  <NavLink pendingStyle="button"
                    href={sunbedPickerHref({ code: venue.beachPointCode })}
                    className={buttonClass('primary')}
                  >
                    {bookingCopy('Book a sunbed')}
                  </NavLink>
                ) : null
              }
            />
          )
        ) : (
          <div className="space-y-4">
            <ChoiceGroup
              name="deliveryTarget"
              legend={
                venue.reservationsEnabled && venue.deliveryEnabled
                  ? bookingCopy.lang === 'bn'
                    ? 'আপনার টেবিল বা সানবেড'
                    : 'Your table or sunbed'
                  : venue.reservationsEnabled
                    ? bookingCopy.lang === 'bn'
                      ? 'আপনার টেবিল'
                      : 'Your table'
                    : 'Your sunbed'
              }
              value={targetKey}
              onChange={setTargetKey}
              columns={2}
              options={targetsState.targets.map((item) =>
                item.kind === 'table'
                  ? {
                      value: item.key,
                      label: `Table ${item.table.tableCode}`,
                      hint: `${item.table.partySize} ${item.table.partySize === 1 ? 'guest' : 'guests'} · ${formatIsoTime(item.table.startAt, bookingCopy.lang)}–${formatIsoTime(item.table.endAt, bookingCopy.lang)}${item.table.status === 'CHECKED_IN' ? bookingCopy(' · checked in') : ''}`,
                    }
                  : {
                      value: item.key,
                      label: `Sunbed ${item.bed.sunbedCode}`,
                      hint: `${item.bed.beachPointName} · until ${formatIsoTime(item.bed.endAt, bookingCopy.lang)}${item.bed.status === 'CHECKED_IN' ? bookingCopy(' · checked in') : ''}`,
                    },
              )}
            />
            {venue.reservationsEnabled ? (
              <NavLink
                href={`${backHref}/book?mode=table`}
                className="flex items-center justify-between gap-3 rounded-md bg-surface px-4 py-3 text-body-sm ring-1 ring-line transition-colors hover:bg-surface-alt"
              >
                <span className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-primary-soft text-primary">
                    <UtensilsCrossed aria-hidden className="size-4" />
                  </span>
                  <span>
                    <span className="block font-semibold text-ink">
                      {bookingCopy.lang === 'bn'
                        ? 'নতুন টেবিল রিজার্ভ করুন'
                        : 'Reserve a new table'}
                    </span>
                    <span className="block text-caption text-muted">
                      {bookingCopy.lang === 'bn'
                        ? 'আগে টেবিল নিশ্চিত করতে চান?'
                        : 'Need a table first? Pick a time and party size.'}
                    </span>
                  </span>
                </span>
                <ArrowRight aria-hidden className="size-4 shrink-0 text-muted" />
              </NavLink>
            ) : null}
          </div>
        )
      ) : items.length === 0 ? (
        <EmptyState
          title={bookingCopy('Nothing on the menu right now')}
          body="Try again later or pick another venue."
        />
      ) : (
        <div className="space-y-6">
          <ul className="divide-y divide-line rounded-md border border-line bg-surface">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-body">{item.name}</p>
                  {item.description ? (
                    <p className="text-body-sm text-muted">{item.description}</p>
                  ) : null}
                  <p className="tabular text-body-sm">
                    {formatMoney(item.priceMinor, item.currency, bookingCopy.lang)}
                  </p>
                </div>
                <Stepper
                  label={item.name}
                  value={quantities[item.id] ?? 0}
                  min={0}
                  max={MAX_FOOD_ITEM_QUANTITY}
                  onChange={(value) => setQuantity(item.id, value)}
                />
              </li>
            ))}
          </ul>
          <Field
            label={bookingCopy('Note for the kitchen')}
            htmlFor="food-note"
            optional
            hint="Less spicy, extra lemon"
          >
            <TextArea
              id="food-note"
              value={note}
              maxLength={300}
              rows={2}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          <div className="lg:hidden">{summary}</div>
        </div>
      )}
    </FlowShell>
  );
}
