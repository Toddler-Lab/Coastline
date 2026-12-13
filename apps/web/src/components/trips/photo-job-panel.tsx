'use client';
import { useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import type { PhotoJobDto } from '@coastline/api-contracts';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/badge';
import { Card, DetailRows, Money } from '@/components/ui/display';
import { Field, Input, Select, TextArea } from '@/components/ui/field';
import { Check } from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { saveJobDraft } from '@/lib/checkout';
import {
  disputeJob as apiDisputeJob,
  reviewJob as apiReviewJob,
  selectJobPhotos as apiSelectJobPhotos,
  sendJobMessage as apiSendJobMessage,
} from '@/lib/photographers';
import { estimatedTotal, galleryImages, type Package } from '@/components/photographers/demo-data';

const GALLERY_SIZE = 24;
const DEFAULT_SELECTION = 20;
const photo = (name: string) => `/media/places/${name}.webp`;

function packageOf(job: PhotoJobDto): Package {
  return {
    id: job.id,
    name: job.packageName ?? 'Photography session',
    unit:
      job.priceUnit === 'PER_PHOTO' ? 'photo' : job.priceUnit === 'PER_HOUR' ? 'hour' : 'package',
    price: job.unitPriceMinor,
    count: job.includedCount,
    extra: job.extraUnitPriceMinor,
    duration: '',
    delivery: '',
    format: '',
  };
}

function balanceDraftHref(job: PhotoJobDto) {
  return `/checkout/${saveJobDraft(
    'photo',
    job.publicRef,
    'Photography balance',
    Math.max(0, (job.finalTotalMinor ?? job.estimatedTotalMinor) - job.depositMinor),
    job.shootDate,
  )}`;
}

/**
 * Tourist actions on one photo job, shown on the trip detail: preview gallery and selection,
 * balance unlock through the held checkout, messages, dispute and review. The job is the
 * server's; the panel keeps the latest copy returned by each action.
 */
export function PhotoJobPanel({
  job: initial,
  onChange,
}: {
  job: PhotoJobDto;
  onChange?: (job: PhotoJobDto) => void;
}) {
  const bookingCopy = useBookingCopy();
  const nav = useNavigate();
  const [job, setJob] = useState(initial);
  const [selected, setSelected] = useState<number[]>(() =>
    Array.from(
      { length: Math.min(initial.selectedCount ?? DEFAULT_SELECTION, GALLERY_SIZE) },
      (_, i) => i,
    ),
  );
  const [message, setMessage] = useState('');
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  function update(next: PhotoJobDto) {
    setJob(next);
    onChange?.(next);
    // Re-render the server parts of the trip (checkout button, payments, rows); client state is kept.
    nav.refresh();
  }

  const settled = job.status === 'SETTLED';
  const showGallery = job.status === 'DELIVERED' || settled;
  const pack = packageOf(job);
  const selectedCount = selected.length;
  const finalTotal = estimatedTotal(pack, selectedCount);
  const balance = finalTotal - job.depositMinor;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = message.trim();
    if (!text) return;
    setBusy(true);
    try {
      update(await apiSendJobMessage(job.publicRef, { body: text }));
      setMessage('');
      setNotice(`${bookingCopy('Message sent on')} ${job.publicRef}.`);
    } catch {
      setNotice(bookingCopy('The message could not be sent. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function unlock() {
    setBusy(true);
    try {
      const updated = await apiSelectJobPhotos(job.publicRef, { selectedCount });
      update(updated);
      if (updated.status !== 'SETTLED') {
        nav.push(balanceDraftHref(updated));
        return;
      }
      setNotice(bookingCopy('Selection settled. Your files are unlocked.'));
    } catch {
      setNotice(bookingCopy('Your selection could not be saved. Nothing was charged. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function dispute(e: React.FormEvent) {
    e.preventDefault();
    const text = reason.trim();
    if (!text) return;
    setBusy(true);
    try {
      update(await apiDisputeJob(job.publicRef, { reason: text }));
      setDisputeOpen(false);
      setNotice(
        bookingCopy('Report received. An admin will review the delivery before settlement.'),
      );
    } catch {
      setNotice(bookingCopy('The report could not be sent. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function review(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const rating = Number(
      (e.currentTarget.elements.namedItem('shoot-rating') as HTMLSelectElement | null)?.value ?? 5,
    );
    setBusy(true);
    try {
      update(await apiReviewJob(job.publicRef, { rating }));
      setNotice(bookingCopy('Thanks, your review is saved.'));
    } catch {
      setNotice(bookingCopy('Your review could not be saved. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5" aria-label={bookingCopy('Photo shoot')}>
      {notice ? (
        <p role="status" className="text-body-sm text-muted">
          {notice}
        </p>
      ) : null}

      {job.status === 'DISPUTED' ? (
        <Card className="p-5">
          <StatusBadge tone="warn" label={bookingCopy('Report received')} />
          <p className="mt-2 text-body-sm text-muted">
            {job.disputeReason ? `“${job.disputeReason}” · ` : ''}
            {job.disputeResolution ??
              bookingCopy('An admin is reviewing this delivery before settlement.')}
          </p>
        </Card>
      ) : null}

      {showGallery ? (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-title">{bookingCopy('Your preview gallery')}</h3>
              <span className="text-body-sm text-muted">
                {selectedCount} {bookingCopy('selected')} · {GALLERY_SIZE}{' '}
                {bookingCopy('sample previews')}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from(
                { length: GALLERY_SIZE },
                (_, i) => galleryImages[i % galleryImages.length],
              ).map((image, i) => (
                <button
                  key={`${image}-${i}`}
                  type="button"
                  disabled={settled || busy}
                  aria-label={`${selected.includes(i) ? bookingCopy('Deselect') : bookingCopy('Select')} ${bookingCopy('photo')} ${i + 1}`}
                  aria-pressed={selected.includes(i)}
                  className={cn(
                    'relative aspect-[4/5] overflow-hidden rounded-md border-2 text-fg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
                    selected.includes(i) ? 'border-primary' : 'border-transparent',
                  )}
                  onClick={() =>
                    setSelected(
                      selected.includes(i) ? selected.filter((n) => n !== i) : [...selected, i],
                    )
                  }
                >
                  <img
                    src={photo(image)}
                    alt={`${bookingCopy('Destination gallery sample')} ${i + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  {!settled && (
                    <span className="absolute inset-0 grid place-items-center bg-scrim/30 text-label text-on-primary">
                      <span className="-rotate-12 rounded-md bg-fg/70 px-2 py-1 text-center text-caption text-bg">
                        {bookingCopy('COASTLINE · PREVIEW')}
                      </span>
                    </span>
                  )}
                  <span
                    className={cn(
                      'absolute right-2 top-2 grid size-7 place-items-center rounded-full',
                      selected.includes(i)
                        ? 'bg-action-bg text-action-fg'
                        : 'border border-line bg-surface',
                    )}
                  >
                    {selected.includes(i) && <Check aria-hidden className="size-4" />}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-body-sm text-muted">
              {bookingCopy(
                'Destination photos stand in for a private gallery. Watermark removal and file delivery here are visual previews only.',
              )}
            </p>
          </div>
          <Card className="p-5 lg:sticky lg:top-28">
            <h3 className="text-title">
              {settled ? bookingCopy('Your receipt') : bookingCopy('Your selection')}
            </h3>
            <p className="mt-1 text-body-sm text-muted">
              {pack.unit === 'photo'
                ? bookingCopy('Per-photo pricing')
                : pack.unit === 'hour'
                  ? bookingCopy('One hour of coverage')
                  : `${pack.count} ${bookingCopy('photos included')}`}
            </p>
            <DetailRows
              className="mt-4"
              rows={[
                {
                  label: bookingCopy('Selected photos'),
                  value: settled ? (job.selectedCount ?? selectedCount) : selectedCount,
                },
                {
                  label: bookingCopy('Final total'),
                  value: (
                    <Money
                      lang={bookingCopy.lang}
                      minor={settled ? (job.finalTotalMinor ?? finalTotal) : finalTotal}
                    />
                  ),
                },
                {
                  label: bookingCopy('Deposit paid'),
                  value: <Money lang={bookingCopy.lang} minor={job.depositMinor} />,
                },
                ...(settled
                  ? []
                  : [
                      {
                        label: balance < 0 ? bookingCopy('Demo refund') : bookingCopy('Balance'),
                        value: <Money lang={bookingCopy.lang} minor={Math.abs(balance)} />,
                        strong: true,
                      },
                    ]),
              ]}
            />
            <p className="mt-3 text-body-sm text-muted">
              {bookingCopy('Provider: SANDBOX · No money moves.')}
            </p>
            {settled ? (
              <>
                <StatusBadge
                  className="mt-4"
                  tone="success"
                  label={bookingCopy('Files unlocked')}
                />
                {!job.reviewedAt ? (
                  <form className="mt-5 space-y-3" onSubmit={review}>
                    <Field label={bookingCopy('Rate your shoot')} htmlFor="shoot-rating">
                      <Select id="shoot-rating" defaultValue="5">
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n} {bookingCopy('stars')}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Button type="submit" block pending={busy || nav.pending}>
                      {bookingCopy('Save review')}
                    </Button>
                  </form>
                ) : (
                  <p className="mt-4 text-body-sm text-success">
                    {bookingCopy('Thanks, review saved.')}
                  </p>
                )}
              </>
            ) : (
              <>
                <Button className="mt-4 w-full" pending={busy || nav.pending} disabled={!selectedCount} onClick={unlock}>
                  {balance < 0
                    ? bookingCopy('Preview refund & unlock')
                    : bookingCopy('Settle balance & unlock')}
                </Button>
                {disputeOpen ? (
                  <form className="mt-3 space-y-3" onSubmit={dispute}>
                    <Field label={bookingCopy('What went wrong?')} htmlFor="shoot-dispute">
                      <TextArea
                        id="shoot-dispute"
                        required
                        maxLength={500}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />
                    </Field>
                    <Button type="submit" variant="secondary" block disabled={busy}>
                      {bookingCopy('Submit report')}
                    </Button>
                  </form>
                ) : (
                  <Button
                    variant="text"
                    className="mt-2 w-full"
                    onClick={() => setDisputeOpen(true)}
                  >
                    {bookingCopy('Report a delivery problem')}
                  </Button>
                )}
              </>
            )}
          </Card>
        </div>
      ) : null}

      {job.status !== 'CANCELLED' ? (
        <Card className="p-5">
          <h3 className="text-title-sm">{bookingCopy('Messages')}</h3>
          {job.messages.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {job.messages.map((m) => (
                <li key={m.id} className="rounded-md bg-surface-alt/60 p-3 text-body-sm">
                  <p className="text-caption text-muted">
                    {m.senderName} · {formatDateTime(m.createdAt, bookingCopy.lang)}
                  </p>
                  <p>{m.body}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-body-sm text-muted">{bookingCopy('No messages yet.')}</p>
          )}
          <form className="mt-4 flex items-end gap-2" onSubmit={send}>
            <Field
              label={bookingCopy('Message your photographer')}
              htmlFor="shoot-message"
              className="min-w-0 flex-1"
            >
              <Input
                id="shoot-message"
                required
                maxLength={500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={bookingCopy('Let’s meet by the beach entrance…')}
              />
            </Field>
            <Button type="submit" variant="secondary" disabled={busy}>
              {bookingCopy('Send message')}
            </Button>
          </form>
        </Card>
      ) : null}
    </section>
  );
}
