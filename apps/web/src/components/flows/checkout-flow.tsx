'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { OfflineTickets } from '@/components/trips/offline-tickets';
import {
  CircleCheck,
  CircleX,
  CreditCard,
  Info,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
} from '@/components/ui/icons';
import { ApiError } from '@/lib/api';
import { describeConflictDetails } from '@/lib/booking';
import type { CheckoutDto } from '@coastline/api-contracts';
import {
  PAYMENT_METHODS,
  answerSandbox,
  clearDraft,
  holdDraft,
  loadDraft,
  payHeld,
  placedFromCheckout,
  type CheckoutDraft,
  type PaymentMethodId,
  type PlacedBooking,
} from '@/lib/checkout';
import { cn } from '@/lib/cn';
import { formatIsoTime, formatMoney } from '@/lib/format';
import { Button, buttonClass } from '@/components/ui/button';
import { Card, DetailRows } from '@/components/ui/display';
import { EmptyState, Notice, Skeleton } from '@/components/ui/feedback-states';
import { useAuthPrompt, useSession } from '@/components/patterns/session';
import { FlowShell } from '@/components/patterns/booking-flow-shell';
import { OrderSummary } from '@/components/patterns/order-summary';
import { useOnline } from '@/components/patterns/visitor-nav';
import { useLanguage } from '@/components/patterns/language';

type Phase = 'review' | 'contact' | 'pay' | 'gateway' | 'done';

type Pick = (en: string, bn: string) => string;

function errorText(error: unknown, t: Pick): string {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      const conflict = describeConflictDetails(error.details);
      return conflict
        ? t(
            `Someone booked ${conflict} a moment ago. Go back and pick another option.`,
            `এইমাত্র অন্য কেউ ${conflict} বুক করেছেন। ফিরে গিয়ে অন্য একটি বেছে নিন।`,
          )
        : t(
            `${error.message} Go back and pick another option.`,
            `${error.message} ফিরে গিয়ে অন্য একটি বেছে নিন।`,
          );
    }
    return error.message;
  }
  return t(
    'We could not reach Coastline. Nothing was charged. Check your connection and try again.',
    'কোস্টলাইনে সংযোগ করা যায়নি। কোনো টাকা কাটা হয়নি। সংযোগ দেখে আবার চেষ্টা করুন।',
  );
}

export function CheckoutFlow({ draftId }: { draftId: string }) {
  const { user } = useSession();
  const { requireAuth } = useAuthPrompt();
  const online = useOnline();
  const [draft, setDraft] = useState<CheckoutDraft | null | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>('review');
  const [method, setMethod] = useState<PaymentMethodId>('BKASH');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [declined, setDeclined] = useState(false);
  const [placed, setPlaced] = useState<PlacedBooking | null>(null);
  /** The server's hold for sunbeds and stays, once the visitor first pays. */
  const [held, setHeld] = useState<CheckoutDto | null>(null);
  const [priceChanged, setPriceChanged] = useState(false);
  const { lang, t } = useLanguage();
  const money = (minor: number, currency?: string) => formatMoney(minor, currency, lang);

  useEffect(() => setDraft(loadDraft(draftId)), [draftId]);

  if (draft === undefined) {
    return (
      <div className="page max-w-[640px] space-y-4 py-8" aria-busy>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  if (draft === null && !placed) {
    return (
      <div className="page max-w-[640px] py-10">
        <EmptyState
          title={t('This checkout has expired', 'এই চেকআউটের মেয়াদ শেষ')}
          body={t(
            'Checkouts last while this tab is open. Start the booking again; nothing was charged.',
            'ট্যাব খোলা থাকা পর্যন্ত চেকআউট থাকে। আবার বুকিং শুরু করুন; কোনো টাকা কাটা হয়নি।',
          )}
          action={{ label: t('Back to Explore', 'অন্বেষণে ফিরে যান'), href: '/' }}
        />
      </div>
    );
  }

  const free = (draft?.totalMinor ?? 0) === 0;
  const review = t('Review', 'পর্যালোচনা');
  const contact = t('Contact', 'যোগাযোগ');
  const doneStep = t('Done', 'সম্পন্ন');
  const steps = free
    ? [review, contact, doneStep]
    : [review, contact, t('Pay', 'পরিশোধ'), doneStep];
  const stepIndex =
    phase === 'review' ? 0 : phase === 'contact' ? 1 : phase === 'done' ? steps.length - 1 : 2;

  function finish(result: PlacedBooking) {
    if (draft) clearDraft(draft.id);
    setPlaced(result);
    setPhase('done');
  }

  /** Nothing to pay (a table without a deposit): the hold confirms at once. */
  async function submit() {
    if (!draft) return;
    if (!user) {
      requireAuth(
        () => void submit(),
        t('Sign in to complete your booking.', 'বুকিং সম্পন্ন করতে সাইন ইন করুন।'),
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const checkout = await holdDraft(draft);
      setHeld(checkout);
      if (checkout.status === 'CONFIRMED') {
        finish(placedFromCheckout(checkout));
      } else {
        // The server asks for a payment after all (a deposit was added).
        setPriceChanged(true);
        setPhase('pay');
      }
    } catch (caught) {
      setError(errorText(caught, t));
      setPhase(free ? 'contact' : 'pay');
    } finally {
      setSubmitting(false);
    }
  }

  /** Hold once, then open the charge on the gateway. */
  async function startHeldPayment() {
    if (!draft) return;
    if (!user) {
      requireAuth(
        () => void startHeldPayment(),
        t('Sign in to complete your booking.', 'বুকিং সম্পন্ন করতে সাইন ইন করুন।'),
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    setDeclined(false);
    try {
      let checkout = held;
      if (!checkout) {
        checkout = await holdDraft(draft);
        setHeld(checkout);
        if (checkout.status === 'CONFIRMED') {
          finish(placedFromCheckout(checkout));
          return;
        }
        // design.md 7.8: stop and show the server's total before charging it.
        if (checkout.totalMinor !== draft.totalMinor) {
          setPriceChanged(true);
          return;
        }
      }
      const paying = await payHeld(checkout.ref, method);
      setHeld(paying);
      if (paying.status === 'CONFIRMED') {
        finish(placedFromCheckout(paying));
      } else if (paying.gateway) {
        setPhase('gateway');
      }
    } catch (caught) {
      setError(errorText(caught, t));
    } finally {
      setSubmitting(false);
    }
  }

  async function answerGateway(outcome: 'approve' | 'decline') {
    const step = held?.gateway;
    if (!step) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await answerSandbox(step.externalRef, outcome);
      setHeld(result);
      if (result.status === 'CONFIRMED') {
        finish(placedFromCheckout(result));
        return;
      }
      setDeclined(outcome === 'decline');
      setPhase('pay');
    } catch (caught) {
      setError(errorText(caught, t));
      setPhase('pay');
    } finally {
      setSubmitting(false);
    }
  }

  if (phase === 'done' && placed) {
    const shownTotal = draft?.totalMinor ?? placed.totalMinor;
    return (
      <div className="page max-w-[640px] py-12">
        <div className="text-center">
          <div className="mx-auto grid size-20 place-items-center rounded-3xl bg-emerald-500/10 text-emerald-500 shadow-lg shadow-emerald-500/10 border border-emerald-500/20">
            <CircleCheck aria-hidden className="size-10" />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold text-fg">
            {t('Booking Confirmed!', 'বুকিং নিশ্চিত হয়েছে!')}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {t(
              'Your digital pass is ready in Trips. Show the QR ticket at the venue.',
              'আপনার ডিজিটাল পাস ট্রিপে প্রস্তুত। জায়গায় পৌঁছে কিউআর টিকিট দেখান।',
            )}
          </p>
        </div>
        <OfflineTickets refreshRef={placed.ref} />
        <div className="mt-8 rounded-3xl border border-line bg-surface p-6 shadow-xl">
          <DetailRows
            rows={[
              {
                label: t('Booking Reference', 'বুকিং রেফারেন্স'),
                value: <span className="font-mono font-bold text-fg">{placed.ref}</span>,
              },
              ...(draft ? [{ label: t('Booking', 'বুকিং'), value: draft.title }] : []),
              ...(placed.totalMinor > 0
                ? [
                    {
                      label: t('Amount Paid', 'পরিশোধিত অর্থ'),
                      value: money(placed.totalMinor, placed.currency),
                      strong: true,
                    },
                    {
                      label: t('Payment purpose', 'পেমেন্টের উদ্দেশ্য'),
                      value: placed.purpose ?? 'FULL',
                    },
                    {
                      label: t('Payment Gateway', 'পেমেন্ট গেটওয়ে'),
                      value: <span className="font-mono">{placed.provider ?? '—'}</span>,
                    },
                  ]
                : [{ label: t('Paid now', 'এখন পরিশোধ'), value: t('Nothing', 'কিছু না') }]),
            ]}
          />
        </div>
        {placed.totalMinor !== shownTotal ? (
          <Notice
            tone="info"
            icon={Info}
            className="mt-4"
            title={t('The final amount differs', 'চূড়ান্ত অর্থ ভিন্ন')}
          >
            {t(
              `The provider's current price was ${money(placed.totalMinor, placed.currency)} instead of ${money(shownTotal, placed.currency)}. The receipt in Trips shows what was recorded.`,
              `সেবাদাতার বর্তমান দাম ছিল ${money(placed.totalMinor, placed.currency)}, ${money(shownTotal, placed.currency)} নয়। ট্রিপের রসিদে যা রেকর্ড হয়েছে তা দেখানো আছে।`,
            )}
          </Notice>
        ) : null}
        <div className="mt-6 grid gap-3">
          <Link
            href={`/trips/${encodeURIComponent(placed.ref)}`}
            className="flex items-center justify-center rounded-2xl bg-action-bg px-6 py-4 font-bold text-action-fg shadow-lg shadow-primary/25 hover:bg-action-bg/90 transition-all"
          >
            {t('Open Digital Ticket & QR Pass →', 'ডিজিটাল টিকিট ও কিউআর পাস খুলুন →')}
          </Link>
          <Link
            href="/"
            className="flex items-center justify-center rounded-2xl border border-line bg-surface-alt px-6 py-3.5 font-semibold text-fg hover:bg-surface transition-all"
          >
            {t('Keep Exploring Bangladesh', 'বাংলাদেশ ঘুরে দেখতে থাকুন')}
          </Link>
        </div>
      </div>
    );
  }

  if (!draft) return null;

  const summary = (
    <OrderSummary
      service={draft.service}
      title={draft.title}
      subtitle={draft.subtitle}
      when={draft.when}
      lines={draft.lines}
      totalMinor={draft.totalMinor}
      currency={draft.currency}
      payNowLabel={draft.payNowLabel}
      cancellation={draft.cancellation}
      emptyHint={t('Nothing to pay now.', 'এখন কিছু পরিশোধ করতে হবে না।')}
      lang={lang}
    />
  );
  const canBook = user?.role === 'TOURIST';
  const step = held?.gateway ?? null;
  const methodLabel =
    PAYMENT_METHODS.find((item) => item.id === (step?.method ?? method))?.label ?? method;
  const payMinor = held?.totalMinor ?? draft.totalMinor;
  const payCurrency = held?.currency ?? draft.currency;
  const heldUntil =
    held?.status === 'PENDING_PAYMENT' && held.holdExpiresAt
      ? formatIsoTime(held.holdExpiresAt, lang)
      : null;

  const footer =
    phase === 'review' ? (
      <Button size="lg" block onClick={() => setPhase('contact')}>
        {t('Continue', 'চালিয়ে যান')}
      </Button>
    ) : phase === 'contact' ? (
      free ? (
        <Button
          size="lg"
          block
          loading={submitting}
          disabled={!canBook || !online}
          onClick={() => void submit()}
        >
          {t('Confirm booking', 'বুকিং নিশ্চিত করুন')}
        </Button>
      ) : (
        <Button size="lg" block disabled={!canBook} onClick={() => setPhase('pay')}>
          {t('Continue to payment', 'পেমেন্টে যান')}
        </Button>
      )
    ) : phase === 'pay' ? (
      <Button
        size="lg"
        block
        loading={submitting}
        disabled={!canBook || !online}
        onClick={() => {
          setPriceChanged(false);
          void startHeldPayment();
        }}
      >
        {t(`Pay ${money(payMinor, payCurrency)}`, `${money(payMinor, payCurrency)} পরিশোধ করুন`)}
      </Button>
    ) : (
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="lg"
          variant="secondary"
          disabled={submitting}
          onClick={() => void answerGateway('decline')}
        >
          {t('Decline', 'প্রত্যাখ্যান')}
        </Button>
        <Button size="lg" loading={submitting} onClick={() => void answerGateway('approve')}>
          {t('Approve', 'অনুমোদন')}
        </Button>
      </div>
    );

  return (
    <FlowShell
      title={t('Checkout', 'চেকআউট')}
      step={stepIndex}
      steps={steps}
      onBack={() => setPhase(phase === 'gateway' ? 'pay' : phase === 'pay' ? 'contact' : 'review')}
      exitHref={draft.backHref}
      summary={phase === 'review' ? undefined : summary}
      footer={footer}
    >
      {!canBook ? (
        <Notice
          tone="warn"
          icon={Info}
          className="mb-5"
          title={t('Switch to a visitor account to book', 'বুক করতে ভিজিটর অ্যাকাউন্টে যান')}
        >
          {t(
            'You are using a staff account. Open the account menu to switch.',
            'আপনি কর্মীর অ্যাকাউন্ট ব্যবহার করছেন। বদলাতে অ্যাকাউন্ট মেনু খুলুন।',
          )}
        </Notice>
      ) : null}
      {!online ? (
        <Notice
          tone="warn"
          icon={TriangleAlert}
          className="mb-5"
          title={t('You are offline', 'আপনি অফলাইনে')}
        >
          {t(
            'Booking needs a connection. Your choices are kept on this screen.',
            'বুকিংয়ের জন্য সংযোগ লাগবে। আপনার বাছাই এই স্ক্রিনে রাখা আছে।',
          )}
        </Notice>
      ) : null}
      {error ? (
        <Notice
          tone="danger"
          icon={CircleX}
          className="mb-5"
          title={t('Booking not completed', 'বুকিং সম্পন্ন হয়নি')}
        >
          {error}{' '}
          <Link href={draft.backHref} className="font-semibold text-fg underline">
            {t('Change booking', 'বুকিং বদলান')}
          </Link>
        </Notice>
      ) : null}
      {declined && phase === 'pay' ? (
        <Notice
          tone="warn"
          icon={CircleX}
          className="mb-5"
          title={t('Payment declined', 'পেমেন্ট প্রত্যাখ্যাত')}
        >
          {heldUntil
            ? t(
                `Nothing was charged. Your booking is held until ${heldUntil}. Try again or choose another method.`,
                `কোনো টাকা কাটা হয়নি। আপনার বুকিং ${heldUntil} পর্যন্ত রাখা আছে। আবার চেষ্টা করুন বা অন্য পদ্ধতি বেছে নিন।`,
              )
            : t(
                'Nothing was charged and nothing was booked. Try again or choose another method.',
                'কোনো টাকা কাটা হয়নি, কিছু বুকও হয়নি। আবার চেষ্টা করুন বা অন্য পদ্ধতি বেছে নিন।',
              )}
        </Notice>
      ) : null}
      {priceChanged && held && phase === 'pay' ? (
        <Notice
          tone="info"
          icon={Info}
          className="mb-5"
          title={t('The price has changed', 'দাম বদলেছে')}
        >
          {t(
            `The provider's current price is ${money(held.totalMinor, held.currency)} instead of ${money(draft.totalMinor, draft.currency)}. Nothing was charged. Pay the new total to continue, or change your booking.`,
            `সেবাদাতার বর্তমান দাম ${money(held.totalMinor, held.currency)}, ${money(draft.totalMinor, draft.currency)} নয়। কোনো টাকা কাটা হয়নি। চালিয়ে যেতে নতুন মোট পরিশোধ করুন, অথবা বুকিং বদলান।`,
          )}
        </Notice>
      ) : null}
      {heldUntil && phase === 'pay' && !declined ? (
        <Notice
          tone="info"
          icon={Info}
          className="mb-5"
          title={t(`Held for you until ${heldUntil}`, `${heldUntil} পর্যন্ত আপনার জন্য রাখা আছে`)}
        >
          {t(
            'Pay before then to keep it. After that it is released and nothing is charged.',
            'রাখতে চাইলে এর আগে পরিশোধ করুন। এরপর এটি ছেড়ে দেওয়া হবে এবং কোনো টাকা কাটা হবে না।',
          )}
        </Notice>
      ) : null}

      {phase === 'review' ? (
        <div className="space-y-4">
          {summary}
          <p className="text-body-sm text-muted">
            {t(
              'Prices are set by the provider. Coastline earns a commission from the provider on each booking; there is no extra fee for you.',
              'দাম ঠিক করেন সেবাদাতা। প্রতিটি বুকিংয়ে কোস্টলাইন সেবাদাতার কাছ থেকে কমিশন পায়; আপনাকে বাড়তি কোনো ফি দিতে হয় না।',
            )}
          </p>
        </div>
      ) : phase === 'contact' ? (
        <div className="space-y-4">
          <Card className="p-5">
            <p className="text-label text-muted">{t('Booking for', 'যার নামে বুকিং')}</p>
            <p className="mt-1 text-title-sm">{user?.name ?? t('Guest', 'অতিথি')}</p>
            {user?.email ? <p className="text-body-sm text-muted">{user.email}</p> : null}
          </Card>
          <p className="text-body-sm text-muted">
            {t(
              'The provider sees your name with the booking. Updates appear in Trips. Phone contact arrives with sign-in.',
              'সেবাদাতা বুকিংয়ের সঙ্গে আপনার নাম দেখবেন। হালনাগাদ ট্রিপে দেখা যাবে। ফোনে যোগাযোগ সাইন-ইন চালুর পর আসবে।',
            )}
          </p>
        </div>
      ) : phase === 'pay' ? (
        <fieldset>
          <legend className="mb-3 text-label">{t('Pay with', 'যেভাবে পরিশোধ করবেন')}</legend>
          <div className="grid gap-2">
            {PAYMENT_METHODS.map((item) => {
              const Icon = item.id === 'CARD' ? CreditCard : Smartphone;
              const selected = method === item.id;
              return (
                <label
                  key={item.id}
                  className={cn(
                    'flex min-h-16 cursor-pointer items-center gap-3 rounded-md border px-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
                    selected
                      ? 'border-primary bg-primary-soft'
                      : 'border-line bg-surface hover:bg-surface-alt',
                  )}
                >
                  <input
                    type="radio"
                    name="method"
                    checked={selected}
                    onChange={() => setMethod(item.id)}
                    className="size-5 accent-[var(--primary)]"
                  />
                  <Icon aria-hidden className="size-6 text-muted" />
                  <span className="flex-1">
                    <span className="block text-label">{item.label}</span>
                    <span className="block text-caption text-muted">{item.hint}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className="mt-4 flex gap-2 text-body-sm text-muted">
            <ShieldCheck aria-hidden className="size-5 flex-none" />
            {t(
              'You confirm the payment on the gateway screen. Coastline never asks for card numbers, PINs or one-time codes.',
              'গেটওয়ে স্ক্রিনে আপনি পেমেন্ট নিশ্চিত করবেন। কোস্টলাইন কখনো কার্ড নম্বর, পিন বা ওটিপি চায় না।',
            )}
          </p>
        </fieldset>
      ) : (
        <section
          aria-labelledby="gateway-title"
          className="overflow-hidden rounded-lg border-2 border-line bg-surface"
        >
          <header className="flex items-center justify-between gap-3 border-b border-line bg-surface-alt px-5 py-3">
            <p id="gateway-title" className="text-label">
              {t('Payment gateway', 'পেমেন্ট গেটওয়ে')}
            </p>
            <span className="font-mono text-caption text-muted">
              {t('Provider', 'প্রদানকারী')}: {step?.provider ?? 'SANDBOX'}
            </span>
          </header>
          <div className="space-y-4 p-5">
            <DetailRows
              rows={[
                { label: t('Merchant', 'মার্চেন্ট'), value: 'Coastline' },
                { label: t('Method', 'পদ্ধতি'), value: methodLabel },
                { label: t('For', 'যার জন্য'), value: draft.title },
                ...(step
                  ? [
                      {
                        label: t('Reference', 'রেফারেন্স'),
                        value: <span className="font-mono">{step.externalRef}</span>,
                      },
                    ]
                  : []),
                {
                  label: t('Amount', 'পরিমাণ'),
                  value: step
                    ? money(step.amountMinor, step.currency)
                    : money(draft.totalMinor, draft.currency),
                  strong: true,
                },
              ]}
            />
            <Notice tone="info" icon={Info}>
              {t(
                'This is the sandbox gateway. Approving records the payment and no money moves. It never asks for card numbers, PINs or one-time codes.',
                'এটি স্যান্ডবক্স গেটওয়ে। অনুমোদন করলে পেমেন্ট রেকর্ড হয়, কোনো টাকা লেনদেন হয় না। এটি কখনো কার্ড নম্বর, পিন বা ওটিপি চায় না।',
              )}
            </Notice>
          </div>
        </section>
      )}
    </FlowShell>
  );
}
