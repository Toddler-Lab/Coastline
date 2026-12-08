'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, LogIn, Search } from '@/components/ui/icons';
import type { DeskLookupDto, PortalBookingEngine } from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { RESERVATION_STATUS_LABELS, reservationStatusTone } from '@/lib/dining/admin';
import { formatDateKey, formatDateTime, formatMoney, formatTimeRange } from '@/lib/format';
import { orderToTrip } from '@/lib/trips';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, DetailRows } from '@/components/ui/display';
import { Field, Input } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';

function message(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'Could not reach Coastline. Check the connection and try again.';
}

interface BarcodeDetectorLike {
  detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
}

export function TicketScanner({ mode = 'desk' }: { mode?: 'desk' | 'provider' }) {
  const toast = useToast();
  const [reference, setReference] = useState('');
  const [found, setFound] = useState<DeskLookupDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraSupported, setCameraSupported] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setCameraSupported(
      'BarcodeDetector' in window && Boolean(navigator.mediaDevices?.getUserMedia),
    );
  }, []);

  async function find(input: string) {
    const trimmed = input.trim();
    if (!trimmed) return;
    setPending(true);
    setError(null);
    setFound(null);
    try {
      const endpoint = mode === 'provider' ? '/provider/tickets/validate' : '/desk/lookup';
      const result = await clientApi<DeskLookupDto>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ query: trimmed }),
      });
      setFound(result);
    } catch (caught) {
      setError(
        caught instanceof Error && !(caught instanceof ApiError) ? caught.message : message(caught),
      );
    } finally {
      setPending(false);
    }
  }

  async function checkIn() {
    if (!found) return;
    setChecking(true);
    setError(null);
    try {
      if (mode === 'desk') {
        const ref =
          found.kind === 'order'
            ? found.order.publicRef
            : found.kind === 'reservation'
              ? found.reservation.publicRef
              : found.kind === 'offering' || found.kind === 'ride_job'
                ? found.booking.publicRef
                : found.job.publicRef;
        const updated = await clientApi<DeskLookupDto>(
          `/desk/bookings/${encodeURIComponent(ref)}/check-in`,
          { method: 'POST', body: '{}' },
        );
        setFound(updated);
        toast.push(`${ref} checked in.`, 'success');
      } else {
        const engine: PortalBookingEngine =
          found.kind === 'order'
            ? (found.order.hotelBookings?.length ?? 0) > 0
              ? 'STAY'
              : 'SUNBED'
            : found.kind === 'reservation'
              ? 'TABLE'
              : found.kind === 'offering'
                ? 'OFFERING'
                : found.kind === 'ride_job'
                  ? 'RIDE_JOB'
                  : 'PHOTO_JOB';
        const ref =
          found.kind === 'order'
            ? found.order.publicRef
            : found.kind === 'reservation'
              ? found.reservation.publicRef
              : found.kind === 'offering' || found.kind === 'ride_job'
                ? found.booking.publicRef
                : found.job.publicRef;
        await clientApi(`/provider/bookings/${engine}/${encodeURIComponent(ref)}/check-in`, {
          method: 'POST',
          body: '{}',
        });
        const refreshed = await clientApi<DeskLookupDto>('/provider/tickets/validate', {
          method: 'POST',
          body: JSON.stringify({ query: ref }),
        });
        setFound(refreshed);
        toast.push(`${ref} checked in.`, 'success');
      }
    } catch (caught) {
      setError(message(caught));
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    if (!cameraOn) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer = 0;
    const Detector = (
      window as unknown as {
        BarcodeDetector: new (options: { formats: string[] }) => BarcodeDetectorLike;
      }
    ).BarcodeDetector;
    const detector = new Detector({ formats: ['qr_code'] });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then(async (media) => {
        stream = media;
        if (!videoRef.current || stopped) return;
        videoRef.current.srcObject = media;
        await videoRef.current.play();
        const tick = async () => {
          if (stopped || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes[0]?.rawValue) {
              setCameraOn(false);
              void find(codes[0].rawValue);
              return;
            }
          } catch {
            // Keep scanning while camera warms up.
          }
          timer = window.setTimeout(tick, 300);
        };
        void tick();
      })
      .catch(() => {
        setError('The camera could not start. Allow camera access or type the reference instead.');
        setCameraOn(false);
      });
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraOn]);

  const result = (() => {
    if (!found) return null;
    if (found.kind === 'order') {
      const trip = orderToTrip(found.order);
      const reserved =
        found.order.items.filter((item) => item.status === 'RESERVED').length +
        (found.order.hotelBookings ?? []).filter((item) => item.status === 'RESERVED').length;
      return {
        title: trip.title,
        ref: found.order.publicRef,
        status:
          found.order.status === 'CANCELLED'
            ? { tone: 'danger' as const, label: 'Cancelled' }
            : reserved === 0
              ? { tone: 'success' as const, label: 'Checked in' }
              : { tone: 'info' as const, label: 'Ready to check in' },
        canCheckIn: found.order.status === 'CONFIRMED' && reserved > 0,
        rows: [
          { label: 'Guest', value: found.order.tourist.name },
          { label: 'What', value: trip.subtitle },
          { label: 'When', value: `${formatDateKey(trip.dateKey)} · ${trip.timeLabel}` },
          {
            label: 'Paid',
            value: `${formatMoney(found.order.totalMinor, found.order.currency)} (${found.order.payments[0]?.provider ?? 'SANDBOX'})`,
          },
        ],
      };
    }
    if (found.kind === 'reservation') {
      return {
        title: found.reservation.venue.name,
        ref: found.reservation.publicRef,
        status: {
          tone: reservationStatusTone(found.reservation.status),
          label: RESERVATION_STATUS_LABELS[found.reservation.status],
        },
        canCheckIn: found.reservation.status === 'CONFIRMED',
        rows: [
          { label: 'Guest', value: found.reservation.tourist.name },
          {
            label: 'Table',
            value: `${found.reservation.table.code} · ${found.reservation.partySize} guests`,
          },
          {
            label: 'When',
            value: `${formatDateTime(found.reservation.startAt)} · ${formatTimeRange(found.reservation.startAt, found.reservation.endAt)}`,
          },
        ],
      };
    }
    if (found.kind === 'offering') {
      const b = found.booking;
      const tone =
        b.status === 'CHECKED_IN' || b.status === 'COMPLETED'
          ? ('success' as const)
          : b.status === 'CANCELLED' || b.status === 'NO_SHOW'
            ? ('danger' as const)
            : ('info' as const);
      return {
        title: b.listingTitle,
        ref: b.publicRef,
        status: { tone, label: b.status.replace(/_/g, ' ') },
        canCheckIn: b.status === 'CONFIRMED',
        rows: [
          { label: 'Guest', value: b.tourist.name },
          {
            label: 'Items',
            value: b.lines.map((l) => `${l.quantity}× ${l.nameSnapshot}`).join(', '),
          },
          {
            label: 'Destination',
            value: `${b.destinationName}${b.spotName ? ` · ${b.spotName}` : ''}`,
          },
          { label: 'Total', value: `${formatMoney(b.totalMinor, b.currency)} (SANDBOX)` },
        ],
      };
    }
    if (found.kind === 'ride_job') {
      const b = found.booking;
      return {
        title: b.title,
        ref: b.publicRef,
        status: {
          tone: b.status === 'CANCELLED' || b.isDisputed ? ('danger' as const) : ('info' as const),
          label: b.status.replace(/_/g, ' '),
        },
        canCheckIn: b.canCheckIn,
        rows: [
          { label: 'Guest', value: b.tourist.name },
          { label: 'When', value: b.subtitle },
          { label: 'Provider', value: b.providerName ?? '—' },
          {
            label: 'Total',
            value: `${formatMoney(b.totalMinor, b.currency)} (${b.paymentProvider})`,
          },
        ],
      };
    }
    const j = found.job;
    return {
      title: `Photography · ${j.photographerName}`,
      ref: j.publicRef,
      status: {
        tone:
          j.status === 'IN_PROGRESS' || j.status === 'SETTLED'
            ? ('success' as const)
            : j.status === 'CANCELLED' || j.status === 'DISPUTED'
              ? ('danger' as const)
              : ('info' as const),
        label: j.status.replace(/_/g, ' '),
      },
      canCheckIn: j.status === 'SCHEDULED',
      rows: [
        { label: 'Guest', value: j.touristName },
        { label: 'Shoot', value: `${j.shootDate} · ${j.timeSlot}` },
        { label: 'Location', value: `${j.destinationName}${j.spotName ? ` · ${j.spotName}` : ''}` },
        { label: 'Deposit', value: `${formatMoney(j.depositMinor, j.currency)} (SANDBOX)` },
      ],
    };
  })();

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <Card className="overflow-hidden">
          {cameraOn ? (
            <video
              ref={videoRef}
              muted
              playsInline
              className="aspect-square w-full bg-fg object-cover"
              aria-label="Camera view"
            />
          ) : (
            <div className="grid aspect-[4/3] place-items-center bg-surface-alt p-6 text-center">
              <div>
                <Camera aria-hidden className="mx-auto size-12 text-muted" />
                <p className="mt-2 text-body-sm text-muted">
                  {cameraSupported
                    ? 'Point the camera at the guest’s ticket QR.'
                    : 'Camera scanning is not supported in this browser. Type the reference below.'}
                </p>
              </div>
            </div>
          )}
          {cameraSupported ? (
            <div className="p-3">
              <Button
                block
                size="lg"
                variant={cameraOn ? 'secondary' : 'primary'}
                onClick={() => setCameraOn((on) => !on)}
              >
                {cameraOn ? (
                  <CameraOff aria-hidden className="size-5" />
                ) : (
                  <Camera aria-hidden className="size-5" />
                )}
                {cameraOn ? 'Stop camera' : 'Scan ticket'}
              </Button>
            </div>
          ) : null}
        </Card>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void find(reference);
          }}
          className="flex items-end gap-2"
        >
          <Field label="Reference or QR payload" htmlFor="desk-ref" className="flex-1">
            <Input
              id="desk-ref"
              value={reference}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="BK-..., HTL-..., RS-..., ACT-... or PJ-..."
              className="font-mono"
              onChange={(event) => setReference(event.target.value)}
            />
          </Field>
          <Button type="submit" size="md" loading={pending} aria-label="Find booking">
            <Search aria-hidden className="size-5" /> Find
          </Button>
        </form>
      </div>

      <div aria-live="polite">
        {error ? (
          <Notice tone="danger" title="Not found">
            {error}
          </Notice>
        ) : null}
        {result ? (
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-title">{result.title}</p>
                <p className="font-mono text-body-sm text-muted">{result.ref}</p>
              </div>
              <StatusBadge tone={result.status.tone} label={result.status.label} />
            </div>
            <DetailRows className="mt-3" rows={result.rows} />
            {result.canCheckIn ? (
              <Button
                size="lg"
                block
                className="mt-4"
                loading={checking}
                onClick={() => void checkIn()}
              >
                <LogIn aria-hidden className="size-5" /> Check in
              </Button>
            ) : null}
          </Card>
        ) : !error ? (
          <Card className="p-5 text-body-sm text-muted">
            Scan a ticket QR or type a reference (`BK`, `HTL`, `RS`, `ACT`, `PJ`) to check guests in
            within your assigned scope.
          </Card>
        ) : null}
      </div>
    </div>
  );
}
