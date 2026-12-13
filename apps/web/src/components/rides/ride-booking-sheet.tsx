'use client';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';

import { useNavigate } from '@/components/ui/progress-line';
import { saveJobDraft } from '@/lib/checkout';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Gavel,
  MapPin,
  ShieldCheck,
  UserCheck,
  Users,
} from '@/components/ui/icons';
import {
  PRICE_UNIT_LABELS,
  VEHICLE_META_MAP,
  computeRideDepositMinor,
  computeRideTotalMinor,
  formatBdtMinor,
  type RidePackage,
} from '@/lib/rides-data';
import { bookRidePackage, createRideVehicleOffer } from '@/lib/rides-api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DetailRows } from '@/components/ui/display';
import { Field, Input, TextArea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { VehicleIcon } from './vehicle-icon';

function todayDhaka(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

type HireMode = 'fixed' | 'bid';

export function RideBookingSheet({
  pkg,
  open,
  onClose,
  onOfferCreated,
}: {
  pkg: RidePackage | null;
  open: boolean;
  onClose: () => void;
  onOfferCreated?: () => void;
}) {
  const bookingCopy = useBookingCopy();
  const [hireMode, setHireMode] = useState<HireMode>('fixed');
  const [date, setDate] = useState(todayDhaka);
  const [pickupTime, setPickupTime] = useState('09:00');
  const [pickupPoint, setPickupPoint] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [withDriver, setWithDriver] = useState(true);
  const [bidBdt, setBidBdt] = useState('');
  const [bidNote, setBidNote] = useState('');
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);
  const [confirmedMode, setConfirmedMode] = useState<HireMode>('fixed');
  const [error, setError] = useState<string | null>(null);
  const nav = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && pkg) {
      setWithDriver(pkg.withDriver);
      setQuantity(pkg.priceUnit === 'PER_HOUR' ? pkg.includedHours : 1);
      setError(null);
    }
  }, [open, pkg]);
  if (!pkg) return null;

  const meta = VEHICLE_META_MAP[pkg.vehicleType];
  const isPerSeat = pkg.priceUnit === 'PER_SEAT';
  const isPerHour = pkg.priceUnit === 'PER_HOUR';
  const effectiveHours = isPerHour ? Math.max(pkg.includedHours, quantity) : pkg.includedHours;
  const effectiveSeats = isPerSeat ? quantity : 1;

  const totalMinor = computeRideTotalMinor(
    pkg.priceUnit,
    pkg.fareMinor,
    pkg.includedHours,
    pkg.extraHourRateMinor,
    effectiveHours,
    effectiveSeats,
  );

  const defaultBidBdt = Math.max(100, Math.round((totalMinor * 0.9) / 100));
  const parsedBidBdt = Number(bidBdt);
  const effectiveBidMinor =
    Number.isFinite(parsedBidBdt) && parsedBidBdt > 0
      ? Math.round(parsedBidBdt * 100)
      : defaultBidBdt * 100;
  const bidDepositMinor = computeRideDepositMinor(effectiveBidMinor, 20);

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const input = {
        withDriver: pkg.selfDriveAvailable ? withDriver : pkg.withDriver,
        passengerCount: effectiveSeats,
        estimatedHours: effectiveHours,
        rideDate: date,
        pickupTime,
        pickupPoint: pickupPoint.trim() || pkg.routeOrigin,
        message: bidNote.trim() || undefined,
      };
      if (hireMode === 'bid') {
        const created = await createRideVehicleOffer({
          ...input,
          packageSlug: pkg.slug,
          offeredFareMinor: effectiveBidMinor,
        });
        setConfirmedMode('bid');
        setConfirmedRef(created.publicRef);
        onOfferCreated?.();
      } else {
        const job = await bookRidePackage(pkg.slug, input);
        nav.push(
          `/checkout/${saveJobDraft('ride', job.publicRef, job.vehicleLabel, job.depositMinor, `${job.rideDate} · ${job.timeWindow}`)}`,
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : bookingCopy.lang === 'bn'
            ? 'বুকিং করা যায়নি। আবার চেষ্টা করুন।'
            : 'Could not book. Please retry.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setConfirmedRef(null);
    setHireMode('fixed');
    setBidBdt('');
    setBidNote('');
    setQuantity(isPerHour ? pkg.includedHours : 1);
    setWithDriver(pkg.withDriver);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={handleClose}
      title={
        confirmedRef
          ? confirmedMode === 'bid'
            ? bookingCopy('Fare offer sent to operator')
            : bookingCopy('Ride reservation ready')
          : pkg.title
      }
      description={`${pkg.destinationName} · ${bookingCopy(meta.label)} · ${pkg.providerName}`}
    >
      {error && (
        <p role="alert" className="mb-3 text-sm text-danger">
          {error}
        </p>
      )}
      {confirmedRef ? (
        <div className="space-y-5 py-2">
          <div className="flex items-start gap-3 rounded-2xl border border-ok/30 bg-ok/10 p-4">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden />
            <div className="space-y-1">
              <p className="text-sm font-bold text-fg">
                {confirmedMode === 'bid'
                  ? `Offer ${confirmedRef} sent to ${pkg.providerName}`
                  : `Reservation held (${confirmedRef})`}
              </p>
              <p className="text-xs leading-relaxed text-muted">
                {confirmedMode === 'bid'
                  ? bookingCopy(
                      'The fleet operator can accept or send one counter-offer. Once accepted, you pay the 20% deposit to lock the vehicle.',
                    )
                  : bookingCopy(
                      'Proceed to checkout with the Coastline Sandbox gateway (bKash, Nagad, or Card) to issue your QR boarding pass.',
                    )}
              </p>
            </div>
          </div>

          <DetailRows
            rows={[
              { label: bookingCopy('Vehicle'), value: pkg.vehicleModel },
              { label: bookingCopy('Date & pickup'), value: `${date} at ${pickupTime}` },
              {
                label: bookingCopy('Pickup point'),
                value: pickupPoint.trim() || pkg.routeOrigin,
              },
              {
                label: bookingCopy('Driver mode'),
                value:
                  pkg.selfDriveAvailable && !withDriver
                    ? bookingCopy('Self-drive (NID/license required)')
                    : bookingCopy('With verified driver'),
              },
              ...(confirmedMode === 'bid'
                ? [
                    {
                      label: bookingCopy('Listed fare'),
                      value: (
                        <span className="text-muted line-through tabular">
                          {formatBdtMinor(totalMinor, bookingCopy.lang)}
                        </span>
                      ),
                    },
                    {
                      label: bookingCopy('Your proposed bid'),
                      value: (
                        <span className="font-bold text-primary tabular">
                          {formatBdtMinor(effectiveBidMinor, bookingCopy.lang)}
                        </span>
                      ),
                    },
                  ]
                : [
                    {
                      label: bookingCopy('Total fare'),
                      value: (
                        <span className="font-bold text-fg tabular">
                          {formatBdtMinor(totalMinor, bookingCopy.lang)}
                        </span>
                      ),
                    },
                  ]),
            ]}
          />

          <div className="flex flex-wrap gap-2.5 pt-2">
            <Link
              href="/trips"
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-action-bg px-4 text-sm font-bold text-action-fg transition-colors hover:bg-primary-press"
            >
              {bookingCopy('View in Trips')}
            </Link>
            <Button variant="secondary" onClick={handleClose}>
              {bookingCopy('Done')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Hire Mode Switcher: Book Fixed Fare vs Bid Your Fare */}
          <div
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-line bg-surface-alt/70 p-1"
            role="tablist"
            aria-label={bookingCopy('Booking or bidding mode')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={hireMode === 'fixed'}
              onClick={() => setHireMode('fixed')}
              className={`min-h-10 rounded-xl px-3 text-xs font-bold transition-all ${
                hireMode === 'fixed'
                  ? 'bg-action-bg text-action-fg shadow-sm'
                  : 'text-muted hover:text-fg'
              }`}
            >
              {bookingCopy('Book Fixed (')}
              {formatBdtMinor(totalMinor, bookingCopy.lang)})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={hireMode === 'bid'}
              onClick={() => {
                setHireMode('bid');
                if (!bidBdt) setBidBdt(String(defaultBidBdt));
              }}
              className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all ${
                hireMode === 'bid'
                  ? 'bg-action-bg text-action-fg shadow-sm'
                  : 'text-muted hover:text-fg'
              }`}
            >
              <Gavel className="size-3.5" aria-hidden />
              {bookingCopy('Bid Your Fare')}
            </button>
          </div>

          {/* Vehicle summary strip */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary">
              <VehicleIcon type={pkg.vehicleType} className="size-3.5" />
              {bookingCopy(meta.label)}
            </Badge>
            <Badge tone="neutral">
              <Users className="size-3.5" aria-hidden />
              {bookingCopy('Up to')} {pkg.seats} {bookingCopy('seats')}
            </Badge>
            <Badge tone="neutral">{bookingCopy(PRICE_UNIT_LABELS[pkg.priceUnit])}</Badge>
            {pkg.acIncluded && <Badge tone="success">{bookingCopy('AC')}</Badge>}
          </div>

          {/* Route & inclusions */}
          <div className="rounded-2xl border border-line bg-surface-alt/60 p-4 text-xs space-y-2">
            <div className="flex items-start gap-2 text-fg">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <div>
                <span className="font-semibold">{pkg.routeOrigin}</span>
                <span className="mx-1.5 text-muted">{bookingCopy('to')}</span>
                <span className="font-semibold">{pkg.routeDestination}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-muted">
              <Clock className="size-3.5 shrink-0 text-primary/80" aria-hidden />
              <span>
                {pkg.durationLabel} {bookingCopy('· Overtime')}{' '}
                {formatBdtMinor(pkg.extraHourRateMinor, bookingCopy.lang)}
                {bookingCopy('/hr')}
              </span>
            </div>
          </div>

          {/* Driver mode toggle for Bike/Scooter */}
          {pkg.selfDriveAvailable && (
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-fg">
                {bookingCopy('Driver preference')}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setWithDriver(false)}
                  className={`min-h-11 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    !withDriver
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-line bg-surface text-muted hover:text-fg'
                  }`}
                >
                  {bookingCopy('Self-drive (license req.)')}
                </button>
                <button
                  type="button"
                  disabled={!pkg.driverAvailable}
                  onClick={() => setWithDriver(true)}
                  className={`min-h-11 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    withDriver
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-line bg-surface text-muted hover:text-fg'
                  }`}
                >
                  {bookingCopy('With local rider')}
                </button>
              </div>
            </div>
          )}

          {/* Date, Time, Pickup */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={bookingCopy('Ride date')} htmlFor="ride-date">
              <Input
                id="ride-date"
                type="date"
                min={todayDhaka()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label={bookingCopy('Pickup time (BST)')} htmlFor="ride-time">
              <Input
                id="ride-time"
                type="time"
                value={pickupTime}
                onChange={(e) => setPickupTime(e.target.value)}
              />
            </Field>
          </div>

          <Field
            label={bookingCopy('Pickup hotel or landmark')}
            htmlFor="ride-pickup"
            hint={`Default: ${pkg.routeOrigin}`}
          >
            <Input
              id="ride-pickup"
              value={pickupPoint}
              onChange={(e) => setPickupPoint(e.target.value)}
              placeholder={`e.g. ${pkg.routeOrigin}`}
            />
          </Field>

          {/* Stepper for Seats or Hours */}
          {(isPerSeat || isPerHour) && (
            <div className="flex items-center justify-between rounded-2xl border border-line bg-surface p-3.5">
              <div>
                <p className="text-sm font-semibold text-fg">
                  {isPerSeat ? bookingCopy('Number of seats') : bookingCopy('Booked hours')}
                </p>
                <p className="text-xs text-muted">
                  {isPerSeat
                    ? `Max ${pkg.seats} seats on this vehicle`
                    : `Minimum ${pkg.includedHours} hrs`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={bookingCopy('Decrease')}
                  onClick={() =>
                    setQuantity((q) => Math.max(isPerHour ? pkg.includedHours : 1, q - 1))
                  }
                >
                  -
                </Button>
                <span className="w-8 text-center text-sm font-bold text-fg tabular">
                  {isPerHour ? effectiveHours : effectiveSeats}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={bookingCopy('Increase')}
                  onClick={() => setQuantity((q) => Math.min(isPerSeat ? pkg.seats : 14, q + 1))}
                >
                  +
                </Button>
              </div>
            </div>
          )}

          {/* Bid Your Fare inputs */}
          {hireMode === 'bid' && (
            <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary-soft/25 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-fg">
                  {bookingCopy('Your fare offer (Tk)')}
                </span>
                <div className="flex gap-1.5">
                  {[0.9, 0.85, 0.8].map((pct) => {
                    const suggested = Math.max(100, Math.round((totalMinor * pct) / 100 / 50) * 50);
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setBidBdt(String(suggested))}
                        className="rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-semibold text-fg hover:border-primary"
                      >
                        {bookingCopy('Tk')} {suggested.toLocaleString('en-US')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Field label={bookingCopy('Proposed fare (BDT)')} htmlFor="tourist-bid-amount">
                <Input
                  id="tourist-bid-amount"
                  type="number"
                  min={100}
                  step={50}
                  value={bidBdt}
                  onChange={(e) => setBidBdt(e.target.value)}
                  placeholder={String(defaultBidBdt)}
                />
              </Field>

              <Field label={bookingCopy('Note for operator (optional)')} htmlFor="tourist-bid-note">
                <TextArea
                  id="tourist-bid-note"
                  rows={2}
                  value={bidNote}
                  onChange={(e) => setBidNote(e.target.value)}
                  placeholder={bookingCopy(
                    'e.g. Light luggage, flexible pickup time, round trip...',
                  )}
                />
              </Field>
            </div>
          )}

          {/* Safety note */}
          <div className="flex items-start gap-2 rounded-xl bg-surface-alt/70 px-3.5 py-2.5 text-xs text-muted">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>{pkg.safetyNote}</span>
          </div>

          {/* Transparent Fare Breakdown */}
          <div className="rounded-2xl border border-line bg-surface p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>
                {bookingCopy('Listed')} {PRICE_UNIT_LABELS[pkg.priceUnit].toLowerCase()}{' '}
                {bookingCopy('fare')}
              </span>
              <span className={hireMode === 'bid' ? 'line-through tabular' : 'tabular'}>
                {formatBdtMinor(totalMinor, bookingCopy.lang)}
              </span>
            </div>
            {hireMode === 'bid' ? (
              <>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>{bookingCopy('20% deposit if accepted')}</span>
                  <span className="tabular font-semibold text-fg">
                    {formatBdtMinor(bidDepositMinor, bookingCopy.lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-line/60 pt-2 text-sm font-bold text-fg">
                  <span>{bookingCopy('Your proposed bid')}</span>
                  <span className="text-lg text-primary tabular">
                    {formatBdtMinor(effectiveBidMinor, bookingCopy.lang)}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between border-t border-line/60 pt-2 text-sm font-bold text-fg">
                <span>{bookingCopy('Total due at checkout')}</span>
                <span className="text-lg text-primary tabular">
                  {formatBdtMinor(totalMinor, bookingCopy.lang)}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Button className="flex-1" size="lg" pending={submitting || nav.pending} onClick={handleConfirm}>
              {hireMode === 'bid' ? (
                <>
                  <Gavel className="size-4" aria-hidden />
                  {bookingCopy('Send Bid (')}
                  {formatBdtMinor(effectiveBidMinor, bookingCopy.lang)})
                </>
              ) : (
                <>
                  <UserCheck className="size-4" aria-hidden />
                  {bookingCopy('Continue to checkout')}{' '}
                  {formatBdtMinor(totalMinor, bookingCopy.lang)}
                </>
              )}
            </Button>
            <Button variant="ghost" size="lg" onClick={handleClose}>
              {bookingCopy('Cancel')}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
