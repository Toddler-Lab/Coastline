'use client';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';

import { useRouter } from 'next/navigation';
import { saveJobDraft } from '@/lib/checkout';
import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  LockKeyhole,
  MapPin,
  MessageSquare,
  Send,
  Star,
  Users,
} from '@/components/ui/icons';
import {
  INITIAL_RIDE_JOBS,
  INITIAL_RIDE_REQUESTS,
  PRICE_UNIT_LABELS,
  VEHICLE_CLASSES,
  VEHICLE_META_MAP,
  computeRideDepositMinor,
  formatBdtMinor,
  type RideBid,
  type RideJob,
  type RidePriceUnit,
  type RideQuoteRequest,
  type VehicleType,
} from '@/lib/rides-data';
import {
  acceptRideBid,
  counterRideBid,
  createRideRequest,
  listMyRideJobs,
  listMyRideRequests,
  settleRideJob,
} from '@/lib/rides-api';
import { getSharedTourRouteClient } from '@/lib/tour-planner-api';
import type { SharedTourRouteDto } from '@coastline/api-contracts';
import { AttachedRouteBadge } from '@/components/planner/attached-route-badge';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, DetailRows } from '@/components/ui/display';
import { Field, Input, Select, TextArea } from '@/components/ui/field';
import { VehicleIcon } from './vehicle-icon';

const DESTINATIONS = [
  { slug: 'coxs-bazar' as const, name: "Cox's Bazar" },
  { slug: 'sylhet' as const, name: 'Sylhet' },
  { slug: 'rangamati' as const, name: 'Rangamati' },
];

function todayDhaka(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function RideCustomBids({
  initialDestination = 'coxs-bazar',
  initialRouteCode,
}: {
  initialDestination?: 'coxs-bazar' | 'sylhet' | 'rangamati';
  initialRouteCode?: string;
}) {
  const bookingCopy = useBookingCopy();
  const checkoutRouter = useRouter();
  const [requests, setRequests] = useState<RideQuoteRequest[]>(INITIAL_RIDE_REQUESTS);
  const [jobs, setJobs] = useState<RideJob[]>(INITIAL_RIDE_JOBS);
  const [attachedRoute, setAttachedRoute] = useState<SharedTourRouteDto | null>(null);

  // New request form state
  const [destSlug, setDestSlug] = useState<'coxs-bazar' | 'sylhet' | 'rangamati'>(
    initialDestination,
  );
  const [vehicleType, setVehicleType] = useState<VehicleType>('MICROBUS');
  const [withDriver, setWithDriver] = useState(true);
  const [rideDate, setRideDate] = useState(todayDhaka);
  const [timeWindow, setTimeWindow] = useState('08:30 – 18:30');
  const [pickupPoint, setPickupPoint] = useState('');
  const [dropoffPoint, setDropoffPoint] = useState('');
  const [passengerCount, setPassengerCount] = useState(6);
  const [priceUnit, setPriceUnit] = useState<RidePriceUnit>('FULL_DAY');
  const [estimatedHours, setEstimatedHours] = useState(10);
  const [budgetBdt, setBudgetBdt] = useState('6000');
  const [notes, setNotes] = useState('');
  const [formNotice, setFormNotice] = useState<string | null>(null);

  // Counter-offer inline state
  const [counterBidId, setCounterBidId] = useState<string | null>(null);
  const [counterPriceBdt, setCounterPriceBdt] = useState('');
  const [counterMsg, setCounterMsg] = useState('');

  const selectedMeta = VEHICLE_META_MAP[vehicleType];

  useEffect(() => {
    if (!initialRouteCode) return;
    let active = true;
    getSharedTourRouteClient(initialRouteCode)
      .then((route) => {
        if (!active) return;
        setAttachedRoute(route);
        setPickupPoint(route.origin.name);
        setDropoffPoint(route.destination.name);
        if (route.checkpoints.length > 0) {
          setNotes(
            `Checkpoints: ${route.checkpoints.map((c, i) => `${i + 1}. ${c.name}`).join(' → ')}`,
          );
        }
      })
      .catch(() => {
        // Ignore if route code is invalid
      });
    return () => {
      active = false;
    };
  }, [initialRouteCode]);

  useEffect(() => {
    let active = true;
    Promise.all([listMyRideRequests(), listMyRideJobs()])
      .then(([apiReqs, apiJobs]) => {
        if (!active) return;
        if (apiReqs.length > 0) {
          setRequests(
            apiReqs.map((r) => ({
              id: r.id,
              publicRef: r.publicRef,
              destinationSlug: r.destinationSlug as 'coxs-bazar' | 'sylhet' | 'rangamati',
              destinationName: r.destinationName,
              vehicleType: r.vehicleType,
              withDriver: r.withDriver,
              rideDate: r.rideDate,
              timeWindow: r.timeWindow,
              pickupPoint: r.pickupPoint,
              dropoffPoint: r.dropoffPoint,
              passengerCount: r.passengerCount,
              priceUnit: r.priceUnit,
              estimatedHours: r.estimatedHours,
              budgetMinor: r.budgetMinor,
              notes: r.notes ?? '',
              bidsCloseLabel: 'Live',
              status:
                r.status === 'ACCEPTED' ? 'ACCEPTED' : r.status === 'OPEN' ? 'OPEN' : 'CLOSED',
              tourRoute: r.tourRoute ?? null,
              bids: r.bids.map((b) => ({
                id: b.id,
                providerId: b.providerId,
                providerName: b.providerName,
                providerRating: 4.9,
                completedTrips: 50,
                vehicleType: b.vehicleType,
                vehicleLabel: b.vehicleLabel,
                withDriver: b.withDriver,
                priceUnit: b.priceUnit,
                unitPriceMinor: b.unitPriceMinor,
                includedHours: b.includedHours,
                extraHourPriceMinor: b.extraHourPriceMinor,
                estimatedTotalMinor: b.estimatedTotalMinor,
                message: b.message ?? '',
                status:
                  b.status === 'ACCEPTED'
                    ? 'ACCEPTED'
                    : b.status === 'WITHDRAWN'
                      ? 'WITHDRAWN'
                      : b.status === 'ACTIVE'
                        ? 'ACTIVE'
                        : 'DECLINED',
                counter: b.counter
                  ? {
                      id: b.counter.id,
                      proposedUnitPriceMinor: b.counter.proposedUnitPriceMinor,
                      proposedTotalMinor: b.counter.proposedTotalMinor,
                      message: b.counter.message ?? '',
                      status: b.counter.status,
                    }
                  : null,
              })),
            })),
          );
        }
        if (apiJobs.length > 0) {
          setJobs(
            apiJobs.map((j) => ({
              id: j.id,
              publicRef: j.publicRef,
              requestRef: j.requestId ?? '',
              providerName: j.providerName,
              destinationName: j.destinationName,
              vehicleType: j.vehicleType,
              vehicleLabel: j.vehicleLabel,
              withDriver: j.withDriver,
              pickupPoint: j.pickupPoint,
              dropoffPoint: j.dropoffPoint,
              rideDate: j.rideDate,
              timeWindow: j.timeWindow,
              passengerCount: j.passengerCount,
              priceUnit: j.priceUnit,
              unitPriceMinor: j.unitPriceMinor,
              includedHours: j.includedHours,
              extraHourPriceMinor: j.extraHourPriceMinor,
              estimatedTotalMinor: j.estimatedTotalMinor,
              depositMinor: j.depositMinor,
              actualHours: j.actualHours,
              finalTotalMinor: j.finalTotalMinor,
              balanceMinor: j.balanceMinor,
              status: j.status === 'DISPUTED' ? 'CANCELLED' : j.status,
              tourRoute: j.tourRoute ?? null,
            })),
          );
        }
      })
      .catch(() => {
        // Keep demo data when offline or unauthenticated
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreateRequest = async (e: FormEvent) => {
    e.preventDefault();
    const dest = DESTINATIONS.find((d) => d.slug === destSlug) ?? DESTINATIONS[0];
    const budgetNum = Number(budgetBdt);
    const budgetMinor =
      Number.isFinite(budgetNum) && budgetNum > 0 ? Math.round(budgetNum * 100) : undefined;

    try {
      const apiCreated = await createRideRequest({
        destinationSlug: dest.slug,
        vehicleType,
        withDriver: selectedMeta.supportsSelfDrive ? withDriver : true,
        rideDate,
        timeWindow: timeWindow.trim() || '09:00 – 17:00',
        pickupPoint: pickupPoint.trim() || `${dest.name} Hotel Zone`,
        dropoffPoint: dropoffPoint.trim() || 'Custom sightseeing route',
        passengerCount: Math.max(1, passengerCount),
        priceUnit,
        estimatedHours: Math.max(1, estimatedHours),
        budgetMinor,
        notes: notes.trim() || undefined,
        tourRouteId: attachedRoute?.id,
      });
      setRequests((prev) => [
        {
          id: apiCreated.id,
          publicRef: apiCreated.publicRef,
          destinationSlug: dest.slug,
          destinationName: apiCreated.destinationName,
          vehicleType: apiCreated.vehicleType,
          withDriver: apiCreated.withDriver,
          rideDate: apiCreated.rideDate,
          timeWindow: apiCreated.timeWindow,
          pickupPoint: apiCreated.pickupPoint,
          dropoffPoint: apiCreated.dropoffPoint,
          passengerCount: apiCreated.passengerCount,
          priceUnit: apiCreated.priceUnit,
          estimatedHours: apiCreated.estimatedHours,
          budgetMinor: apiCreated.budgetMinor,
          notes: apiCreated.notes ?? '',
          bidsCloseLabel: 'Open for sealed bids',
          status: 'OPEN',
          tourRoute: apiCreated.tourRoute ?? attachedRoute ?? null,
          bids: [],
        },
        ...prev,
      ]);
      setPickupPoint('');
      setDropoffPoint('');
      setNotes('');
      setFormNotice(`Request ${apiCreated.publicRef} posted to verified ${dest.name} operators.`);
      return;
    } catch {
      // Offline / demo fallback
    }

    const token = Math.random().toString(16).slice(2, 8).toUpperCase();
    const created: RideQuoteRequest = {
      id: `rreq-${Date.now()}`,
      publicRef: `RREQ-${token}`,
      destinationSlug: dest.slug,
      destinationName: dest.name,
      vehicleType,
      withDriver: selectedMeta.supportsSelfDrive ? withDriver : true,
      rideDate,
      timeWindow: timeWindow.trim() || '09:00 – 17:00',
      pickupPoint: pickupPoint.trim() || `${dest.name} Hotel Zone`,
      dropoffPoint: dropoffPoint.trim() || 'Custom sightseeing route',
      passengerCount: Math.max(1, passengerCount),
      priceUnit,
      estimatedHours: Math.max(1, estimatedHours),
      budgetMinor: budgetMinor ?? null,
      notes: notes.trim(),
      bidsCloseLabel: 'Open for sealed bids',
      status: 'OPEN',
      bids: [],
    };
    setRequests((prev) => [created, ...prev]);
    setPickupPoint('');
    setDropoffPoint('');
    setNotes('');
    setFormNotice(
      `Demo preview: ${created.publicRef} added locally (sign in to broadcast to live ${dest.name} operators).`,
    );
  };

  const handleSendCounter = async (requestId: string, bid: RideBid) => {
    const proposedBdt = Number(counterPriceBdt);
    if (!Number.isFinite(proposedBdt) || proposedBdt <= 0) return;
    const proposedMinor = Math.round(proposedBdt * 100);
    try {
      await counterRideBid(bid.id, {
        proposedUnitPriceMinor: proposedMinor,
        message: counterMsg.trim() || undefined,
      });
    } catch {
      // Fallback to local state update
    }
    setRequests((prev) =>
      prev.map((req) =>
        req.id !== requestId
          ? req
          : {
              ...req,
              bids: req.bids.map((b) =>
                b.id !== bid.id
                  ? b
                  : {
                      ...b,
                      counter: {
                        id: `rcnt-${Date.now()}`,
                        proposedUnitPriceMinor: proposedMinor,
                        proposedTotalMinor: proposedMinor,
                        message: counterMsg.trim() || 'Counter-offer proposed by tourist.',
                        status: 'PENDING',
                      },
                    },
              ),
            },
      ),
    );
    setCounterBidId(null);
    setCounterPriceBdt('');
    setCounterMsg('');
  };

  const handleAcceptBid = async (req: RideQuoteRequest, bid: RideBid) => {
    try {
      const apiJob = await acceptRideBid(bid.id);
      checkoutRouter.push(
        `/checkout/${saveJobDraft('ride', apiJob.publicRef, apiJob.vehicleLabel, apiJob.depositMinor, `${apiJob.rideDate} · ${apiJob.timeWindow}`)}`,
      );
      setJobs((prev) => [
        {
          id: apiJob.id,
          publicRef: apiJob.publicRef,
          requestRef: req.publicRef,
          providerName: apiJob.providerName,
          destinationName: apiJob.destinationName,
          vehicleType: apiJob.vehicleType,
          vehicleLabel: apiJob.vehicleLabel,
          withDriver: apiJob.withDriver,
          pickupPoint: apiJob.pickupPoint,
          dropoffPoint: apiJob.dropoffPoint,
          rideDate: apiJob.rideDate,
          timeWindow: apiJob.timeWindow,
          passengerCount: apiJob.passengerCount,
          priceUnit: apiJob.priceUnit,
          unitPriceMinor: apiJob.unitPriceMinor,
          includedHours: apiJob.includedHours,
          extraHourPriceMinor: apiJob.extraHourPriceMinor,
          estimatedTotalMinor: apiJob.estimatedTotalMinor,
          depositMinor: apiJob.depositMinor,
          actualHours: apiJob.actualHours,
          finalTotalMinor: apiJob.finalTotalMinor,
          balanceMinor: apiJob.balanceMinor,
          status: 'PENDING_DEPOSIT',
        },
        ...prev,
      ]);
      setRequests((prev) =>
        prev.map((r) =>
          r.id !== req.id
            ? r
            : {
                ...r,
                status: 'ACCEPTED',
                bids: r.bids.map((b) => ({
                  ...b,
                  status: b.id === bid.id ? 'ACCEPTED' : 'DECLINED',
                })),
              },
        ),
      );
      return;
    } catch {
      if (/^[0-9a-f]{8}-/i.test(bid.id)) {
        setFormNotice('The ride could not be booked. Nothing was charged. Try again.');
        return;
      }
    }
    const depositMinor = computeRideDepositMinor(bid.estimatedTotalMinor, 20);
    const token = Math.random().toString(16).slice(2, 8).toUpperCase();
    const newJob: RideJob = {
      id: `rjob-${Date.now()}`,
      publicRef: `RIDE-${token}`,
      requestRef: req.publicRef,
      providerName: bid.providerName,
      destinationName: req.destinationName,
      vehicleType: bid.vehicleType,
      vehicleLabel: bid.vehicleLabel,
      withDriver: bid.withDriver,
      pickupPoint: req.pickupPoint,
      dropoffPoint: req.dropoffPoint,
      rideDate: req.rideDate,
      timeWindow: req.timeWindow,
      passengerCount: req.passengerCount,
      priceUnit: bid.priceUnit,
      unitPriceMinor: bid.unitPriceMinor,
      includedHours: bid.includedHours,
      extraHourPriceMinor: bid.extraHourPriceMinor,
      estimatedTotalMinor: bid.estimatedTotalMinor,
      depositMinor,
      actualHours: null,
      finalTotalMinor: null,
      balanceMinor: null,
      status: 'CONFIRMED',
    };

    setJobs((prev) => [newJob, ...prev]);
    setRequests((prev) =>
      prev.map((r) =>
        r.id !== req.id
          ? r
          : {
              ...r,
              status: 'ACCEPTED',
              bids: r.bids.map((b) => ({
                ...b,
                status: b.id === bid.id ? 'ACCEPTED' : 'DECLINED',
              })),
            },
      ),
    );
  };

  const handleSettleJob = async (jobId: string) => {
    const target = jobs.find((j) => j.id === jobId);
    if (target) {
      try {
        const job = await settleRideJob(target.publicRef);
        checkoutRouter.push(
          `/checkout/${saveJobDraft('ride', job.publicRef, 'Ride balance', job.balanceMinor ?? 0, `${job.rideDate} · ${job.timeWindow}`)}`,
        );
        return;
      } catch {
        if (/^[0-9a-f]{8}-/i.test(target.id)) {
          setFormNotice('Checkout could not be opened. Nothing was charged. Try again.');
          return;
        }
      }
    }
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status: 'SETTLED' } : j)));
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Left: Post a Custom Ride Request */}
      <div className="lg:col-span-5">
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge tone="primary">
                <LockKeyhole className="size-3.5" aria-hidden />
                {bookingCopy('Sealed Bids')}
              </Badge>
              <span className="text-xs text-muted">{bookingCopy('20% deposit on accept')}</span>
            </div>
            <h2 className="text-lg font-bold text-fg">
              {bookingCopy('Post a custom vehicle request')}
            </h2>
            <p className="text-xs leading-relaxed text-muted">
              {bookingCopy(
                'Need a Hiace for a family day out, a bike for 3 days, or a Chander Gari convoy? Verified local operators send sealed fares.',
              )}
            </p>
          </div>

          {formNotice && (
            <div className="flex items-start gap-2 rounded-xl border border-ok/30 bg-ok/10 p-3 text-xs text-fg">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
              <span>{formNotice}</span>
            </div>
          )}

          <form onSubmit={handleCreateRequest} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={bookingCopy('Destination')} htmlFor="req-dest">
                <Select
                  id="req-dest"
                  value={destSlug}
                  onChange={(e) =>
                    setDestSlug(e.target.value as 'coxs-bazar' | 'sylhet' | 'rangamati')
                  }
                >
                  {DESTINATIONS.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label={bookingCopy('Vehicle class')} htmlFor="req-vehicle">
                <Select
                  id="req-vehicle"
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                >
                  {VEHICLE_CLASSES.map((v) => (
                    <option key={v.type} value={v.type}>
                      {v.label} ({v.seatsLabel})
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            {selectedMeta.supportsSelfDrive && (
              <div className="flex items-center justify-between rounded-xl border border-line bg-surface-alt/50 px-3.5 py-2.5">
                <span className="text-xs font-semibold text-fg">
                  {bookingCopy('Driver preference')}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWithDriver(false)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      !withDriver ? 'bg-action-bg text-action-fg' : 'text-muted hover:text-fg'
                    }`}
                  >
                    {bookingCopy('Self-drive')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWithDriver(true)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      withDriver ? 'bg-action-bg text-action-fg' : 'text-muted hover:text-fg'
                    }`}
                  >
                    {bookingCopy('With rider')}
                  </button>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={bookingCopy('Pickup point')} htmlFor="req-pickup">
                <Input
                  id="req-pickup"
                  required
                  value={pickupPoint}
                  onChange={(e) => setPickupPoint(e.target.value)}
                  placeholder={bookingCopy('e.g. Kolatoli Hotel Gate')}
                />
              </Field>
              <Field label={bookingCopy('Dropoff / route')} htmlFor="req-dropoff">
                <Input
                  id="req-dropoff"
                  required
                  value={dropoffPoint}
                  onChange={(e) => setDropoffPoint(e.target.value)}
                  placeholder={bookingCopy('e.g. Inani + Teknaf round trip')}
                />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={bookingCopy('Ride date')} htmlFor="req-date">
                <Input
                  id="req-date"
                  type="date"
                  min={todayDhaka()}
                  value={rideDate}
                  onChange={(e) => setRideDate(e.target.value)}
                />
              </Field>
              <Field label={bookingCopy('Time window')} htmlFor="req-time">
                <Input
                  id="req-time"
                  value={timeWindow}
                  onChange={(e) => setTimeWindow(e.target.value)}
                  placeholder="08:30 – 18:30"
                />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={bookingCopy('Passengers')} htmlFor="req-pax">
                <Input
                  id="req-pax"
                  type="number"
                  min={1}
                  max={selectedMeta.maxSeats}
                  value={passengerCount}
                  onChange={(e) => setPassengerCount(Number(e.target.value) || 1)}
                />
              </Field>
              <Field label={bookingCopy('Pricing mode')} htmlFor="req-unit">
                <Select
                  id="req-unit"
                  value={priceUnit}
                  onChange={(e) => setPriceUnit(e.target.value as RidePriceUnit)}
                >
                  <option value="FULL_DAY">{bookingCopy('Full Day')}</option>
                  <option value="PER_TRIP">{bookingCopy('Per Trip')}</option>
                  <option value="PER_HOUR">{bookingCopy('Per Hour')}</option>
                  <option value="PER_SEAT">{bookingCopy('Per Seat')}</option>
                </Select>
              </Field>
              <Field label={bookingCopy('Budget (Tk)')} htmlFor="req-budget">
                <Input
                  id="req-budget"
                  type="number"
                  min={100}
                  step={100}
                  value={budgetBdt}
                  onChange={(e) => setBudgetBdt(e.target.value)}
                  placeholder="6000"
                />
              </Field>
            </div>

            <Field label={bookingCopy('Trip notes (AC, luggage, stops)')} htmlFor="req-notes">
              <TextArea
                id="req-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={bookingCopy(
                  'Mention AC requirement, child seats, or airport pickup...',
                )}
              />
            </Field>

            <Button type="submit" className="w-full" size="lg">
              <Send className="size-4" aria-hidden />
              {bookingCopy('Post Request for Sealed Bids')}
            </Button>
            {attachedRoute ? <AttachedRouteBadge route={attachedRoute} /> : null}
          </form>
        </Card>
      </div>

      {/* Right: Open Requests + Sealed Bids + Active Ride Jobs */}
      <div className="space-y-6 lg:col-span-7">
        {/* Active Ride Jobs (Deposit / Settlement tracker) */}
        {jobs.length > 0 && (
          <section className="space-y-3" aria-label={bookingCopy('Active ride bookings')}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-fg">
                {bookingCopy('Active custom rides & settlement (')}
                {jobs.length})
              </h2>
            </div>
            <div className="space-y-3">
              {jobs.map((job) => (
                <Card key={job.id} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {job.publicRef}
                        </span>
                        <StatusBadge
                          tone={
                            job.status === 'SETTLED' || job.status === 'CONFIRMED'
                              ? 'success'
                              : 'warn'
                          }
                          label={job.status.replace('_', ' ')}
                        />
                      </div>
                      <h3 className="text-sm font-bold text-fg">
                        {job.vehicleLabel} · {job.providerName}
                      </h3>
                      <p className="text-xs text-muted">
                        {job.pickupPoint} → {job.dropoffPoint} ({job.rideDate}, {job.timeWindow})
                      </p>
                      {job.tourRoute ? <AttachedRouteBadge route={job.tourRoute} /> : null}
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted">
                        {job.finalTotalMinor
                          ? bookingCopy('Final fare')
                          : bookingCopy('Estimated fare')}
                      </p>
                      <p className="text-base font-extrabold text-fg tabular">
                        {formatBdtMinor(
                          job.finalTotalMinor ?? job.estimatedTotalMinor,
                          bookingCopy.lang,
                        )}
                      </p>
                    </div>
                  </div>

                  <DetailRows
                    rows={[
                      {
                        label: bookingCopy('20% Deposit paid'),
                        value: (
                          <span className="tabular font-semibold text-ok">
                            {formatBdtMinor(job.depositMinor, bookingCopy.lang)}
                          </span>
                        ),
                      },
                      {
                        label: bookingCopy('Included / Actual hours'),
                        value: job.actualHours
                          ? `${job.includedHours}h included · ${job.actualHours}h used`
                          : `${job.includedHours}h included (overtime ${formatBdtMinor(job.extraHourPriceMinor, bookingCopy.lang)}/hr)`,
                      },
                      ...(job.balanceMinor !== null
                        ? [
                            {
                              label: bookingCopy('Remaining balance'),
                              value: (
                                <span className="tabular font-bold text-fg">
                                  {formatBdtMinor(job.balanceMinor, bookingCopy.lang)}
                                </span>
                              ),
                            },
                          ]
                        : []),
                    ]}
                  />

                  {job.status === 'COMPLETED' && job.balanceMinor !== null && (
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <Button size="sm" onClick={() => handleSettleJob(job.id)}>
                        {bookingCopy('Settle Balance (')}
                        {formatBdtMinor(job.balanceMinor, bookingCopy.lang)})
                      </Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Open Quote Requests & Sealed Bids */}
        <section
          className="space-y-4"
          aria-label={bookingCopy('Ride quote requests and sealed bids')}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-fg">
              {bookingCopy('My ride requests & sealed bids (')}
              {requests.length})
            </h2>
          </div>

          {requests.map((req) => {
            const vMeta = VEHICLE_META_MAP[req.vehicleType];
            return (
              <Card key={req.id} className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/60 pb-3.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {req.publicRef}
                      </span>
                      <StatusBadge
                        tone={req.status === 'ACCEPTED' ? 'success' : 'primary'}
                        label={req.status}
                      />
                      <Badge tone="neutral">
                        <VehicleIcon type={req.vehicleType} className="size-3.5" />
                        {bookingCopy(vMeta.label)}
                      </Badge>
                    </div>
                    <h3 className="text-sm font-bold text-fg">
                      {req.destinationName}: {req.pickupPoint} → {req.dropoffPoint}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5 text-primary/80" aria-hidden />
                        {req.rideDate} ({req.timeWindow})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5 text-primary/80" aria-hidden />
                        {req.passengerCount} {bookingCopy('pax ·')}{' '}
                        {PRICE_UNIT_LABELS[req.priceUnit]}
                      </span>
                      {req.budgetMinor && (
                        <span>
                          {bookingCopy('Target:')}{' '}
                          {formatBdtMinor(req.budgetMinor, bookingCopy.lang)}
                        </span>
                      )}
                    </div>
                    {req.notes && <p className="pt-1 text-xs text-muted">{req.notes}</p>}
                    {req.tourRoute ? <AttachedRouteBadge route={req.tourRoute} /> : null}
                  </div>
                  <span className="text-xs font-medium text-muted">{req.bidsCloseLabel}</span>
                </div>

                {/* Sealed Bids list */}
                {req.bids.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line bg-surface-alt/40 p-4 text-center text-xs text-muted">
                    {bookingCopy('Waiting for verified')} {req.destinationName}{' '}
                    {bookingCopy('operators to submit sealed bids. Switch to')}{' '}
                    <span className="font-semibold text-fg">/provider/rides</span>{' '}
                    {bookingCopy('to simulate an operator bid.')}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {req.bids.map((bid) => {
                      const deposit = computeRideDepositMinor(bid.estimatedTotalMinor, 20);
                      const isCounterOpen = counterBidId === bid.id;

                      return (
                        <div
                          key={bid.id}
                          className="rounded-2xl border border-line bg-surface-alt/40 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-bold text-fg">{bid.providerName}</p>
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-warn">
                                  <Star className="size-3 fill-current" aria-hidden />
                                  {bid.providerRating.toFixed(1)}
                                </span>
                                <span className="text-xs text-muted">
                                  ({bid.completedTrips} {bookingCopy('trips)')}
                                </span>
                              </div>
                              <p className="text-xs font-medium text-fg">
                                {bid.vehicleLabel} ·{' '}
                                {bid.withDriver
                                  ? bookingCopy('With driver')
                                  : bookingCopy('Self-drive')}
                              </p>
                              <p className="text-xs text-muted">{bid.message}</p>
                            </div>

                            <div className="text-right">
                              <p className="text-base font-extrabold text-primary tabular">
                                {formatBdtMinor(bid.estimatedTotalMinor, bookingCopy.lang)}
                              </p>
                              <p className="text-[11px] text-muted tabular">
                                {bookingCopy('20% deposit:')}{' '}
                                {formatBdtMinor(deposit, bookingCopy.lang)}
                              </p>
                              <p className="text-[11px] text-muted tabular">
                                +{formatBdtMinor(bid.extraHourPriceMinor, bookingCopy.lang)}
                                {bookingCopy('/hr overtime')}
                              </p>
                            </div>
                          </div>

                          {bid.counter && (
                            <div className="flex items-center justify-between rounded-xl bg-primary-soft/60 px-3 py-2 text-xs">
                              <span className="flex items-center gap-1.5 text-fg">
                                <MessageSquare className="size-3.5 text-primary" aria-hidden />
                                {bookingCopy('Counter-offer:')}
                                <strong>
                                  {formatBdtMinor(bid.counter.proposedTotalMinor, bookingCopy.lang)}
                                </strong>{' '}
                                — {bid.counter.message}
                              </span>
                              <StatusBadge tone="warn" label={bid.counter.status} />
                            </div>
                          )}

                          {req.status === 'OPEN' && bid.status === 'ACTIVE' && (
                            <div className="space-y-2.5 pt-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <Button size="sm" onClick={() => handleAcceptBid(req, bid)}>
                                  {bookingCopy('Accept & Pay 20% Deposit (')}
                                  {formatBdtMinor(deposit, bookingCopy.lang)})
                                </Button>
                                {!bid.counter && (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      setCounterBidId(isCounterOpen ? null : bid.id);
                                      setCounterPriceBdt(
                                        String(Math.round(bid.estimatedTotalMinor / 100) - 300),
                                      );
                                    }}
                                  >
                                    {isCounterOpen
                                      ? bookingCopy('Cancel Counter')
                                      : bookingCopy('Counter-Offer (1 round)')}
                                  </Button>
                                )}
                              </div>

                              {isCounterOpen && (
                                <div className="grid gap-2 rounded-xl border border-line bg-surface p-3 sm:grid-cols-3">
                                  <Input
                                    type="number"
                                    min={100}
                                    value={counterPriceBdt}
                                    onChange={(e) => setCounterPriceBdt(e.target.value)}
                                    placeholder={bookingCopy('Proposed Tk')}
                                    aria-label={bookingCopy('Counter offer amount in Tk')}
                                  />
                                  <Input
                                    value={counterMsg}
                                    onChange={(e) => setCounterMsg(e.target.value)}
                                    placeholder={bookingCopy('Optional note to operator')}
                                    aria-label={bookingCopy('Counter offer message')}
                                  />
                                  <Button size="sm" onClick={() => handleSendCounter(req.id, bid)}>
                                    {bookingCopy('Send Counter')}
                                  </Button>
                                </div>
                              )}
                            </div>
                          )}

                          {bid.status === 'ACCEPTED' && (
                            <Badge tone="success">{bookingCopy('Accepted · Deposit paid')}</Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </section>
      </div>
    </div>
  );
}
