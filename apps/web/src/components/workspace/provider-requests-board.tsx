'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type {
  PhotographerDetailDto,
  PhotoJobDto,
  PhotoPriceUnit,
  QuoteRequestDto,
} from '@coastline/api-contracts';
import { Camera, Check, Clock3, MapPin, Send, Sparkles, X } from '@/components/ui/icons';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, DetailRows, Money } from '@/components/ui/display';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import { RowsSkeleton } from '@/components/ui/page-skeletons';
import { Field, Input, Select, TextArea } from '@/components/ui/field';
import { StaffPage } from '@/components/workspace/staff-page-shell';
import {
  approveProviderJob,
  declineProviderJob,
  deliverProviderJob,
  getProviderPhotographerProfile,
  listProviderJobs,
  listProviderRequests,
  respondToCounter,
  startProviderJob,
  submitProviderBid,
  updateProviderPhotographerProfile,
  withdrawProviderBid,
} from '@/lib/photographers';

type Tab = 'requests' | 'jobs' | 'profile';

const SAMPLE_PREVIEW_URLS = [
  '/media/places/coxs_laboni.webp',
  '/media/places/coxs_beach_waves.webp',
  '/media/places/coxs_inani.webp',
  '/media/places/coxs_sugandha.webp',
];

export function ProviderRequestsBoard() {
  const [tab, setTab] = useState<Tab>('requests');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [requests, setRequests] = useState<QuoteRequestDto[]>([]);
  const [jobs, setJobs] = useState<PhotoJobDto[]>([]);
  const [profile, setProfile] = useState<PhotographerDetailDto | null>(null);

  const [activeRequestRef, setActiveRequestRef] = useState<string | null>(null);
  const [bidUnit, setBidUnit] = useState<PhotoPriceUnit>('PER_PACKAGE');
  const [bidPriceTk, setBidPriceTk] = useState('100');
  const [bidIncluded, setBidIncluded] = useState('20');
  const [bidExtraTk, setBidExtraTk] = useState('5');
  const [bidDeliveryHours, setBidDeliveryHours] = useState('24');
  const [bidMessage, setBidMessage] = useState('');

  const [deliveringRef, setDeliveringRef] = useState<string | null>(null);
  const [deliveredCount, setDeliveredCount] = useState('20');
  const [deliveryLink, setDeliveryLink] = useState('https://coastline.demo/gallery/preview');

  async function refreshAll() {
    setLoading(true);
    setError(null);
    try {
      const [reqs, jobList, prof] = await Promise.all([
        listProviderRequests(),
        listProviderJobs(),
        getProviderPhotographerProfile().catch(() => null),
      ]);
      setRequests(reqs);
      setJobs(jobList);
      setProfile(prof);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load photographer workspace.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshAll();
  }, []);

  async function handleSubmitBid(e: FormEvent, requestRef: string) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await submitProviderBid(requestRef, {
        priceUnit: bidUnit,
        unitPriceMinor: Math.round(Number(bidPriceTk) * 100),
        includedCount: Number(bidIncluded),
        extraUnitPriceMinor: Math.round(Number(bidExtraTk) * 100),
        deliveryHours: Number(bidDeliveryHours),
        message: bidMessage.trim() || undefined,
      });
      setActiveRequestRef(null);
      setBidMessage('');
      setNotice(`Sealed bid submitted for ${requestRef}.`);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit bid.');
    }
  }

  async function handleWithdrawBid(bidId: string) {
    setError(null);
    setNotice(null);
    try {
      await withdrawProviderBid(bidId);
      setNotice('Bid withdrawn.');
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to withdraw bid.');
    }
  }

  async function handleCounterDecision(counterId: string, decision: 'accept' | 'decline') {
    setError(null);
    setNotice(null);
    try {
      await respondToCounter(counterId, decision);
      setNotice(
        decision === 'accept'
          ? 'Counter-offer accepted — your bid has been updated.'
          : 'Counter-offer declined — your original bid remains active.',
      );
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to respond to counter-offer.');
    }
  }

  async function handleJobAction(action: () => Promise<PhotoJobDto>, successMsg: string) {
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(successMsg);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Job action failed.');
    }
  }

  async function handleDeliverSubmit(e: FormEvent, ref: string) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const count = Number(deliveredCount) || 20;
      const previews = Array.from({ length: Math.min(count, 24) }, (_, idx) => ({
        imageUrl: SAMPLE_PREVIEW_URLS[idx % SAMPLE_PREVIEW_URLS.length],
        caption: `Preview ${idx + 1}`,
      }));
      await deliverProviderJob(ref, {
        deliveredCount: count,
        deliveryLink: deliveryLink.trim() || undefined,
        previews,
      });
      setDeliveringRef(null);
      setNotice(`Previews delivered for ${ref}. Waiting for tourist selection & settlement.`);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to deliver previews.');
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setError(null);
    setNotice(null);
    try {
      const updated = await updateProviderPhotographerProfile({
        specialty: profile.specialty,
        bio: profile.bio,
        bookingMode: profile.bookingMode,
        responseMinutes: profile.responseMinutes,
      });
      setProfile(updated);
      setNotice('Photographer profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    }
  }

  return (
    <StaffPage
      title="Photographer Studio & Requests"
      description="View open quote requests in your destination, submit sealed bids, and deliver shoots."
      actions={
        <div className="flex gap-2">
          <Button
            variant={tab === 'requests' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setTab('requests')}
          >
            Open requests ({requests.length})
          </Button>
          <Button
            variant={tab === 'jobs' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setTab('jobs')}
          >
            Jobs ({jobs.length})
          </Button>
          {profile && (
            <Button
              variant={tab === 'profile' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('profile')}
            >
              Profile
            </Button>
          )}
        </div>
      }
    >
      {error && (
        <div className="mb-4">
          <Notice tone="danger">{error}</Notice>
        </div>
      )}
      {notice && (
        <div className="mb-4">
          <Notice tone="success">{notice}</Notice>
        </div>
      )}

      {loading ? (
        <RowsSkeleton label="Loading photographer workspace" />
      ) : !profile && requests.length === 0 && jobs.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="No photographer profile linked"
          body="Switch to a photographer demo account (e.g. Rafi Hasan, Nila Rahman, Arif Chowdhury, or Sami Ahmed) in the top bar to manage requests and shoots."
        />
      ) : (
        <>
          {tab === 'requests' && (
            <div className="space-y-4">
              {requests.length === 0 ? (
                <EmptyState
                  icon={Sparkles}
                  title="No open requests right now"
                  body="When tourists post photography requests in your destination, they will appear here for sealed bidding."
                />
              ) : (
                requests.map((req) => (
                  <Card key={req.id} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted">{req.publicRef}</span>
                          <Badge tone="info">{req.style}</Badge>
                          <StatusBadge tone="success" label="Open" />
                        </div>
                        <h2 className="mt-1 text-title-md">
                          {req.destinationName}
                          {req.spotName ? ` · ${req.spotName}` : ''}
                        </h2>
                        <p className="mt-1 flex flex-wrap items-center gap-3 text-body-sm text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Clock3 className="h-3.5 w-3.5" />
                            {req.shootDate} · {req.timeWindow}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {req.partySize} · ~{req.expectedCount} photos
                          </span>
                        </p>
                        {req.notes && <p className="mt-2 text-body-sm">{req.notes}</p>}
                      </div>

                      {req.budgetMinor !== null && (
                        <div className="text-right">
                          <div className="text-caption text-muted">Target budget</div>
                          <div className="text-title-md">
                            <Money minor={req.budgetMinor} />
                          </div>
                        </div>
                      )}
                    </div>

                    {req.myBid ? (
                      <div className="mt-4 rounded-xl border border-line bg-surface-subtle p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold uppercase tracking-wide text-muted">
                              Your sealed bid (Rev {req.myBid.revision})
                            </div>
                            <div className="mt-1 text-title-sm">
                              <Money minor={req.myBid.estimatedTotalMinor} /> estimated ·{' '}
                              {req.myBid.includedCount} photos · {req.myBid.deliveryHours}h delivery
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge
                              tone={req.myBid.status === 'COUNTERED' ? 'warn' : 'info'}
                              label={req.myBid.status}
                            />
                            {(req.myBid.status === 'ACTIVE' ||
                              req.myBid.status === 'COUNTERED') && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleWithdrawBid(req.myBid!.id)}
                              >
                                Withdraw
                              </Button>
                            )}
                          </div>
                        </div>

                        {req.myBid.counter && req.myBid.counter.status === 'PENDING' && (
                          <div className="mt-3 rounded-lg border border-line bg-surface p-3">
                            <div className="text-body-sm font-medium">
                              Tourist counter-offer:{' '}
                              <Money minor={req.myBid.counter.proposedTotalMinor} />
                            </div>
                            {req.myBid.counter.message && (
                              <p className="mt-1 text-xs text-muted">
                                “{req.myBid.counter.message}”
                              </p>
                            )}
                            <div className="mt-2 flex gap-2">
                              <Button
                                size="sm"
                                onClick={() =>
                                  handleCounterDecision(req.myBid!.counter!.id, 'accept')
                                }
                              >
                                <Check className="mr-1 h-3.5 w-3.5" />
                                Accept counter
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  handleCounterDecision(req.myBid!.counter!.id, 'decline')
                                }
                              >
                                <X className="mr-1 h-3.5 w-3.5" />
                                Decline
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : activeRequestRef === req.publicRef ? (
                      <form
                        onSubmit={(e) => handleSubmitBid(e, req.publicRef)}
                        className="mt-4 grid gap-3 rounded-xl border border-line bg-surface-subtle p-4 sm:grid-cols-2"
                      >
                        <Field label="Pricing unit" htmlFor={`bid-unit-${req.publicRef}`}>
                          <Select
                            id={`bid-unit-${req.publicRef}`}
                            value={bidUnit}
                            onChange={(e) => setBidUnit(e.target.value as PhotoPriceUnit)}
                          >
                            <option value="PER_PACKAGE">Per package</option>
                            <option value="PER_PHOTO">Per photo</option>
                            <option value="PER_HOUR">Per hour</option>
                          </Select>
                        </Field>
                        <Field
                          label="Unit / package price (Tk)"
                          htmlFor={`bid-price-${req.publicRef}`}
                        >
                          <Input
                            id={`bid-price-${req.publicRef}`}
                            type="number"
                            min={1}
                            value={bidPriceTk}
                            onChange={(e) => setBidPriceTk(e.target.value)}
                            required
                          />
                        </Field>
                        <Field label="Included photos" htmlFor={`bid-included-${req.publicRef}`}>
                          <Input
                            id={`bid-included-${req.publicRef}`}
                            type="number"
                            min={1}
                            value={bidIncluded}
                            onChange={(e) => setBidIncluded(e.target.value)}
                            required
                          />
                        </Field>
                        <Field
                          label="Extra photo price (Tk)"
                          htmlFor={`bid-extra-${req.publicRef}`}
                        >
                          <Input
                            id={`bid-extra-${req.publicRef}`}
                            type="number"
                            min={0}
                            value={bidExtraTk}
                            onChange={(e) => setBidExtraTk(e.target.value)}
                          />
                        </Field>
                        <Field label="Delivery hours" htmlFor={`bid-delivery-${req.publicRef}`}>
                          <Input
                            id={`bid-delivery-${req.publicRef}`}
                            type="number"
                            min={1}
                            value={bidDeliveryHours}
                            onChange={(e) => setBidDeliveryHours(e.target.value)}
                          />
                        </Field>
                        <Field
                          label="Note to tourist"
                          htmlFor={`bid-note-${req.publicRef}`}
                          className="sm:col-span-2"
                        >
                          <TextArea
                            id={`bid-note-${req.publicRef}`}
                            rows={2}
                            value={bidMessage}
                            onChange={(e) => setBidMessage(e.target.value)}
                            placeholder="Mention your meeting spot or gear…"
                          />
                        </Field>
                        <div className="flex gap-2 sm:col-span-2">
                          <Button type="submit" size="sm">
                            <Send className="mr-1.5 h-3.5 w-3.5" />
                            Submit sealed bid
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setActiveRequestRef(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <div className="mt-4">
                        <Button size="sm" onClick={() => setActiveRequestRef(req.publicRef)}>
                          Submit sealed bid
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
                  icon={Camera}
                  title="No photography jobs yet"
                  body="Accepted bids and direct package bookings will appear here."
                />
              ) : (
                jobs.map((job) => (
                  <Card key={job.id} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted">{job.publicRef}</span>
                          <StatusBadge
                            tone={
                              job.status === 'SETTLED'
                                ? 'success'
                                : job.status === 'DISPUTED' || job.status === 'CANCELLED'
                                  ? 'danger'
                                  : 'info'
                            }
                            label={job.status}
                          />
                        </div>
                        <h3 className="mt-1 text-title-md">
                          {job.touristName} · {job.shootDate} ({job.timeSlot})
                        </h3>
                      </div>
                      <div className="text-right">
                        <div className="text-caption text-muted">
                          {job.finalTotalMinor !== null ? 'Final total' : 'Estimated total'}
                        </div>
                        <div className="text-title-md">
                          <Money minor={job.finalTotalMinor ?? job.estimatedTotalMinor} />
                        </div>
                      </div>
                    </div>

                    <div className="mt-3">
                      <DetailRows
                        rows={[
                          { label: 'Deposit paid', value: <Money minor={job.depositMinor} /> },
                          {
                            label: 'Delivered / selected',
                            value: `${job.deliveredCount ?? '—'} / ${job.selectedCount ?? '—'}`,
                          },
                        ]}
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {job.status === 'AWAITING_APPROVAL' && (
                        <>
                          <Button
                            size="sm"
                            onClick={() =>
                              handleJobAction(
                                () => approveProviderJob(job.publicRef),
                                `Job ${job.publicRef} approved.`,
                              )
                            }
                          >
                            Approve booking
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              handleJobAction(
                                () => declineProviderJob(job.publicRef),
                                `Job ${job.publicRef} declined and deposit refunded.`,
                              )
                            }
                          >
                            Decline & refund
                          </Button>
                        </>
                      )}

                      {job.status === 'SCHEDULED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            handleJobAction(
                              () => startProviderJob(job.publicRef),
                              `Shoot ${job.publicRef} marked in progress.`,
                            )
                          }
                        >
                          Start shoot
                        </Button>
                      )}

                      {(job.status === 'SCHEDULED' || job.status === 'IN_PROGRESS') && (
                        <Button size="sm" onClick={() => setDeliveringRef(job.publicRef)}>
                          Deliver previews
                        </Button>
                      )}
                    </div>

                    {deliveringRef === job.publicRef && (
                      <form
                        onSubmit={(e) => handleDeliverSubmit(e, job.publicRef)}
                        className="mt-4 grid gap-3 rounded-xl border border-line bg-surface-subtle p-4 sm:grid-cols-2"
                      >
                        <Field
                          label="Delivered photo count"
                          htmlFor={`deliver-count-${job.publicRef}`}
                        >
                          <Input
                            id={`deliver-count-${job.publicRef}`}
                            type="number"
                            min={1}
                            value={deliveredCount}
                            onChange={(e) => setDeliveredCount(e.target.value)}
                            required
                          />
                        </Field>
                        <Field label="Delivery link" htmlFor={`deliver-link-${job.publicRef}`}>
                          <Input
                            id={`deliver-link-${job.publicRef}`}
                            type="url"
                            value={deliveryLink}
                            onChange={(e) => setDeliveryLink(e.target.value)}
                          />
                        </Field>
                        <div className="flex gap-2 sm:col-span-2">
                          <Button type="submit" size="sm">
                            Send watermarked previews
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setDeliveringRef(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === 'profile' && profile && (
            <Card className="p-5">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <Field label="Specialty headline" htmlFor="prof-specialty">
                  <Input
                    id="prof-specialty"
                    value={profile.specialty}
                    onChange={(e) => setProfile({ ...profile, specialty: e.target.value })}
                  />
                </Field>
                <Field label="Bio" htmlFor="prof-bio">
                  <TextArea
                    id="prof-bio"
                    rows={3}
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Booking mode" htmlFor="prof-mode">
                    <Select
                      id="prof-mode"
                      value={profile.bookingMode}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          bookingMode: e.target.value as PhotographerDetailDto['bookingMode'],
                        })
                      }
                    >
                      <option value="INSTANT_BOOK">Instant Book</option>
                      <option value="REQUEST_ONLY">Request only</option>
                    </Select>
                  </Field>
                  <Field label="Typical response (minutes)" htmlFor="prof-response">
                    <Input
                      id="prof-response"
                      type="number"
                      min={1}
                      value={profile.responseMinutes}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          responseMinutes: Number(e.target.value) || 15,
                        })
                      }
                    />
                  </Field>
                </div>
                <Button type="submit" size="sm">
                  Save profile
                </Button>
              </form>
            </Card>
          )}
        </>
      )}
    </StaffPage>
  );
}
