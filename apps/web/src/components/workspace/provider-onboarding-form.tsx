'use client';

import { useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { Upload } from '@/components/ui/icons';
import type { ListingType, MediaDto } from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Field, Input, Select, TextArea } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';

const APPLY_TYPES: ListingType[] = [
  'STAY',
  'DINING',
  'SUNBED',
  'BOAT',
  'TOUR',
  'ACTIVITY',
  'RIDE',
  'TICKET',
  'PHOTOGRAPHER',
  'GUIDE',
];

export function ProviderOnboardingForm({
  destinations,
}: {
  destinations: Array<{ id: string; name: string }>;
}) {
  const nav = useNavigate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [destinationId, setDestinationId] = useState(destinations[0]?.id ?? '');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [kindSummary, setKindSummary] = useState('');
  const [about, setAbout] = useState('');
  const [payoutMethodLabel, setPayoutMethodLabel] = useState('');
  const [serviceTypes, setServiceTypes] = useState<ListingType[]>(['ACTIVITY']);
  const [docMediaIds, setDocMediaIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleType(t: ListingType) {
    setServiceTypes((prev) =>
      prev.includes(t)
        ? prev.length > 1
          ? prev.filter((item) => item !== t)
          : prev
        : [...prev, t],
    );
  }

  async function uploadDocument(file: File | null) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('purpose', 'PROVIDER_DOC');
      const res = await fetch('/api/v1/media', {
        method: 'POST',
        body: formData,
        credentials: 'same-origin',
      });
      const json = (await res.json()) as { data?: MediaDto; error?: { message: string } };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || 'Document upload failed.');
      }
      setDocMediaIds((prev) => [...prev, json.data!.id]);
      toast.push('Verification image uploaded privately.', 'success');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !phone.trim() || !destinationId || serviceTypes.length === 0) {
      setError('Enter your business name, phone, destination, and at least one service type.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await clientApi('/provider/applications', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          nameBn: nameBn.trim() || null,
          kindSummary: kindSummary.trim() || null,
          destinationId,
          phone: phone.trim(),
          email: email.trim() || null,
          about: about.trim() || null,
          payoutMethodLabel: payoutMethodLabel.trim() || null,
          serviceTypes,
          documentMediaIds: docMediaIds,
        }),
      });
      toast.push('Provider application submitted! Redirecting to your portal.', 'success');
      nav.push('/provider');
      nav.refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not submit application.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-5">
      <Card className="space-y-4 p-6">
        <h2 className="text-title">Business details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" htmlFor="prv-name">
            <Input
              id="prv-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ratargul Eco Boats"
            />
          </Field>
          <Field label="Business name (Bangla)" htmlFor="prv-name-bn" optional>
            <Input
              id="prv-name-bn"
              lang="bn"
              value={nameBn}
              onChange={(e) => setNameBn(e.target.value)}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Primary destination" htmlFor="prv-dest">
            <Select
              id="prv-dest"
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
          <Field label="Business phone" htmlFor="prv-phone">
            <Input
              id="prv-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+880 1700 000000"
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contact email" htmlFor="prv-email" optional>
            <Input
              id="prv-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field
            label="Payout method label"
            htmlFor="prv-payout"
            optional
            hint="Display label only (e.g. bKash Merchant ending 042). Never enter PINs or card numbers."
          >
            <Input
              id="prv-payout"
              value={payoutMethodLabel}
              onChange={(e) => setPayoutMethodLabel(e.target.value)}
              placeholder="bKash Merchant · 017**-***042"
            />
          </Field>
        </div>
        <Field label="Short summary" htmlFor="prv-summary" optional>
          <Input
            id="prv-summary"
            value={kindSummary}
            onChange={(e) => setKindSummary(e.target.value)}
            placeholder="e.g. Local boat tours & eco guides"
          />
        </Field>
        <Field label="About your business" htmlFor="prv-about" optional>
          <TextArea
            id="prv-about"
            rows={3}
            value={about}
            onChange={(e) => setAbout(e.target.value)}
          />
        </Field>
      </Card>

      <Card className="space-y-3 p-6">
        <h2 className="text-title">Service types you offer</h2>
        <p className="text-body-sm text-muted">
          Coastline operators review each service type before your listings go live.
        </p>
        <div className="flex flex-wrap gap-2">
          {APPLY_TYPES.map((t) => {
            const active = serviceTypes.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => toggleType(t)}
                className={
                  active
                    ? 'rounded-full border border-primary bg-primary-soft px-3 py-1.5 text-label text-primary'
                    : 'rounded-full border border-line bg-surface-alt px-3 py-1.5 text-label text-muted hover:text-fg'
                }
              >
                {t}
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-3 p-6">
        <h2 className="text-title">Verification photo (private)</h2>
        <p className="text-body-sm text-muted">
          Optional trade licence or storefront photo (JPEG/PNG/WebP, max 8 MB). Stored privately and
          visible only to Coastline reviewers.
        </p>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-line bg-surface-alt px-4 py-2 text-label hover:border-primary">
          <Upload aria-hidden className="size-4" />
          <span>{uploading ? 'Uploading...' : 'Attach verification image'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={uploading}
            onChange={(e) => void uploadDocument(e.target.files?.[0] ?? null)}
          />
        </label>
        {docMediaIds.length > 0 ? (
          <p className="text-caption text-success">
            {docMediaIds.length} private document image(s) attached.
          </p>
        ) : null}
      </Card>

      {error ? <Notice tone="danger">{error}</Notice> : null}

      <Button type="submit" size="lg" block pending={submitting || nav.pending}>
        Submit provider application
      </Button>
    </form>
  );
}
