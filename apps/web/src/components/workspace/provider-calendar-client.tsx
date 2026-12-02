'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, Lock, Unlock } from '@/components/ui/icons';
import type {
  OfferingSlotDto,
  PortalListingSummaryDto,
  ProviderSlotCalendarDto,
} from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { formatIsoTime } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input, Select } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';

export function ProviderCalendarClient({
  listings,
  initialDate,
}: {
  listings: PortalListingSummaryDto[];
  initialDate: string;
}) {
  const toast = useToast();
  const [selectedId, setSelectedId] = useState(listings[0]?.id ?? '');
  const [date, setDate] = useState(initialDate);
  const [calendar, setCalendar] = useState<ProviderSlotCalendarDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    clientApi<ProviderSlotCalendarDto>(
      `/provider/listings/${encodeURIComponent(selectedId)}/slots?date=${encodeURIComponent(date)}`,
    )
      .then((data) => {
        if (!cancelled) setCalendar(data);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof ApiError ? caught.message : 'Could not load slots.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, date]);

  async function toggleBlock(slot: OfferingSlotDto) {
    setBusySlotId(slot.id);
    try {
      const updated = await clientApi<OfferingSlotDto>(
        `/provider/slots/${encodeURIComponent(slot.id)}/block`,
        {
          method: 'POST',
          body: JSON.stringify({ isBlocked: !slot.isBlocked }),
        },
      );
      setCalendar((prev) =>
        prev
          ? {
              ...prev,
              offerings: prev.offerings.map((o) => ({
                ...o,
                slots: o.slots.map((s) => (s.id === slot.id ? updated : s)),
              })),
            }
          : prev,
      );
      toast.push(updated.isBlocked ? 'Slot blocked.' : 'Slot reopened for bookings.', 'success');
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not update slot.',
        'danger',
      );
    } finally {
      setBusySlotId(null);
    }
  }

  if (listings.length === 0) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No slot-based listings"
        body="Time-slot, departure, and ticket listings appear here for instant slot blocking. For Hotels, Dining Tables, and Sunbeds, manage rooms/tables/beds inside Listings."
      />
    );
  }

  return (
    <div className="space-y-5">
      <Card className="grid gap-4 p-4 sm:grid-cols-2">
        <Field label="Listing" htmlFor="cal-listing">
          <Select
            id="cal-listing"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {listings.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title} ({l.type})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date (Asia/Dhaka)" htmlFor="cal-date">
          <Input
            id="cal-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
      </Card>

      {error ? <Notice tone="danger">{error}</Notice> : null}

      {loading ? (
        <Card className="p-6 text-body-sm text-muted">Loading schedule...</Card>
      ) : !calendar || calendar.offerings.length === 0 ? (
        <EmptyState
          title="No timed slots on this listing"
          body="Add an offering on this listing (or switch to a boat/activity/tour listing) to block or reopen time slots."
        />
      ) : (
        <div className="space-y-4">
          {calendar.offerings.map((offering) => (
            <Card key={offering.id} className="space-y-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-title-sm">{offering.name}</h2>
                <span className="text-caption text-muted">Capacity {offering.capacity}</span>
              </div>
              {offering.slots.length === 0 ? (
                <p className="text-body-sm text-muted">No scheduled departures on {date}.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {offering.slots.map((slot) => (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between gap-3 rounded-sm border border-line bg-surface-alt p-3"
                    >
                      <div>
                        <p className="tabular text-label">
                          {formatIsoTime(slot.startsAt)} – {formatIsoTime(slot.endsAt)}
                        </p>
                        <p className="tabular text-caption text-muted">
                          Booked {slot.booked} / {slot.capacity} · {slot.remaining} left
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge
                          tone={slot.isBlocked ? 'danger' : 'success'}
                          label={slot.isBlocked ? 'Blocked' : 'Open'}
                        />
                        <Button
                          size="sm"
                          variant={slot.isBlocked ? 'secondary' : 'text'}
                          loading={busySlotId === slot.id}
                          onClick={() => void toggleBlock(slot)}
                        >
                          {slot.isBlocked ? (
                            <>
                              <Unlock aria-hidden className="size-4" /> Reopen
                            </>
                          ) : (
                            <>
                              <Lock aria-hidden className="size-4" /> Block
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
