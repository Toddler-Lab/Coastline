'use client';
import { useCallback, useEffect, useState } from 'react';
import type {
  RideJobDto,
  RideQuoteRequestDto,
  RideVehicleOfferDto,
  RidePriceUnit,
} from '@coastline/api-contracts';
import {
  listProviderRideRequests,
  listProviderVehicleOffers,
  listProviderRideJobs,
  submitProviderRideBid,
  withdrawProviderRideBid,
  respondProviderRideCounter,
  respondProviderVehicleOffer,
  startProviderRideJob,
  completeProviderRideJob,
} from '@/lib/rides-api';
import { useSession } from '@/components/patterns/session';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input, Select } from '@/components/ui/field';
import { RowsSkeleton } from '@/components/ui/page-skeletons';
import { StaffPage } from './staff-page-shell';
export function ProviderRidesBoard() {
  const { user } = useSession();
  return <ProviderRidesBoardContent key={user?.id ?? 'anonymous'} />;
}
function ProviderRidesBoardContent() {
  const { user } = useSession();
  const [requests, setRequests] = useState<RideQuoteRequestDto[]>([]),
    [offers, setOffers] = useState<RideVehicleOfferDto[]>([]),
    [jobs, setJobs] = useState<RideJobDto[]>([]),
    [error, setError] = useState(''),
    [running, setRunning] = useState<string | null>(null);
  /** One action at a time: the pressed button shows pending, the others wait disabled. */
  const busy = running !== null;
  /** False until the first load settles, so lists show skeletons, not a false empty state. */
  const [loaded, setLoaded] = useState(false);
  const [requestRef, setRequestRef] = useState(''),
    [vehicle, setVehicle] = useState(''),
    [unit, setUnit] = useState<RidePriceUnit>('FULL_DAY'),
    [price, setPrice] = useState(''),
    [hours, setHours] = useState(8),
    [extra, setExtra] = useState('0'),
    [message, setMessage] = useState('');
  const [counters, setCounters] = useState<Record<string, string>>({}),
    [actual, setActual] = useState<Record<string, number>>({});
  const load = useCallback(async () => {
    try {
      const [r, o, j] = await Promise.all([
        listProviderRideRequests(),
        listProviderVehicleOffers(),
        listProviderRideJobs(),
      ]);
      setRequests(r);
      setOffers(o);
      setJobs(j);
      setError('');
    } catch {
      setError('Could not load ride operations. Please retry.');
    } finally {
      setLoaded(true);
    }
  }, []);
  useEffect(() => {
    setRequests([]);
    setOffers([]);
    setJobs([]);
    setLoaded(false);
    void load();
  }, [load, user?.id]);
  const canPrice = (id?: string) =>
    user?.role === 'ADMIN' ||
    !!user?.providers?.some(
      (p) => (!id || p.providerId === id) && p.role === 'OWNER' && p.serviceTypes?.includes('RIDE'),
    );
  const act = async (key: string, action: () => Promise<unknown>) => {
    setRunning(key);
    setError('');
    try {
      await action();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The operation failed. Please retry.');
    } finally {
      setRunning(null);
    }
  };
  return (
    <StaffPage
      title="Ride operations"
      description="Database listings, sealed requests, fare offers and ride jobs. Payments use SANDBOX checkout."
      actions={
        <Button variant="secondary" onClick={() => void load()}>
          Refresh
        </Button>
      }
    >
      {error && (
        <p role="alert" className="mb-4 text-danger">
          {error}
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-title-sm">Open requests</h2>
          {!loaded ? <RowsSkeleton label="Loading open requests" rows={3} /> : null}
          {loaded && !requests.length && <p className="text-muted">No open requests.</p>}
          {requests.map((r) => (
            <Card key={r.id} className="space-y-3 p-4">
              <p className="font-semibold">
                {r.publicRef} · {r.destinationName}
              </p>
              <p className="text-sm text-muted">
                {r.pickupPoint} → {r.dropoffPoint} · {r.rideDate} · {r.passengerCount} passengers
              </p>
              {canPrice() && (
                <Button size="sm" variant="secondary" onClick={() => setRequestRef(r.publicRef)}>
                  Compose bid
                </Button>
              )}
              {r.bids.map((b) => (
                <div key={b.id} className="space-y-2 border-t border-line pt-2">
                  <p>
                    {b.providerName} · {formatMoney(b.estimatedTotalMinor, b.currency)} · {b.status}
                  </p>
                  {b.status === 'ACTIVE' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      pending={running === `withdraw-${b.id}`}
                      disabled={busy && running !== `withdraw-${b.id}`}
                      onClick={() =>
                        void act(`withdraw-${b.id}`, () => withdrawProviderRideBid(b.id))
                      }
                    >
                      Withdraw bid
                    </Button>
                  )}
                  {b.counter?.status === 'PENDING' && canPrice(b.providerId) && (
                    <div className="flex gap-2">
                      <p>Counter: {formatMoney(b.counter.proposedUnitPriceMinor, b.currency)}</p>
                      <Button
                        size="sm"
                        pending={running === `counter-accept-${b.id}`}
                        disabled={busy && running !== `counter-accept-${b.id}`}
                        onClick={() =>
                          void act(`counter-accept-${b.id}`, () =>
                            respondProviderRideCounter(b.counter!.id, 'ACCEPTED'),
                          )
                        }
                      >
                        Accept counter
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        pending={running === `counter-decline-${b.id}`}
                        disabled={busy && running !== `counter-decline-${b.id}`}
                        onClick={() =>
                          void act(`counter-decline-${b.id}`, () =>
                            respondProviderRideCounter(b.counter!.id, 'DECLINED'),
                          )
                        }
                      >
                        Decline counter
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </Card>
          ))}
          {requestRef && (
            <Card className="p-4">
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act('bid', async () => {
                    await submitProviderRideBid(requestRef, {
                      vehicleLabel: vehicle,
                      priceUnit: unit,
                      unitPriceMinor: Math.round(Number(price) * 100),
                      includedHours: hours,
                      extraHourPriceMinor: Math.round(Number(extra) * 100),
                      message,
                    });
                    setRequestRef('');
                  });
                }}
              >
                <p className="font-semibold">Bid on {requestRef}</p>
                <Field label="Vehicle" htmlFor="ride-provider-vehicle">
                  <Input
                    id="ride-provider-vehicle"
                    required
                    value={vehicle}
                    onChange={(e) => setVehicle(e.target.value)}
                  />
                </Field>
                <Field label="Price unit" htmlFor="ride-provider-unit">
                  <Select
                    id="ride-provider-unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as RidePriceUnit)}
                  >
                    {['PER_TRIP', 'PER_HOUR', 'FULL_DAY', 'PER_SEAT'].map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Unit price (BDT)" htmlFor="ride-provider-price">
                  <Input
                    id="ride-provider-price"
                    required
                    type="number"
                    min={1}
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </Field>
                <Field label="Included hours" htmlFor="ride-provider-hours">
                  <Input
                    id="ride-provider-hours"
                    type="number"
                    min={1}
                    max={72}
                    value={hours}
                    onChange={(e) => setHours(Number(e.target.value))}
                  />
                </Field>
                <Field label="Extra hour (BDT)" htmlFor="ride-provider-extra">
                  <Input
                    id="ride-provider-extra"
                    type="number"
                    min={0}
                    step="0.01"
                    value={extra}
                    onChange={(e) => setExtra(e.target.value)}
                  />
                </Field>
                <Field label="Message" htmlFor="ride-provider-message">
                  <Input
                    id="ride-provider-message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </Field>
                <Button
                  pending={running === 'bid'}
                  disabled={busy && running !== 'bid'}
                  type="submit"
                >
                  Submit sealed bid
                </Button>
              </form>
            </Card>
          )}
        </section>
        <section className="space-y-3">
          <h2 className="text-title-sm">Vehicle fare offers</h2>
          {!loaded ? <RowsSkeleton label="Loading fare offers" rows={2} /> : null}
          {loaded && !offers.length && <p className="text-muted">No fare offers.</p>}
          {offers.map((o) => (
            <Card key={o.id} className="space-y-3 p-4">
              <p className="font-semibold">
                {o.packageTitle} · {o.publicRef}
              </p>
              <p className="text-sm">
                {o.providerName} · {formatMoney(o.offeredFareMinor, o.currency)} · {o.status}
              </p>
              {o.status === 'PENDING' && canPrice(o.providerId) && (
                <>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      pending={running === `offer-accept-${o.id}`}
                      disabled={busy && running !== `offer-accept-${o.id}`}
                      onClick={() =>
                        void act(`offer-accept-${o.id}`, () =>
                          respondProviderVehicleOffer(o.publicRef, 'ACCEPTED'),
                        )
                      }
                    >
                      Accept fare
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      pending={running === `offer-decline-${o.id}`}
                      disabled={busy && running !== `offer-decline-${o.id}`}
                      onClick={() =>
                        void act(`offer-decline-${o.id}`, () =>
                          respondProviderVehicleOffer(o.publicRef, 'DECLINED'),
                        )
                      }
                    >
                      Decline
                    </Button>
                  </div>
                  <Field label="Counter fare (BDT)" htmlFor={`counter-${o.id}`}>
                    <Input
                      id={`counter-${o.id}`}
                      type="number"
                      min={1}
                      step="0.01"
                      value={counters[o.id] ?? ''}
                      onChange={(e) => setCounters((v) => ({ ...v, [o.id]: e.target.value }))}
                    />
                  </Field>
                  <Button
                    size="sm"
                    variant="secondary"
                    pending={running === `offer-counter-${o.id}`}
                    disabled={
                      (busy && running !== `offer-counter-${o.id}`) || !Number(counters[o.id])
                    }
                    onClick={() =>
                      void act(`offer-counter-${o.id}`, () =>
                        respondProviderVehicleOffer(
                          o.publicRef,
                          'COUNTERED',
                          Math.round(Number(counters[o.id]) * 100),
                        ),
                      )
                    }
                  >
                    Send one counter
                  </Button>
                </>
              )}
              {o.jobRef && (
                <p className="text-sm text-muted">
                  Job {o.jobRef} · tourist must approve the deposit in checkout.
                </p>
              )}
            </Card>
          ))}
        </section>
      </div>
      <section className="mt-6 space-y-3">
        <h2 className="text-title-sm">Ride jobs</h2>
        {!loaded ? <RowsSkeleton label="Loading ride jobs" rows={2} /> : null}
        {loaded && !jobs.length && <p className="text-muted">No ride jobs.</p>}
        <div className="grid gap-3 md:grid-cols-2">
          {jobs.map((j) => (
            <Card key={j.id} className="space-y-3 p-4">
              <p className="font-semibold">
                {j.publicRef} · {j.vehicleLabel}
              </p>
              <p className="text-sm text-muted">
                {j.pickupPoint} → {j.dropoffPoint} · {j.status}
              </p>
              <p className="text-sm">
                {formatMoney(j.finalTotalMinor ?? j.estimatedTotalMinor, j.currency)}
              </p>
              {j.status === 'CONFIRMED' && (
                <Button
                  size="sm"
                  pending={running === `start-${j.id}`}
                  disabled={busy && running !== `start-${j.id}`}
                  onClick={() => void act(`start-${j.id}`, () => startProviderRideJob(j.publicRef))}
                >
                  Start ride
                </Button>
              )}
              {['CONFIRMED', 'IN_PROGRESS'].includes(j.status) && (
                <>
                  <Field label="Actual hours" htmlFor={`actual-${j.id}`}>
                    <Input
                      id={`actual-${j.id}`}
                      type="number"
                      min={1}
                      max={72}
                      value={actual[j.id] ?? j.includedHours}
                      onChange={(e) => setActual((v) => ({ ...v, [j.id]: Number(e.target.value) }))}
                    />
                  </Field>
                  <Button
                    size="sm"
                    variant="secondary"
                    pending={running === `complete-${j.id}`}
                    disabled={busy && running !== `complete-${j.id}`}
                    onClick={() =>
                      void act(`complete-${j.id}`, () =>
                        completeProviderRideJob(j.publicRef, actual[j.id] ?? j.includedHours),
                      )
                    }
                  >
                    Complete ride
                  </Button>
                </>
              )}
            </Card>
          ))}
        </div>
      </section>
    </StaffPage>
  );
}
