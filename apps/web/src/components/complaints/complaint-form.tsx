'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  COMPLAINT_BOOKING_REF_PATTERN,
  COMPLAINT_CATEGORIES,
  COMPLAINT_LIMITS,
  type ComplaintCategory,
} from '@coastline/api-contracts';
import { Lock } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { ChoiceGroup } from '@/components/ui/display';
import { Field, Input, TextArea } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';
import { PhotoPicker, PlaceFields } from '@/components/lost-found/form-parts';
import { COMPLAINT_CATEGORY_LABEL, complaintsApi, uploadComplaintPhoto } from '@/lib/complaints';
import { errorMessage } from '@/lib/lost-found';
import type { PlaceOption } from '@/lib/lost-found-server';

/** `/help/complaints/new`: report a problem to the Coastline desk of a destination. */
export function ComplaintForm({
  places,
  initialDestination,
  initialBookingRef,
}: {
  places: PlaceOption[];
  initialDestination: string;
  initialBookingRef?: string;
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [destination, setDestination] = useState(initialDestination);
  const [spot, setSpot] = useState('');
  const [category, setCategory] = useState<ComplaintCategory | null>(null);
  const [description, setDescription] = useState('');
  const [bookingRef, setBookingRef] = useState(initialBookingRef ?? '');
  const [photos, setPhotos] = useState<Array<{ id: string; name: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!category) {
      setError('Choose what the problem is about.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const complaint = await complaintsApi.create({
        destination,
        spot: spot || undefined,
        category,
        description: description.trim(),
        bookingRef: bookingRef.trim() || undefined,
        mediaIds: photos.map((photo) => photo.id),
      });
      toast.push(`Complaint sent. Your reference is ${complaint.ref}.`, 'success');
      router.push(`/help/complaints/${complaint.ref}`);
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <ChoiceGroup
        name={`${id}-category`}
        legend="What is the problem about?"
        value={category}
        onChange={(value) => setCategory(value)}
        options={COMPLAINT_CATEGORIES.map((value) => ({
          value,
          label: COMPLAINT_CATEGORY_LABEL[value],
        }))}
      />

      <PlaceFields
        places={places}
        destination={destination}
        spot={spot}
        onDestination={setDestination}
        onSpot={setSpot}
      />

      <Field
        label="What happened?"
        htmlFor={`${id}-description`}
        hint="Say when and where, who was involved and what you would like done."
      >
        <TextArea
          id={`${id}-description`}
          required
          rows={6}
          minLength={COMPLAINT_LIMITS.descriptionMin}
          maxLength={COMPLAINT_LIMITS.descriptionMax}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>

      <Field
        label="Booking reference"
        htmlFor={`${id}-booking`}
        optional
        hint="Link one of your bookings, for example a sunbed or table, so the desk can look it up."
      >
        <Input
          id={`${id}-booking`}
          className="font-mono uppercase"
          autoCapitalize="characters"
          pattern={COMPLAINT_BOOKING_REF_PATTERN.source}
          value={bookingRef}
          onChange={(event) => setBookingRef(event.target.value)}
        />
      </Field>

      <PhotoPicker
        value={photos}
        onChange={setPhotos}
        upload={uploadComplaintPhoto}
        max={COMPLAINT_LIMITS.maxPhotos}
        hint={`Up to ${COMPLAINT_LIMITS.maxPhotos} images. Private: only you, the desk and Coastline operations see them.`}
      />

      <p className="flex items-start gap-2 text-body-sm text-muted">
        <Lock aria-hidden className="mt-0.5 size-4 flex-none" />
        Coastline is an independent platform. The desk follows up with the provider; this is not a
        police report or an official complaint to a regulator.
      </p>

      {error ? (
        <Notice tone="danger" title="Could not send the complaint">
          {error}
        </Notice>
      ) : null}

      <Button type="submit" size="lg" block loading={busy}>
        Send complaint
      </Button>
    </form>
  );
}
