'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useNavigate } from '@/components/ui/progress-line';
import { ChevronRight, Plus } from '@/components/ui/icons';
import type {
  BookingMode,
  DestinationSummaryDto,
  ListingType,
  PortalListingDetailDto,
  PortalListingSummaryDto,
  ProviderDashboardDto,
} from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input, Select, TextArea } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import { Photo } from '@/components/patterns/spot-hub-sections';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';

const BOOKING_MODES: BookingMode[] = [
  'TIME_SLOT',
  'DEPARTURE',
  'ENTRY',
  'NIGHTS',
  'ORDER',
  'QUOTE',
  'INFO',
];

function toneFor(status: PortalListingSummaryDto['status']) {
  if (status === 'ACTIVE') return 'success' as const;
  if (status === 'PENDING_REVIEW') return 'info' as const;
  if (status === 'CHANGES_REQUESTED' || status === 'DRAFT') return 'warn' as const;
  if (status === 'REJECTED' || status === 'SUSPENDED') return 'danger' as const;
  return 'neutral' as const;
}

export function ProviderListingsClient({
  listings: initial,
  providers,
  destinations,
}: {
  listings: PortalListingSummaryDto[];
  providers: ProviderDashboardDto['providers'];
  destinations: Array<{ id: string; slug: string; name: string }>;
}) {
  const nav = useNavigate();
  const toast = useToast();
  const [listings, setListings] = useState(initial);
  const [createOpen, setCreateOpen] = useState(false);

  const ownerProviders = providers.filter(
    (p) => (p.memberRole === 'OWNER' || p.memberRole === 'ADMIN') && p.status === 'APPROVED',
  );
  const [providerId, setProviderId] = useState(ownerProviders[0]?.id ?? '');
  const selectedProvider = ownerProviders.find((p) => p.id === providerId);
  const allowedTypes: ListingType[] = selectedProvider?.serviceTypes.length
    ? selectedProvider.serviceTypes
    : ['ACTIVITY', 'TOUR', 'BOAT', 'RIDE', 'TICKET'];

  const [type, setType] = useState<ListingType>(allowedTypes[0] ?? 'ACTIVITY');
  const [bookingMode, setBookingMode] = useState<BookingMode>('TIME_SLOT');
  const [destinationId, setDestinationId] = useState(destinations[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [priceTaka, setPriceTaka] = useState('1200');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createListing() {
    if (!title.trim() || !summary.trim() || !description.trim() || !destinationId) {
      setError('Fill in title, summary, description, and destination.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await clientApi<PortalListingDetailDto>('/provider/listings', {
        method: 'POST',
        body: JSON.stringify({
          providerId: providerId || undefined,
          destinationId,
          type,
          bookingMode,
          title: title.trim(),
          summary: summary.trim(),
          description: description.trim(),
          fromPriceMinor: Math.round((Number(priceTaka) || 0) * 100),
          submitForReview: true,
        }),
      });
      setListings((prev) => [created, ...prev]);
      setCreateOpen(false);
      setTitle('');
      setSummary('');
      setDescription('');
      toast.push('Listing created and submitted for Admin approval.', 'success');
      nav.push(`/provider/listings/${created.id}`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not create listing.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {ownerProviders.length > 0 ? (
        <div className="flex justify-end">
          <Button onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden className="size-4" /> New listing
          </Button>
        </div>
      ) : null}

      {listings.length === 0 ? (
        <EmptyState
          title="No listings yet"
          body="Create your first service listing or wait for your provider application to be approved."
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {listings.map((item) => (
            <li key={item.id}>
              <Link href={`/provider/listings/${item.id}`} className="block h-full">
                <Card className="flex h-full flex-col overflow-hidden hover:border-primary">
                  <Photo
                    src={item.featuredImage}
                    alt={item.title}
                    className="aspect-[16/9] w-full"
                  />
                  <div className="flex flex-1 flex-col gap-1.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-title-sm">{item.title}</h2>
                      <StatusBadge
                        tone={toneFor(item.status)}
                        label={item.status.replace(/_/g, ' ')}
                      />
                    </div>
                    <p className="text-caption text-muted">
                      {item.type} · {item.destinationName}
                      {item.spotName ? ` · ${item.spotName}` : ''}
                    </p>
                    <p className="line-clamp-2 text-body-sm text-muted">{item.summary}</p>
                    <p className="tabular text-label text-fg">
                      From {formatMoney(item.fromPriceMinor, item.currency)}
                    </p>
                    {item.hasPendingRevision ? (
                      <span className="text-caption font-semibold text-primary">
                        Revision awaiting admin review
                      </span>
                    ) : null}
                    <span className="mt-auto inline-flex items-center gap-1 pt-2 text-label text-primary">
                      Manage listing & inventory <ChevronRight aria-hidden className="size-5" />
                    </span>
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create new service listing"
        footer={
          <Button size="lg" block pending={saving || nav.pending} onClick={() => void createListing()}>
            Create & submit for approval
          </Button>
        }
      >
        <div className="space-y-4">
          {ownerProviders.length > 1 ? (
            <Field label="Business" htmlFor="new-lst-provider">
              <Select
                id="new-lst-provider"
                value={providerId}
                onChange={(e) => setProviderId(e.target.value)}
              >
                {ownerProviders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Service type" htmlFor="new-lst-type">
              <Select
                id="new-lst-type"
                value={type}
                onChange={(e) => setType(e.target.value as ListingType)}
              >
                {allowedTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Booking mode" htmlFor="new-lst-mode">
              <Select
                id="new-lst-mode"
                value={bookingMode}
                onChange={(e) => setBookingMode(e.target.value as BookingMode)}
              >
                {BOOKING_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m.replace(/_/g, ' ')}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Destination" htmlFor="new-lst-dest">
            <Select
              id="new-lst-dest"
              value={destinationId}
              onChange={(e) => setDestinationId(e.target.value)}
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Listing title" htmlFor="new-lst-title">
            <Input
              id="new-lst-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Kaptai Lake Sunset Wooden Boat"
            />
          </Field>
          <Field label="Summary" htmlFor="new-lst-summary">
            <Input
              id="new-lst-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="One-line highlight shown on discovery cards"
            />
          </Field>
          <Field label="Description" htmlFor="new-lst-desc">
            <TextArea
              id="new-lst-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field label="Starting price (Tk)" htmlFor="new-lst-price">
            <Input
              id="new-lst-price"
              inputMode="numeric"
              value={priceTaka}
              onChange={(e) => setPriceTaka(e.target.value)}
            />
          </Field>
          {error ? <Notice tone="danger">{error}</Notice> : null}
        </div>
      </Sheet>
    </div>
  );
}
