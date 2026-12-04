'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  LockKeyhole,
  MapPin,
  Play,
  Send,
  Users,
} from '@/components/ui/icons';
import {
  INITIAL_RIDE_JOBS,
  INITIAL_RIDE_REQUESTS,
  INITIAL_TOURIST_OFFERS,
  PRICE_UNIT_LABELS,
  VEHICLE_META_MAP,
  computeRideTotalMinor,
  formatBdtMinor,
  type RideBid,
  type RideJob,
  type RidePriceUnit,
  type RideQuoteRequest,
  type TouristVehicleOffer,
} from '@/lib/rides-data';
import {
  completeProviderRideJob,
  listProviderRideJobs,
  listProviderRideRequests,
  listProviderVehicleOffers,
  respondProviderRideCounter,
  respondProviderVehicleOffer,
  startProviderRideJob,
  submitProviderRideBid,
  withdrawProviderRideBid,
} from '@/lib/rides-api';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, DetailRows } from '@/components/ui/display';
import { EmptyState } from '@/components/ui/feedback-states';
import { Field, Input, Select } from '@/components/ui/field';
import { StaffPage } from '@/components/workspace/staff-page-shell';
import { VehicleIcon } from '@/components/rides/vehicle-icon';
import { AttachedRouteBadge } from '@/components/planner/attached-route-badge';

type Tab = 'requests' | 'offers' | 'bids' | 'jobs';

export function ProviderRidesBoard() {
  const [tab, setTab] = useState<Tab>('requests');
  const [requests, setRequests] = useState<RideQuoteRequest[]>(INITIAL_RIDE_REQUESTS);
  const [offers, setOffers] = useState<TouristVehicleOffer[]>(INITIAL_TOURIST_OFFERS);
  const [jobs, setJobs] = useState<RideJob[]>(INITIAL_RIDE_JOBS);
  const [counterOfferId, setCounterOfferId] = useState<string | null>(null);
  const [counterOfferBdt, setCounterOfferBdt] = useState('');

  // Bid composer state
  const [biddingReqId, setBiddingReqId] = useState<string | null>(null);
  const [vehicleLabel, setVehicleLabel] = useState('Toyota Hiace Super GL (12-Seat, AC)');
  const [priceUnit, setPriceUnit] = useState<RidePriceUnit>('FULL_DAY');
  const [unitFareBdt, setUnitFareBdt] = useState('6200');
  const [includedHours, setIncludedHours] = useState(10);
  const [extraHourBdt, setExtraHourBdt] = useState('600');
  const [bidMessage, setBidMessage] = useState('');

  // Complete ride actual hours state
  const [completingJobId, setCompletingJobId] = useState<string | null>(null);
  const [actualHoursInput, setActualHoursInput] = useState('10');

  const myProviderId = 'prov-caravan';
  const myProviderName = 'Coastal Caravan BD';

  useEffect(() => {
    let active = true;
    Promise.all([
      listProviderRideRequests(),
      listProviderVehicleOffers(),
      listProviderRideJobs(),
    ])
      .then(([apiReqs, apiOffers, apiJobs]) => {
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
              status: r.status === 'ACCEPTED' ? 'ACCEPTED' : r.status === 'OPEN' ? 'OPEN' : 'CLOSED',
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
                status: b.status === 'ACCEPTED' ? 'ACCEPTED' : b.status === 'WITHDRAWN' ? 'WITHDRAWN' : b.status === 'ACTIVE' ? 'ACTIVE' : 'DECLINED',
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
        if (apiOffers.length > 0) {
          setOffers(
            apiOffers.map((o) => ({
              id: o.id,
              publicRef: o.publicRef,
              packageId: o.packageSlug,
              packageTitle: o.packageTitle,
              vehicleType: o.vehicleType,
              vehicleModel: o.vehicleModel,
              providerName: o.providerName,
              destinationName: o.destinationSlug,
              listedFareMinor: o.listedFareMinor,
              offeredFareMinor: o.offeredFareMinor,
              counterFareMinor: o.counterFareMinor,
              rideDate: o.rideDate,
              pickupTime: o.pickupTime,
              pickupPoint: o.pickupPoint,
              message: o.message ?? '',
              status: o.status,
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

  const myBids = requests.flatMap((req) =>
    req.bids
      .filter((b) => b.providerId === myProviderId || b.id.startsWith('rbid-') === false)
      .map((bid) => ({ req, bid })),
  );

  const handleSubmitBid = async (e: FormEvent, req: RideQuoteRequest) => {
    e.preventDefault();
    const unitMinor = Math.round((Number(unitFareBdt) || 0) * 100);
    const extraMinor = Math.round((Number(extraHourBdt) || 0) * 100);
    if (unitMinor <= 0) return;

    try {
      const apiBid = await submitProviderRideBid(req.publicRef, {
        vehicleLabel: vehicleLabel.trim() || VEHICLE_META_MAP[req.vehicleType].examples,
        priceUnit,
        unitPriceMinor: unitMinor,
        includedHours,
        extraHourPriceMinor: extraMinor,
        message: bidMessage.trim() || undefined,
      });
      setRequests((prev) =>
        prev.map((r) =>
          r.id !== req.id
            ? r
            : {
                ...r,
                bids: [
                  ...r.bids,
                  {
                    id: apiBid.id,
                    providerId: apiBid.providerId,
                    providerName: apiBid.providerName,
                    providerRating: 4.9,
                    completedTrips: 50,
                    vehicleType: apiBid.vehicleType,
                    vehicleLabel: apiBid.vehicleLabel,
                    withDriver: apiBid.withDriver,
                    priceUnit: apiBid.priceUnit,
                    unitPriceMinor: apiBid.unitPriceMinor,
                    includedHours: apiBid.includedHours,
                    extraHourPriceMinor: apiBid.extraHourPriceMinor,
                    estimatedTotalMinor: apiBid.estimatedTotalMinor,
                    message: apiBid.message ?? '',
                    status: 'ACTIVE',
                    counter: null,
                  },
                ],
              },
        ),
      );
      setBiddingReqId(null);
      setBidMessage('');
      setTab('bids');
      return;
    } catch {
      // Offline / demo fallback
    }

    const estimatedTotalMinor = computeRideTotalMinor(
      priceUnit,
      unitMinor,
      includedHours,
      extraMinor,
      req.estimatedHours,
      req.passengerCount,
    );

    const newBid: RideBid = {
      id: `rbid-${Date.now()}`,
      providerId: myProviderId,
      providerName: myProviderName,
      providerRating: 4.9,
      completedTrips: 142,
      vehicleType: req.vehicleType,
      vehicleLabel: vehicleLabel.trim() || VEHICLE_META_MAP[req.vehicleType].examples,
      withDriver: req.withDriver,
      priceUnit,
      unitPriceMinor: unitMinor,
      includedHours,
      extraHourPriceMinor: extraMinor,
      estimatedTotalMinor,
      message: bidMessage.trim() || 'Fuel, tolls, and verified driver included.',
      status: 'ACTIVE',
      counter: null,
    };

    setRequests((prev) =>
      prev.map((r) =>
        r.id === req.id ? { ...r, bids: [...r.bids, newBid] } : r,
      ),
    );
    setBiddingReqId(null);
    setBidMessage('');
    setTab('bids');
  };

  const handleWithdrawBid = async (reqId: string, bidId: string) => {
    try {
      await withdrawProviderRideBid(bidId);
    } catch {
      // Fallback
    }
    setRequests((prev) =>
      prev.map((r) =>
        r.id !== reqId
          ? r
          : {
              ...r,
              bids: r.bids.map((b) =>
                b.id === bidId ? { ...b, status: 'WITHDRAWN' } : b,
              ),
            },
      ),
    );
  };

  const handleCounterDecision = async (
    reqId: string,
    bidId: string,
    decision: 'ACCEPTED' | 'DECLINED',
  ) => {
    const targetReq = requests.find((r) => r.id === reqId);
    const targetBid = targetReq?.bids.find((b) => b.id === bidId);
    if (targetBid?.counter) {
      try {
        await respondProviderRideCounter(targetBid.counter.id, decision);
      } catch {
        // Fallback
      }
    }
    setRequests((prev) =>
      prev.map((r) =>
        r.id !== reqId
          ? r
          : {
              ...r,
              bids: r.bids.map((b) => {
                if (b.id !== bidId || !b.counter) return b;
                return {
                  ...b,
                  unitPriceMinor:
                    decision === 'ACCEPTED'
                      ? b.counter.proposedUnitPriceMinor
                      : b.unitPriceMinor,
                  estimatedTotalMinor:
                    decision === 'ACCEPTED'
                      ? b.counter.proposedTotalMinor
                      : b.estimatedTotalMinor,
                  counter: { ...b.counter, status: decision },
                };
              }),
            },
      ),
    );
  };

  const handleStartJob = async (jobId: string) => {
    const target = jobs.find((j) => j.id === jobId);
    if (target) {
      try {
        await startProviderRideJob(target.publicRef);
      } catch {
        // Fallback
      }
    }
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, status: 'IN_PROGRESS' } : j)),
    );
  };

  const handleCompleteJob = async (job: RideJob) => {
    const hours = Math.max(1, Number(actualHoursInput) || job.includedHours);
    try {
      const apiUpdated = await completeProviderRideJob(job.publicRef, hours);
      setJobs((prev) =>
        prev.map((j) =>
          j.id !== job.id
            ? j
            : {
                ...j,
                actualHours: apiUpdated.actualHours,
                finalTotalMinor: apiUpdated.finalTotalMinor,
                balanceMinor: apiUpdated.balanceMinor,
                status: 'COMPLETED',
              },
        ),
      );
      setCompletingJobId(null);
      return;
    } catch {
      // Fallback
    }
    const finalTotalMinor = computeRideTotalMinor(
      job.priceUnit,
      job.unitPriceMinor,
      job.includedHours,
      job.extraHourPriceMinor,
      hours,
      job.passengerCount,
    );
    const balanceMinor = Math.max(0, finalTotalMinor - job.depositMinor);

    setJobs((prev) =>
      prev.map((j) =>
        j.id !== job.id
          ? j
          : {
              ...j,
              actualHours: hours,
              finalTotalMinor,
              balanceMinor,
              status: 'COMPLETED',
            },
      ),
    );
    setCompletingJobId(null);
  };

  const handleOfferDecision = async (
    offer: TouristVehicleOffer,
    decision: 'ACCEPTED' | 'COUNTERED' | 'DECLINED',
    counterFareMinor?: number,
  ) => {
    try {
      await respondProviderVehicleOffer(offer.publicRef, decision, counterFareMinor);
    } catch {
      // Fallback
    }
    setOffers((prev) =>
      prev.map((o) =>
        o.id !== offer.id
          ? o
          : {
              ...o,
              status: decision,
              counterFareMinor:
                decision === 'COUNTERED' ? (counterFareMinor ?? null) : o.counterFareMinor,
            },
      ),
    );
  };

  return (
    <StaffPage
      title="Ride Bids & Trips"
      description="Respond to tourist vehicle requests with sealed bids, manage counter-offers, and record completed ride hours."
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={tab === 'requests' ? 'primary' : 'secondary'}
            onClick={() => setTab('requests')}
          >
            Open Requests ({requests.filter((r) => r.status === 'OPEN').length})
          </Button>
          <Button
            size="sm"
            variant={tab === 'offers' ? 'primary' : 'secondary'}
            onClick={() => setTab('offers')}
          >
            Tourist Offers ({offers.filter((o) => o.status === 'PENDING').length})
          </Button>
          <Button
            size="sm"
            variant={tab === 'bids' ? 'primary' : 'secondary'}
            onClick={() => setTab('bids')}
          >
            My Sealed Bids ({myBids.length})
          </Button>
          <Button
            size="sm"
            variant={tab === 'jobs' ? 'primary' : 'secondary'}
            onClick={() => setTab('jobs')}
          >
            Ride Jobs ({jobs.length})
          </Button>
        </div>
      }
    >
      {tab === 'requests' && (
        <div className="space-y-4">
          {requests.filter((r) => r.status === 'OPEN').length === 0 ? (
            <EmptyState
              title="No open ride requests"
              body="When tourists post custom vehicle hire requests in your destination, they will appear here."
            />
          ) : (
            requests
              .filter((r) => r.status === 'OPEN')
              .map((req) => {
                const vMeta = VEHICLE_META_MAP[req.vehicleType];
                const alreadyBid = req.bids.some(
                  (b) => b.providerId === myProviderId && b.status === 'ACTIVE',
                );
                const isBidding = biddingReqId === req.id;

                return (
                  <Card key={req.id} className="p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-primary">
                            {req.publicRef}
                          </span>
                          <Badge tone="neutral">
                            <VehicleIcon type={req.vehicleType} className="size-3.5" />
                            {vMeta.label}
                          </Badge>
                          <Badge tone="primary">
                            <LockKeyhole className="size-3" aria-hidden />
                            Sealed Bidding
                          </Badge>
                        </div>
                        <h3 className="text-base font-bold text-fg">
                          {req.destinationName}: {req.pickupPoint} → {req.dropoffPoint}
                        </h3>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3.5 text-primary/80" aria-hidden />
                            {req.rideDate} ({req.timeWindow})
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="size-3.5 text-primary/80" aria-hidden />
                            {req.passengerCount} pax · {PRICE_UNIT_LABELS[req.priceUnit]}
                          </span>
                          {req.budgetMinor && (
                            <span className="font-semibold text-fg">
                              Tourist budget: {formatBdtMinor(req.budgetMinor)}
                            </span>
                          )}
                        </div>
                        {req.notes && (
                          <p className="text-xs text-muted">{req.notes}</p>
                        )}
                        {req.tourRoute ? <AttachedRouteBadge route={req.tourRoute} /> : null}
                      </div>

                      {alreadyBid ? (
                        <Badge tone="success">Bid submitted</Badge>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() =>
                            setBiddingReqId(isBidding ? null : req.id)
                          }
                        >
                          {isBidding ? 'Close Form' : 'Submit Sealed Bid'}
                        </Button>
                      )}
                    </div>

                    {isBidding && (
                      <form
                        onSubmit={(e) => handleSubmitBid(e, req)}
                        className="grid gap-3 rounded-2xl border border-line bg-surface-alt/50 p-4 sm:grid-cols-2 lg:grid-cols-3"
                      >
                        <Field label="Vehicle model & AC" htmlFor={`v-${req.id}`}>
                          <Input
                            id={`v-${req.id}`}
                            value={vehicleLabel}
                            onChange={(e) => setVehicleLabel(e.target.value)}
                            required
                          />
                        </Field>
                        <Field label="Pricing unit" htmlFor={`u-${req.id}`}>
                          <Select
                            id={`u-${req.id}`}
                            value={priceUnit}
                            onChange={(e) =>
                              setPriceUnit(e.target.value as RidePriceUnit)
                            }
                          >
                            <option value="FULL_DAY">Full Day</option>
                            <option value="PER_TRIP">Per Trip</option>
                            <option value="PER_HOUR">Per Hour</option>
                            <option value="PER_SEAT">Per Seat</option>
                          </Select>
                        </Field>
                        <Field label="Quoted fare (Tk)" htmlFor={`f-${req.id}`}>
                          <Input
                            id={`f-${req.id}`}
                            type="number"
                            min={100}
                            value={unitFareBdt}
                            onChange={(e) => setUnitFareBdt(e.target.value)}
                            required
                          />
                        </Field>
                        <Field label="Included hours" htmlFor={`h-${req.id}`}>
                          <Input
                            id={`h-${req.id}`}
                            type="number"
                            min={1}
                            value={includedHours}
                            onChange={(e) =>
                              setIncludedHours(Number(e.target.value) || 1)
                            }
                          />
                        </Field>
                        <Field label="Overtime rate (Tk/hr)" htmlFor={`o-${req.id}`}>
                          <Input
                            id={`o-${req.id}`}
                            type="number"
                            min={0}
                            value={extraHourBdt}
                            onChange={(e) => setExtraHourBdt(e.target.value)}
                          />
                        </Field>
                        <Field label="Operator note" htmlFor={`m-${req.id}`}>
                          <Input
                            id={`m-${req.id}`}
                            value={bidMessage}
                            onChange={(e) => setBidMessage(e.target.value)}
                            placeholder="Fuel, tolls & hotel pickup included"
                          />
                        </Field>
                        <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                          <Button type="submit" size="sm">
                            <Send className="size-3.5" aria-hidden />
                            Send Sealed Bid
                          </Button>
                        </div>
                      </form>
                    )}
                  </Card>
                );
              })
          )}
        </div>
      )}

      {tab === 'offers' && (
        <div className="space-y-4">
          {offers.length === 0 ? (
            <EmptyState
              title="No direct tourist offers"
              body="When tourists propose their own fare on one of your fixed-fare vehicles, their bid appears here."
            />
          ) : (
            offers.map((offer) => (
              <Card key={offer.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {offer.publicRef}
                      </span>
                      <StatusBadge
                        tone={
                          offer.status === 'ACCEPTED'
                            ? 'success'
                            : offer.status === 'DECLINED'
                              ? 'neutral'
                              : 'warn'
                        }
                        label={offer.status}
                      />
                    </div>
                    <h3 className="text-sm font-bold text-fg">
                      {offer.packageTitle} ({offer.vehicleModel})
                    </h3>
                    <p className="text-xs text-muted">
                      {offer.destinationName} · {offer.rideDate} at {offer.pickupTime} · Pickup:{' '}
                      {offer.pickupPoint}
                    </p>
                    {offer.message && (
                      <p className="text-xs text-fg">{offer.message}</p>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-muted line-through tabular">
                      Listed: {formatBdtMinor(offer.listedFareMinor)}
                    </p>
                    <p className="text-base font-extrabold text-primary tabular">
                      Tourist bid: {formatBdtMinor(offer.offeredFareMinor)}
                    </p>
                    {offer.counterFareMinor !== null && (
                      <p className="text-xs font-semibold text-fg tabular">
                        Your counter: {formatBdtMinor(offer.counterFareMinor)}
                      </p>
                    )}
                  </div>
                </div>

                {offer.status === 'PENDING' && (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleOfferDecision(offer, 'ACCEPTED')}
                      >
                        Accept {formatBdtMinor(offer.offeredFareMinor)}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setCounterOfferId(
                            counterOfferId === offer.id ? null : offer.id,
                          );
                          setCounterOfferBdt(
                            String(Math.round((offer.listedFareMinor + offer.offeredFareMinor) / 200)),
                          );
                        }}
                      >
                        Counter Fare
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleOfferDecision(offer, 'DECLINED')}
                      >
                        Decline
                      </Button>
                    </div>

                    {counterOfferId === offer.id && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-alt/60 p-3">
                        <Input
                          type="number"
                          min={100}
                          className="w-36"
                          value={counterOfferBdt}
                          onChange={(e) => setCounterOfferBdt(e.target.value)}
                          aria-label="Counter fare in Tk"
                        />
                        <Button
                          size="sm"
                          onClick={() => {
                            const minor = Math.round((Number(counterOfferBdt) || 0) * 100);
                            if (minor <= 0) return;
                            void handleOfferDecision(offer, 'COUNTERED', minor);
                            setCounterOfferId(null);
                          }}
                        >
                          Send Counter
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'bids' && (
        <div className="space-y-4">
          {myBids.length === 0 ? (
            <EmptyState
              title="No sealed bids yet"
              body="Submit a sealed bid on an open tourist request to track it here."
            />
          ) : (
            myBids.map(({ req, bid }) => (
              <Card key={bid.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {req.publicRef}
                      </span>
                      <StatusBadge
                        tone={bid.status === 'ACCEPTED' ? 'success' : 'primary'}
                        label={bid.status}
                      />
                    </div>
                    <h3 className="text-sm font-bold text-fg">
                      {bid.vehicleLabel} · {req.pickupPoint} → {req.dropoffPoint}
                    </h3>
                    <p className="text-xs text-muted">
                      {req.rideDate} ({req.timeWindow}) · {bid.includedHours}h included (+{formatBdtMinor(bid.extraHourPriceMinor)}/hr)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-extrabold text-fg tabular">
                      {formatBdtMinor(bid.estimatedTotalMinor)}
                    </p>
                    <p className="text-[11px] text-muted">
                      {PRICE_UNIT_LABELS[bid.priceUnit]}
                    </p>
                  </div>
                </div>

                {bid.counter && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warn/30 bg-warn/10 p-3 text-xs">
                    <span>
                      Tourist counter-offer:{' '}
                      <strong>{formatBdtMinor(bid.counter.proposedTotalMinor)}</strong>{' '}
                      — {bid.counter.message}
                    </span>
                    {bid.counter.status === 'PENDING' ? (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() =>
                            handleCounterDecision(req.id, bid.id, 'ACCEPTED')
                          }
                        >
                          Accept Counter
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            handleCounterDecision(req.id, bid.id, 'DECLINED')
                          }
                        >
                          Decline
                        </Button>
                      </div>
                    ) : (
                      <StatusBadge
                        tone={bid.counter.status === 'ACCEPTED' ? 'success' : 'neutral'}
                        label={bid.counter.status}
                      />
                    )}
                  </div>
                )}

                {bid.status === 'ACTIVE' && (
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleWithdrawBid(req.id, bid.id)}
                    >
                      Withdraw Bid
                    </Button>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'jobs' && (
        <div className="space-y-4">
          {jobs.length === 0 ? (
            <EmptyState
              title="No active ride jobs"
              body="Once a tourist accepts your bid and pays the 20% deposit, the trip appears here."
            />
          ) : (
            jobs.map((job) => {
              const isCompleting = completingJobId === job.id;
              return (
                <Card key={job.id} className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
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
                        {job.vehicleLabel} · {job.destinationName}
                      </h3>
                      <p className="flex items-center gap-1.5 text-xs text-muted">
                        <MapPin className="size-3.5 text-primary/80" aria-hidden />
                        {job.pickupPoint} → {job.dropoffPoint} ({job.rideDate})
                      </p>
                      {job.tourRoute ? <AttachedRouteBadge route={job.tourRoute} /> : null}
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted">20% Deposit held</p>
                      <p className="text-base font-extrabold text-ok tabular">
                        {formatBdtMinor(job.depositMinor)}
                      </p>
                    </div>
                  </div>

                  <DetailRows
                    rows={[
                      {
                        label: 'Estimated fare',
                        value: formatBdtMinor(job.estimatedTotalMinor),
                      },
                      {
                        label: 'Included / Overtime',
                        value: `${job.includedHours}h included · +${formatBdtMinor(job.extraHourPriceMinor)}/hr`,
                      },
                      ...(job.finalTotalMinor !== null
                        ? [
                            {
                              label: 'Final settled fare',
                              value: `${formatBdtMinor(job.finalTotalMinor)} (${job.actualHours}h used)`,
                            },
                          ]
                        : []),
                    ]}
                  />

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {job.status === 'CONFIRMED' && (
                      <Button size="sm" onClick={() => handleStartJob(job.id)}>
                        <Play className="size-3.5" aria-hidden />
                        Start Ride
                      </Button>
                    )}
                    {job.status === 'IN_PROGRESS' && !isCompleting && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setCompletingJobId(job.id);
                          setActualHoursInput(String(job.includedHours));
                        }}
                      >
                        <CheckCircle2 className="size-3.5" aria-hidden />
                        Complete &amp; Record Hours
                      </Button>
                    )}
                    {isCompleting && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-alt/60 p-2.5">
                        <label
                          htmlFor={`hrs-${job.id}`}
                          className="text-xs font-semibold text-fg"
                        >
                          Actual hours used:
                        </label>
                        <Input
                          id={`hrs-${job.id}`}
                          type="number"
                          min={1}
                          className="w-20"
                          value={actualHoursInput}
                          onChange={(e) => setActualHoursInput(e.target.value)}
                        />
                        <Button size="sm" onClick={() => handleCompleteJob(job)}>
                          Save &amp; Request Balance
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}
    </StaffPage>
  );
}
