'use client';

import { useState } from 'react';
import { useNavigate, NavLink } from '@/components/ui/progress-line';
import { ArrowDown, ArrowUp, ChevronRight, Phone, Plus, Trash2 } from '@/components/ui/icons';
import type {
  AdminDestinationDetailDto,
  AdminDestinationDto,
  AdminEmergencyContactDto,
  AdminSpotDto,
  DestinationAccent,
  EmergencyContactKind,
  SpotKind,
} from '@coastline/api-contracts';
import { DESTINATION_ACCENTS, EMERGENCY_CONTACT_KINDS, SPOT_KINDS } from '@coastline/api-contracts';
import { ApiError, clientApi } from '@/lib/api';
import { SPOT_KIND_LABELS, spotHref } from '@/lib/places';
import { StatusBadge } from '@/components/ui/badge';
import { Button, buttonClass, IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Checkbox, Field, Input, Select, TextArea } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback-states';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { AerialImage } from '@/components/patterns/spot-hub-sections';

export function AdminDestinationsClient({
  initialDestinations,
}: {
  initialDestinations: AdminDestinationDto[];
}) {
  const nav = useNavigate();
  const toast = useToast();
  const [destinations, setDestinations] = useState(initialDestinations);
  const [open, setOpen] = useState(false);
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [tagline, setTagline] = useState('');
  const [accent, setAccent] = useState<DestinationAccent>('SEA');
  const [latitude, setLatitude] = useState('21.8167');
  const [longitude, setLongitude] = useState('90.1167');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createDestination() {
    if (!slug.trim() || !name.trim() || !tagline.trim()) {
      setError('Slug, name, and tagline are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await clientApi<AdminDestinationDto>('/admin/destinations', {
        method: 'POST',
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          name: name.trim(),
          nameBn: nameBn.trim() || null,
          tagline: tagline.trim(),
          accent,
          latitude: Number(latitude) || 21.8167,
          longitude: Number(longitude) || 90.1167,
          mapZoom: 11,
          isActive: true,
        }),
      });
      setDestinations((prev) => [...prev, created]);
      setOpen(false);
      setSlug('');
      setName('');
      setNameBn('');
      setTagline('');
      toast.push(`${created.name} created and published to Explore.`, 'success');
      nav.push(`/admin/destinations/${created.slug}`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not create destination.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Plus aria-hidden className="size-4" /> Add destination
        </Button>
      </div>

      <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {destinations.map((destination) => (
          <li key={destination.id} data-accent={destination.accent}>
            <NavLink href={`/admin/destinations/${destination.slug}`} className="block">
              <Card className="overflow-hidden hover:border-primary">
                <AerialImage
                  latitude={destination.latitude}
                  longitude={destination.longitude}
                  zoom={Math.max(destination.mapZoom - 1, 8)}
                  cols={3}
                  rows={2}
                  label={`Aerial view of ${destination.name}`}
                  className="aspect-[16/9] w-full"
                />
                <div className="flex items-center gap-3 border-t-4 border-accent p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-title-sm">{destination.name}</p>
                      <StatusBadge
                        tone={destination.isActive ? 'success' : 'neutral'}
                        label={destination.isActive ? 'Active' : 'Hidden'}
                      />
                    </div>
                    <p className="text-body-sm text-muted">
                      {destination.spotCount} spots · {destination.activeListingCount} listings ·{' '}
                      {destination.activeAlertCount} alerts
                    </p>
                  </div>
                  <ChevronRight aria-hidden className="size-5 text-muted" />
                </div>
              </Card>
            </NavLink>
          </li>
        ))}
      </ul>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Add destination"
        footer={
          <Button size="lg" block pending={saving || nav.pending} onClick={() => void createDestination()}>
            Create destination
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="URL slug" htmlFor="dst-slug" hint="lowercase-with-hyphens">
              <Input
                id="dst-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="kuakata"
              />
            </Field>
            <Field label="Accent" htmlFor="dst-accent">
              <Select
                id="dst-accent"
                value={accent}
                onChange={(e) => setAccent(e.target.value as DestinationAccent)}
              >
                {DESTINATION_ACCENTS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Name" htmlFor="dst-name">
            <Input
              id="dst-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Kuakata"
            />
          </Field>
          <Field label="Bangla name" htmlFor="dst-name-bn" optional>
            <Input
              id="dst-name-bn"
              lang="bn"
              value={nameBn}
              onChange={(e) => setNameBn(e.target.value)}
              placeholder="কুয়াকাটা"
            />
          </Field>
          <Field label="Tagline" htmlFor="dst-tagline">
            <Input
              id="dst-tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Sunrise and sunset over the Bay of Bengal"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Latitude" htmlFor="dst-lat">
              <Input id="dst-lat" value={latitude} onChange={(e) => setLatitude(e.target.value)} />
            </Field>
            <Field label="Longitude" htmlFor="dst-lng">
              <Input
                id="dst-lng"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
              />
            </Field>
          </div>
          {error ? <Notice tone="danger">{error}</Notice> : null}
        </div>
      </Sheet>
    </div>
  );
}

export function AdminDestinationDetailClient({
  initialDestination,
}: {
  initialDestination: AdminDestinationDetailDto;
}) {
  const nav = useNavigate();
  const toast = useToast();
  const [dest, setDest] = useState(initialDestination);

  // Destination edit state
  const [name, setName] = useState(dest.name);
  const [nameBn, setNameBn] = useState(dest.nameBn ?? '');
  const [tagline, setTagline] = useState(dest.tagline);
  const [accent, setAccent] = useState<DestinationAccent>(dest.accent);
  const [about, setAbout] = useState(dest.content.about ?? '');
  const [bestTime, setBestTime] = useState(dest.content.bestTime ?? '');
  const [gettingThere, setGettingThere] = useState(dest.content.gettingThere ?? '');
  const [isActive, setIsActive] = useState(dest.isActive);
  const [savingDest, setSavingDest] = useState(false);

  // New spot sheet
  const [spotOpen, setSpotOpen] = useState(false);
  const [spotSlug, setSpotSlug] = useState('');
  const [spotName, setSpotName] = useState('');
  const [spotNameBn, setSpotNameBn] = useState('');
  const [spotKind, setSpotKind] = useState<SpotKind>('BEACH');
  const [spotDesc, setSpotDesc] = useState('');
  const [spotLat, setSpotLat] = useState(String(dest.latitude));
  const [spotLng, setSpotLng] = useState(String(dest.longitude));
  const [savingSpot, setSavingSpot] = useState(false);

  // New emergency contact sheet
  const [contactOpen, setContactOpen] = useState(false);
  const [cLabel, setCLabel] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cKind, setCKind] = useState<EmergencyContactKind>('HOSPITAL');
  const [savingContact, setSavingContact] = useState(false);

  async function saveDestination(event: React.FormEvent) {
    event.preventDefault();
    setSavingDest(true);
    try {
      const updated = await clientApi<AdminDestinationDetailDto>(
        `/admin/destinations/${encodeURIComponent(dest.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            name: name.trim(),
            nameBn: nameBn.trim() || null,
            tagline: tagline.trim(),
            accent,
            isActive,
            content: {
              about: about.trim() || null,
              bestTime: bestTime.trim() || null,
              gettingThere: gettingThere.trim() || null,
            },
          }),
        },
      );
      setDest(updated);
      toast.push('Destination updated.', 'success');
      nav.refresh();
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not update destination.',
        'danger',
      );
    } finally {
      setSavingDest(false);
    }
  }

  async function addSpot() {
    if (!spotSlug.trim() || !spotName.trim()) return;
    setSavingSpot(true);
    try {
      const created = await clientApi<AdminSpotDto>(
        `/admin/destinations/${encodeURIComponent(dest.id)}/spots`,
        {
          method: 'POST',
          body: JSON.stringify({
            slug: spotSlug.trim().toLowerCase(),
            name: spotName.trim(),
            nameBn: spotNameBn.trim() || null,
            kind: spotKind,
            description: spotDesc.trim() || null,
            latitude: Number(spotLat) || dest.latitude,
            longitude: Number(spotLng) || dest.longitude,
          }),
        },
      );
      setDest((prev) => ({ ...prev, spots: [...prev.spots, created] }));
      setSpotOpen(false);
      setSpotSlug('');
      setSpotName('');
      setSpotNameBn('');
      setSpotDesc('');
      toast.push(`${created.name} added.`, 'success');
      nav.refresh();
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Could not add spot.', 'danger');
    } finally {
      setSavingSpot(false);
    }
  }

  async function toggleSpotActive(spot: AdminSpotDto) {
    try {
      const updated = await clientApi<AdminSpotDto>(`/admin/spots/${encodeURIComponent(spot.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !spot.isActive }),
      });
      setDest((prev) => ({
        ...prev,
        spots: prev.spots.map((s) => (s.id === spot.id ? updated : s)),
      }));
      toast.push(
        updated.isActive ? `${updated.name} visible.` : `${updated.name} hidden.`,
        'success',
      );
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Could not update spot.', 'danger');
    }
  }

  async function moveSpot(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= dest.spots.length) return;
    const next = [...dest.spots];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setDest((prev) => ({ ...prev, spots: next }));
    try {
      const reordered = await clientApi<AdminSpotDto[]>(
        `/admin/destinations/${encodeURIComponent(dest.id)}/spots/reorder`,
        {
          method: 'POST',
          body: JSON.stringify({ spotIds: next.map((s) => s.id) }),
        },
      );
      setDest((prev) => ({ ...prev, spots: reordered }));
      toast.push('Spot order saved.', 'success');
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Reorder failed.', 'danger');
    }
  }

  async function addContact() {
    if (!cLabel.trim() || !cPhone.trim()) return;
    setSavingContact(true);
    try {
      const created = await clientApi<AdminEmergencyContactDto>(
        `/admin/destinations/${encodeURIComponent(dest.id)}/emergency-contacts`,
        {
          method: 'POST',
          body: JSON.stringify({
            label: cLabel.trim(),
            phone: cPhone.trim(),
            kind: cKind,
          }),
        },
      );
      setDest((prev) => ({
        ...prev,
        emergencyContacts: [...prev.emergencyContacts, created],
      }));
      setContactOpen(false);
      setCLabel('');
      setCPhone('');
      toast.push('Help contact added.', 'success');
    } catch (caught) {
      toast.push(caught instanceof ApiError ? caught.message : 'Could not add contact.', 'danger');
    } finally {
      setSavingContact(false);
    }
  }

  async function removeContact(contactId: string) {
    try {
      await clientApi(`/admin/emergency-contacts/${encodeURIComponent(contactId)}`, {
        method: 'DELETE',
      });
      setDest((prev) => ({
        ...prev,
        emergencyContacts: prev.emergencyContacts.filter((c) => c.id !== contactId),
      }));
      toast.push('Contact removed.', 'success');
    } catch (caught) {
      toast.push(
        caught instanceof ApiError ? caught.message : 'Could not remove contact.',
        'danger',
      );
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,440px)_1fr]">
        <form onSubmit={saveDestination}>
          <Card className="space-y-4 p-5">
            <h2 className="text-title">Destination profile</h2>
            <Field label="Name" htmlFor="ed-dst-name">
              <Input id="ed-dst-name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Bangla name" htmlFor="ed-dst-bn" optional>
              <Input
                id="ed-dst-bn"
                lang="bn"
                value={nameBn}
                onChange={(e) => setNameBn(e.target.value)}
              />
            </Field>
            <Field label="Tagline" htmlFor="ed-dst-tag">
              <Input id="ed-dst-tag" value={tagline} onChange={(e) => setTagline(e.target.value)} />
            </Field>
            <Field label="Theme accent" htmlFor="ed-dst-accent">
              <Select
                id="ed-dst-accent"
                value={accent}
                onChange={(e) => setAccent(e.target.value as DestinationAccent)}
              >
                {DESTINATION_ACCENTS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="About" htmlFor="ed-dst-about" optional>
              <TextArea
                id="ed-dst-about"
                rows={3}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
              />
            </Field>
            <Field label="Best time to visit" htmlFor="ed-dst-time" optional>
              <Input
                id="ed-dst-time"
                value={bestTime}
                onChange={(e) => setBestTime(e.target.value)}
              />
            </Field>
            <Field label="Getting there" htmlFor="ed-dst-get" optional>
              <Input
                id="ed-dst-get"
                value={gettingThere}
                onChange={(e) => setGettingThere(e.target.value)}
              />
            </Field>
            <Checkbox
              label="Visible to visitors"
              description="Hidden destinations disappear from Explore while keeping existing guest trips intact."
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <Button type="submit" block pending={savingDest || nav.pending}>
              Save destination
            </Button>
          </Card>
        </form>

        <div className="space-y-8">
          <section aria-labelledby="spots-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 id="spots-heading" className="text-title">
                Spots ({dest.spots.length})
              </h2>
              <Button size="sm" onClick={() => setSpotOpen(true)}>
                <Plus aria-hidden className="size-4" /> Add spot
              </Button>
            </div>
            <ul className="space-y-2">
              {dest.spots.map((spot, idx) => (
                <li key={spot.id}>
                  <Card className="flex flex-wrap items-center gap-3 p-4">
                    <div className="flex flex-col gap-1">
                      <IconButton
                        label={`Move ${spot.name} up`}
                        disabled={idx === 0}
                        onClick={() => void moveSpot(idx, -1)}
                      >
                        <ArrowUp aria-hidden className="size-4" />
                      </IconButton>
                      <IconButton
                        label={`Move ${spot.name} down`}
                        disabled={idx === dest.spots.length - 1}
                        onClick={() => void moveSpot(idx, 1)}
                      >
                        <ArrowDown aria-hidden className="size-4" />
                      </IconButton>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-title-sm">{spot.name}</span>
                        <StatusBadge
                          tone={spot.isActive ? 'success' : 'neutral'}
                          label={spot.isActive ? 'Visible' : 'Hidden'}
                        />
                        <span className="text-caption text-muted">
                          {SPOT_KIND_LABELS[spot.kind]} · {spot.listingCount} listings
                        </span>
                      </div>
                      <p className="tabular text-caption text-muted">
                        /{spot.slug} · {spot.latitude.toFixed(4)}, {spot.longitude.toFixed(4)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void toggleSpotActive(spot)}
                      >
                        {spot.isActive ? 'Hide' : 'Show'}
                      </Button>
                      <NavLink pendingStyle="button"
                        href={spotHref(dest.slug, spot.slug)}
                        target="_blank"
                        className={buttonClass('text', 'sm')}
                      >
                        Preview
                      </NavLink>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="contacts-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 id="contacts-heading" className="text-title">
                Public help contacts
              </h2>
              <Button size="sm" variant="secondary" onClick={() => setContactOpen(true)}>
                <Plus aria-hidden className="size-4" /> Add number
              </Button>
            </div>
            <Card as="div" className="divide-y divide-line">
              {dest.emergencyContacts.length === 0 ? (
                <p className="p-4 text-body-sm text-muted">No public help numbers entered yet.</p>
              ) : (
                dest.emergencyContacts.map((contact) => (
                  <div key={contact.id} className="flex items-center gap-3 p-4">
                    <Phone aria-hidden className="size-5 text-muted" />
                    <div className="min-w-0 flex-1">
                      <p className="text-label">
                        {contact.phone}{' '}
                        <span className="text-caption font-normal text-muted">
                          · {contact.kind}
                        </span>
                      </p>
                      <p className="text-body-sm text-muted">{contact.label}</p>
                    </div>
                    <IconButton
                      label={`Delete ${contact.label}`}
                      onClick={() => void removeContact(contact.id)}
                    >
                      <Trash2 aria-hidden className="size-4 text-danger" />
                    </IconButton>
                  </div>
                ))
              )}
            </Card>
          </section>
        </div>
      </div>

      <Sheet
        open={spotOpen}
        onClose={() => setSpotOpen(false)}
        title={`Add spot to ${dest.name}`}
        footer={
          <Button size="lg" block pending={savingSpot || nav.pending} onClick={() => void addSpot()}>
            Create spot
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Slug" htmlFor="sp-slug">
              <Input
                id="sp-slug"
                value={spotSlug}
                onChange={(e) => setSpotSlug(e.target.value)}
                placeholder="patuartek"
              />
            </Field>
            <Field label="Kind" htmlFor="sp-kind">
              <Select
                id="sp-kind"
                value={spotKind}
                onChange={(e) => setSpotKind(e.target.value as SpotKind)}
              >
                {SPOT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {SPOT_KIND_LABELS[k]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Spot name" htmlFor="sp-name">
            <Input id="sp-name" value={spotName} onChange={(e) => setSpotName(e.target.value)} />
          </Field>
          <Field label="Bangla name" htmlFor="sp-bn" optional>
            <Input
              id="sp-bn"
              lang="bn"
              value={spotNameBn}
              onChange={(e) => setSpotNameBn(e.target.value)}
            />
          </Field>
          <Field label="Description" htmlFor="sp-desc" optional>
            <TextArea
              id="sp-desc"
              rows={3}
              value={spotDesc}
              onChange={(e) => setSpotDesc(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Latitude" htmlFor="sp-lat">
              <Input id="sp-lat" value={spotLat} onChange={(e) => setSpotLat(e.target.value)} />
            </Field>
            <Field label="Longitude" htmlFor="sp-lng">
              <Input id="sp-lng" value={spotLng} onChange={(e) => setSpotLng(e.target.value)} />
            </Field>
          </div>
        </div>
      </Sheet>

      <Sheet
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        title="Add public emergency contact"
        footer={
          <Button size="lg" block pending={savingContact || nav.pending} onClick={() => void addContact()}>
            Save number
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label="Label" htmlFor="ec-label">
            <Input
              id="ec-label"
              value={cLabel}
              onChange={(e) => setCLabel(e.target.value)}
              placeholder="e.g. Cox's Bazar Sadar Hospital"
            />
          </Field>
          <Field label="Phone number" htmlFor="ec-phone">
            <Input
              id="ec-phone"
              value={cPhone}
              onChange={(e) => setCPhone(e.target.value)}
              placeholder="999 or +880 ..."
            />
          </Field>
          <Field label="Category" htmlFor="ec-kind">
            <Select
              id="ec-kind"
              value={cKind}
              onChange={(e) => setCKind(e.target.value as EmergencyContactKind)}
            >
              {EMERGENCY_CONTACT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Sheet>
    </div>
  );
}
