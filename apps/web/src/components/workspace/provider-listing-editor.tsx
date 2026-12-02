'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Archive, Plus, Send } from '@/components/ui/icons';
import type {
  DiningAdminVenueDto,
  HotelRoomStatus,
  OfferingPriceUnit,
  PortalListingDetailDto,
  SunbedStatus,
} from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input, Select, TextArea } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback-states';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { MenuEditor, VenueSettingsForm } from './venue-editor';

const PRICE_UNITS: OfferingPriceUnit[] = [
  'PER_PERSON',
  'PER_BOOKING',
  'PER_SEAT',
  'PER_HOUR',
  'PER_PACKAGE',
  'PER_TICKET',
];

function listingStatusTone(
  status: PortalListingDetailDto['status'],
): 'success' | 'info' | 'warn' | 'danger' | 'neutral' {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING_REVIEW':
      return 'info';
    case 'CHANGES_REQUESTED':
    case 'DRAFT':
      return 'warn';
    case 'REJECTED':
    case 'SUSPENDED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function ProviderListingEditor({
  listing: initial,
  diningVenue,
}: {
  listing: PortalListingDetailDto;
  diningVenue?: DiningAdminVenueDto | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [listing, setListing] = useState(initial);
  const isOwner = listing.actorMemberRole === 'OWNER' || listing.actorMemberRole === 'ADMIN';

  // Core listing form state
  const [title, setTitle] = useState(listing.title);
  const [titleBn, setTitleBn] = useState(listing.titleBn ?? '');
  const [summary, setSummary] = useState(listing.summary);
  const [description, setDescription] = useState(listing.description);
  const [fromPriceTaka, setFromPriceTaka] = useState(String(Math.round(listing.fromPriceMinor / 100)));
  const [freeUntilHours, setFreeUntilHours] = useState(
    String(listing.cancellationPolicy.freeUntilHours),
  );
  const [lateRefundPercent, setLateRefundPercent] = useState(
    String(listing.cancellationPolicy.lateRefundPercent),
  );
  const [savingCore, setSavingCore] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Add offering sheet state
  const [addOfferingOpen, setAddOfferingOpen] = useState(false);
  const [offName, setOffName] = useState('');
  const [offPriceTaka, setOffPriceTaka] = useState('1500');
  const [offUnit, setOffUnit] = useState<OfferingPriceUnit>('PER_PERSON');
  const [offCap, setOffCap] = useState('10');
  const [offDuration, setOffDuration] = useState('60');
  const [offTimes, setOffTimes] = useState('09:00, 14:00, 16:30');
  const [savingOff, setSavingOff] = useState(false);

  async function saveCore(event: React.FormEvent) {
    event.preventDefault();
    if (!isOwner) return;
    const priceMinor = Math.round((Number(fromPriceTaka) || 0) * 100);
    setSavingCore(true);
    try {
      const updated = await clientApi<PortalListingDetailDto>(
        `/provider/listings/${encodeURIComponent(listing.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            title: title.trim(),
            titleBn: titleBn.trim() || null,
            summary: summary.trim(),
            description: description.trim(),
            fromPriceMinor: priceMinor,
            cancellationPolicy: {
              freeUntilHours: Number(freeUntilHours) || 6,
              lateRefundPercent: Number(lateRefundPercent) || 50,
              noShowRefundPercent: 0,
            },
          }),
        },
      );
      setListing(updated);
      toast.push(
        listing.status === 'ACTIVE'
          ? 'Revision submitted for Admin approval. Your live listing remains unchanged until approved.'
          : 'Listing saved.',
        'success',
      );
      router.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not save listing.',
        'danger',
      );
    } finally {
      setSavingCore(false);
    }
  }

  async function submitReview() {
    setSubmitting(true);
    try {
      const updated = await clientApi<PortalListingDetailDto>(
        `/provider/listings/${encodeURIComponent(listing.id)}/submit`,
        { method: 'POST', body: '{}' },
      );
      setListing(updated);
      toast.push('Submitted for Admin review.', 'success');
      router.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not submit for review.',
        'danger',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function archiveListing() {
    setSubmitting(true);
    try {
      const updated = await clientApi<PortalListingDetailDto>(
        `/provider/listings/${encodeURIComponent(listing.id)}/archive`,
        { method: 'POST', body: '{}' },
      );
      setListing(updated);
      toast.push('Listing archived and hidden from Explore.', 'success');
      router.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not archive listing.',
        'danger',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function addOffering() {
    if (!offName.trim()) return;
    setSavingOff(true);
    try {
      const startTimes = offTimes
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^\d{2}:\d{2}$/.test(s));
      const updated = await clientApi<PortalListingDetailDto>(
        `/provider/listings/${encodeURIComponent(listing.id)}/offerings`,
        {
          method: 'POST',
          body: JSON.stringify({
            name: offName.trim(),
            priceMinor: Math.round((Number(offPriceTaka) || 0) * 100),
            priceUnit: offUnit,
            capacity: Math.max(1, Number(offCap) || 10),
            durationMinutes: Math.max(15, Number(offDuration) || 60),
            startTimes: startTimes.length ? startTimes : ['09:00', '14:00'],
          }),
        },
      );
      setListing(updated);
      setAddOfferingOpen(false);
      setOffName('');
      toast.push('Offering added with 7 days of generated slots.', 'success');
      router.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not add offering.',
        'danger',
      );
    } finally {
      setSavingOff(false);
    }
  }

  async function toggleOfferingActive(offeringId: string, isActive: boolean) {
    try {
      await clientApi(`/provider/offerings/${encodeURIComponent(offeringId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      });
      setListing((prev) => ({
        ...prev,
        offerings: prev.offerings.map((o) => (o.id === offeringId ? { ...o, isActive } : o)),
      }));
      toast.push(isActive ? 'Offering enabled.' : 'Offering paused.', 'success');
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Update failed.', 'danger');
    }
  }

  async function updateHotelRoom(roomId: string, status: HotelRoomStatus) {
    try {
      await clientApi(`/provider/hotel-rooms/${encodeURIComponent(roomId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setListing((prev) =>
        prev.hotelInventory
          ? {
              ...prev,
              hotelInventory: {
                ...prev.hotelInventory,
                roomTypes: prev.hotelInventory.roomTypes.map((rt) => ({
                  ...rt,
                  rooms: rt.rooms.map((r) => (r.id === roomId ? { ...r, status } : r)),
                })),
              },
            }
          : prev,
      );
      toast.push(`Room updated to ${status}.`, 'success');
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Could not update room.', 'danger');
    }
  }

  async function updateRoomTypePrice(roomTypeId: string, currentMinor: number) {
    const input = window.prompt(
      'Enter new nightly rate in Tk:',
      String(Math.round(currentMinor / 100)),
    );
    if (!input) return;
    const nextMinor = Math.round(Number(input) * 100);
    if (!Number.isFinite(nextMinor) || nextMinor < 100) return;
    try {
      await clientApi(`/provider/room-types/${encodeURIComponent(roomTypeId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ basePriceMinor: nextMinor }),
      });
      setListing((prev) =>
        prev.hotelInventory
          ? {
              ...prev,
              hotelInventory: {
                ...prev.hotelInventory,
                roomTypes: prev.hotelInventory.roomTypes.map((rt) =>
                  rt.id === roomTypeId ? { ...rt, basePriceMinor: nextMinor } : rt,
                ),
              },
            }
          : prev,
      );
      toast.push('Room rate updated.', 'success');
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Could not update rate.', 'danger');
    }
  }

  async function updateSunbedStatus(sunbedId: string, status: SunbedStatus) {
    try {
      await clientApi(`/provider/sunbeds/${encodeURIComponent(sunbedId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setListing((prev) =>
        prev.sunbedInventory
          ? {
              ...prev,
              sunbedInventory: {
                ...prev.sunbedInventory,
                sunbeds: prev.sunbedInventory.sunbeds.map((s) =>
                  s.id === sunbedId ? { ...s, status } : s,
                ),
              },
            }
          : prev,
      );
      toast.push(`Sunbed set to ${status}.`, 'success');
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not update sunbed.',
        'danger',
      );
    }
  }

  async function toggleTable(tableId: string, isActive: boolean) {
    try {
      await clientApi(`/provider/dining-tables/${encodeURIComponent(tableId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      });
      setListing((prev) =>
        prev.diningInventory
          ? {
              ...prev,
              diningInventory: {
                ...prev.diningInventory,
                tables: prev.diningInventory.tables.map((t) =>
                  t.id === tableId ? { ...t, isActive } : t,
                ),
              },
            }
          : prev,
      );
      toast.push(isActive ? 'Table enabled.' : 'Table taken offline.', 'success');
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not update table.',
        'danger',
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={listingStatusTone(listing.status)} label={listing.status.replace(/_/g, ' ')} />
        <span className="rounded-sm bg-surface-alt px-2 py-0.5 text-caption text-muted">
          {listing.type} · {listing.bookingMode}
        </span>
        <span className="rounded-sm bg-primary-soft px-2 py-0.5 text-caption text-primary">
          Role: {listing.actorMemberRole}
        </span>
        {listing.hasPendingRevision ? (
          <StatusBadge tone="info" label="Revision pending admin review" />
        ) : null}
      </div>

      {listing.statusReason ? (
        <Notice tone="warn" title="Reviewer feedback">
          {listing.statusReason}
        </Notice>
      ) : null}

      {!isOwner ? (
        <Notice tone="info">
          Signed in as STAFF. Operational toggles (room maintenance, sunbed out-of-service, menu
          sold-out, slot blocking) are active, while core listing details and prices require OWNER
          permission.
        </Notice>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,460px)_1fr]">
        <form onSubmit={saveCore} className="space-y-4">
          <Card className="space-y-4 p-5">
            <h2 className="text-title">Listing details</h2>
            {listing.status === 'ACTIVE' && isOwner ? (
              <p className="text-caption text-muted">
                This listing is live. Saving changes creates a pending revision for Admin diff
                review so visitors continue seeing the approved version in the meantime.
              </p>
            ) : null}
            <Field label="Title" htmlFor="lst-title">
              <Input
                id="lst-title"
                value={title}
                disabled={!isOwner}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field label="Title in Bangla" htmlFor="lst-title-bn" optional>
              <Input
                id="lst-title-bn"
                lang="bn"
                value={titleBn}
                disabled={!isOwner}
                onChange={(e) => setTitleBn(e.target.value)}
              />
            </Field>
            <Field label="Short summary" htmlFor="lst-summary">
              <Input
                id="lst-summary"
                value={summary}
                disabled={!isOwner}
                onChange={(e) => setSummary(e.target.value)}
              />
            </Field>
            <Field label="Full description" htmlFor="lst-desc">
              <TextArea
                id="lst-desc"
                rows={4}
                value={description}
                disabled={!isOwner}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="From price (Tk)" htmlFor="lst-price">
                <Input
                  id="lst-price"
                  inputMode="numeric"
                  value={fromPriceTaka}
                  disabled={!isOwner}
                  onChange={(e) => setFromPriceTaka(e.target.value)}
                />
              </Field>
              <Field label="Free cancel (h)" htmlFor="lst-cancel-h">
                <Input
                  id="lst-cancel-h"
                  inputMode="numeric"
                  value={freeUntilHours}
                  disabled={!isOwner}
                  onChange={(e) => setFreeUntilHours(e.target.value)}
                />
              </Field>
              <Field label="Late refund (%)" htmlFor="lst-refund-pct">
                <Input
                  id="lst-refund-pct"
                  inputMode="numeric"
                  value={lateRefundPercent}
                  disabled={!isOwner}
                  onChange={(e) => setLateRefundPercent(e.target.value)}
                />
              </Field>
            </div>
            {isOwner ? (
              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="submit" loading={savingCore}>
                  {listing.status === 'ACTIVE' ? 'Submit revision' : 'Save draft'}
                </Button>
                {(listing.status === 'DRAFT' || listing.status === 'CHANGES_REQUESTED') ? (
                  <Button
                    type="button"
                    variant="secondary"
                    loading={submitting}
                    onClick={() => void submitReview()}
                  >
                    <Send aria-hidden className="size-4" /> Send for review
                  </Button>
                ) : null}
                {listing.status !== 'ARCHIVED' ? (
                  <Button
                    type="button"
                    variant="text"
                    loading={submitting}
                    onClick={() => void archiveListing()}
                  >
                    <Archive aria-hidden className="size-4" /> Archive
                  </Button>
                ) : null}
              </div>
            ) : null}
          </Card>
        </form>

        <div className="space-y-6">
          {/* Hotel Inventory Panel */}
          {listing.hotelInventory ? (
            <Card className="space-y-4 p-5">
              <h2 className="text-title">Rooms & Rates</h2>
              <p className="text-body-sm text-muted">
                Check-in {listing.hotelInventory.checkInTime} · Check-out{' '}
                {listing.hotelInventory.checkOutTime}
              </p>
              <div className="space-y-4">
                {listing.hotelInventory.roomTypes.map((rt) => (
                  <div key={rt.id} className="rounded-md border border-line p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-title-sm">{rt.name}</p>
                        <p className="tabular text-body-sm text-muted">
                          {formatMoney(rt.basePriceMinor, rt.currency)} / night · up to{' '}
                          {rt.maxGuests} guests · {rt.bedConfig}
                        </p>
                      </div>
                      {isOwner ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void updateRoomTypePrice(rt.id, rt.basePriceMinor)}
                        >
                          Edit rate
                        </Button>
                      ) : null}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {rt.rooms.map((room) => (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() =>
                            void updateHotelRoom(
                              room.id,
                              room.status === 'AVAILABLE' ? 'MAINTENANCE' : 'AVAILABLE',
                            )
                          }
                          className="inline-flex items-center gap-2 rounded-sm border border-line bg-surface-alt px-3 py-1.5 text-caption hover:border-primary"
                        >
                          <span className="font-mono font-semibold">#{room.roomNumber}</span>
                          <StatusBadge
                            tone={room.status === 'AVAILABLE' ? 'success' : 'warn'}
                            label={room.status === 'AVAILABLE' ? 'Ready' : 'Maintenance'}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {/* Dining Inventory Panel */}
          {listing.diningInventory && diningVenue ? (
            <div className="space-y-6">
              <VenueSettingsForm venue={diningVenue} canEdit={isOwner} />
              <Card className="space-y-3 p-5">
                <h2 className="text-title">Tables</h2>
                {listing.diningInventory.tables.length === 0 ? (
                  <p className="text-body-sm text-muted">No reservable tables configured.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {listing.diningInventory.tables.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => void toggleTable(t.id, !t.isActive)}
                        className="inline-flex items-center gap-2 rounded-sm border border-line bg-surface-alt px-3 py-1.5 text-caption hover:border-primary"
                      >
                        <span className="font-mono font-semibold">{t.code}</span>
                        <span>{t.seats} seats</span>
                        <StatusBadge
                          tone={t.isActive ? 'success' : 'neutral'}
                          label={t.isActive ? 'Active' : 'Offline'}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </Card>
              <MenuEditor venue={diningVenue} canEditPrices={isOwner} />
            </div>
          ) : null}

          {/* Sunbed Inventory Panel */}
          {listing.sunbedInventory ? (
            <Card className="space-y-4 p-5">
              <h2 className="text-title">Sunbed Row ({listing.sunbedInventory.code})</h2>
              <p className="text-body-sm text-muted">
                Default rate{' '}
                {formatMoney(listing.sunbedInventory.defaultHourlyPriceMinor, listing.currency)} /
                hour. Tap any bed to toggle Available vs Out of service.
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {listing.sunbedInventory.sunbeds.map((bed) => (
                  <button
                    key={bed.id}
                    type="button"
                    onClick={() =>
                      void updateSunbedStatus(
                        bed.id,
                        bed.status === 'AVAILABLE' ? 'OUT_OF_SERVICE' : 'AVAILABLE',
                      )
                    }
                    className="flex flex-col items-start gap-1 rounded-sm border border-line bg-surface-alt p-2.5 text-left hover:border-primary"
                  >
                    <span className="font-mono text-label">{bed.code}</span>
                    <span className="tabular text-caption text-muted">
                      {formatMoney(bed.hourlyPriceMinor, bed.currency)}/h
                    </span>
                    <StatusBadge
                      tone={bed.status === 'AVAILABLE' ? 'success' : 'warn'}
                      label={bed.status === 'AVAILABLE' ? 'Available' : 'Out of service'}
                    />
                  </button>
                ))}
              </div>
            </Card>
          ) : null}

          {/* Generic Offerings Panel */}
          {!listing.hotelInventory && !listing.diningInventory && !listing.sunbedInventory ? (
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-title">Offerings & Packages</h2>
                {isOwner ? (
                  <Button size="sm" onClick={() => setAddOfferingOpen(true)}>
                    <Plus aria-hidden className="size-4" /> Add offering
                  </Button>
                ) : null}
              </div>
              {listing.offerings.length === 0 ? (
                <p className="text-body-sm text-muted">
                  No bookable offerings yet. Add an offering to auto-generate upcoming bookable
                  slots.
                </p>
              ) : (
                <div className="divide-y divide-line">
                  {listing.offerings.map((o) => (
                    <div
                      key={o.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="text-title-sm">{o.name}</p>
                        <p className="tabular text-body-sm text-muted">
                          {formatMoney(o.priceMinor, o.currency)} ({o.priceUnit.replace(/_/g, ' ')})
                          · Capacity {o.capacity} · {o.upcomingSlotCount} upcoming slots
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void toggleOfferingActive(o.id, !o.isActive)}
                      >
                        {o.isActive ? 'Pause' : 'Resume'}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ) : null}
        </div>
      </div>

      <Sheet
        open={addOfferingOpen}
        onClose={() => setAddOfferingOpen(false)}
        title="Add bookable offering"
        footer={
          <Button size="lg" block loading={savingOff} onClick={() => void addOffering()}>
            Create offering & generate slots
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label="Offering name" htmlFor="off-name">
            <Input
              id="off-name"
              value={offName}
              onChange={(e) => setOffName(e.target.value)}
              placeholder="e.g. Morning Boat Departure"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price (Tk)" htmlFor="off-price">
              <Input
                id="off-price"
                inputMode="numeric"
                value={offPriceTaka}
                onChange={(e) => setOffPriceTaka(e.target.value)}
              />
            </Field>
            <Field label="Price unit" htmlFor="off-unit">
              <Select
                id="off-unit"
                value={offUnit}
                onChange={(e) => setOffUnit(e.target.value as OfferingPriceUnit)}
              >
                {PRICE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u.replace(/_/g, ' ')}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Capacity per slot" htmlFor="off-cap">
              <Input
                id="off-cap"
                type="number"
                min={1}
                value={offCap}
                onChange={(e) => setOffCap(e.target.value)}
              />
            </Field>
            <Field label="Duration (minutes)" htmlFor="off-dur">
              <Input
                id="off-dur"
                type="number"
                min={15}
                value={offDuration}
                onChange={(e) => setOffDuration(e.target.value)}
              />
            </Field>
          </div>
          <Field
            label="Daily departure/start times (HH:mm, comma-separated)"
            htmlFor="off-times"
          >
            <Input
              id="off-times"
              value={offTimes}
              onChange={(e) => setOffTimes(e.target.value)}
              placeholder="09:00, 14:00, 16:30"
            />
          </Field>
        </div>
      </Sheet>
    </div>
  );
}
