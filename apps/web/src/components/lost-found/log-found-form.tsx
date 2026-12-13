'use client';

import { useId, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import {
  LOST_FOUND_LIMITS,
  type LogFoundItemRequest,
  type LostFoundCategory,
  type LostFoundQuestionInput,
} from '@coastline/api-contracts';
import { Button } from '@/components/ui/button';
import { Field, Input, TextArea } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';
import { errorMessage, lostFoundApi } from '@/lib/lost-found';
import type { PlaceOption } from '@/lib/lost-found-server';
import {
  CategoryField,
  PhotoPicker,
  PlaceFields,
  QuestionsEditor,
  WindowFields,
  defaultWindow,
  emptyQuestions,
  windowToIso,
} from './form-parts';

/** Desk staff or a provider member logs an item found at their spot or business. */
export function LogFoundForm({
  places,
  mode,
}: {
  places: PlaceOption[];
  mode: 'desk' | 'provider';
}) {
  const id = useId();
  const nav = useNavigate();
  const toast = useToast();
  const [destination, setDestination] = useState(places[0]?.slug ?? '');
  const [spot, setSpot] = useState('');
  const [category, setCategory] = useState<LostFoundCategory>('PHONE');
  const [title, setTitle] = useState('');
  const [publicDescription, setPublicDescription] = useState('');
  const [privateDetails, setPrivateDetails] = useState('');
  const [storageLocation, setStorageLocation] = useState('');
  const [when, setWhen] = useState(defaultWindow);
  const [questions, setQuestions] = useState<LostFoundQuestionInput[]>(emptyQuestions);
  const [photos, setPhotos] = useState<Array<{ id: string; name: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const input: LogFoundItemRequest = {
      destination,
      spot: spot || undefined,
      category,
      title: title.trim(),
      publicDescription: publicDescription.trim(),
      privateDetails: privateDetails.trim() || undefined,
      storageLocation: storageLocation.trim(),
      ...windowToIso(when),
      questions,
      mediaIds: photos.map((photo) => photo.id),
    };
    try {
      if (mode === 'desk') {
        const item = await lostFoundApi.logAtDesk(input);
        toast.push(`Logged ${item.ref}.`, 'success');
        nav.push(`/desk/lost-found/${item.ref}`);
      } else {
        const row = await lostFoundApi.logAtProvider(input);
        toast.push(`Logged ${row.ref}. The Coastline desk can see it.`, 'success');
        setTitle('');
        setPublicDescription('');
        setPrivateDetails('');
        setQuestions(emptyQuestions());
        setPhotos([]);
        setBusy(false);
      }
      nav.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <PlaceFields
        places={places}
        destination={destination}
        spot={spot}
        onDestination={setDestination}
        onSpot={setSpot}
      />
      <CategoryField value={category} onChange={setCategory} />
      <WindowFields label="When was it found?" value={when} onChange={setWhen} />
      <Field label="Short title" htmlFor={`${id}-title`} hint="General, e.g. “Black phone”">
        <Input
          id={`${id}-title`}
          required
          minLength={3}
          maxLength={LOST_FOUND_LIMITS.titleMax}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field>
      <Field
        label="Public description"
        htmlFor={`${id}-public`}
        hint="Shown on the public board. Leave out anything only the owner would know."
      >
        <TextArea
          id={`${id}-public`}
          required
          minLength={3}
          maxLength={LOST_FOUND_LIMITS.publicDescriptionMax}
          value={publicDescription}
          onChange={(event) => setPublicDescription(event.target.value)}
        />
      </Field>
      <Field
        label="Private details"
        htmlFor={`${id}-private`}
        optional
        hint="Desk staff and admin only."
      >
        <TextArea
          id={`${id}-private`}
          maxLength={LOST_FOUND_LIMITS.privateDetailsMax}
          value={privateDetails}
          onChange={(event) => setPrivateDetails(event.target.value)}
        />
      </Field>
      <Field
        label="Where is it stored?"
        htmlFor={`${id}-storage`}
        hint="Private. For example: Locker 3"
      >
        <Input
          id={`${id}-storage`}
          required
          minLength={2}
          maxLength={LOST_FOUND_LIMITS.storageLocationMax}
          value={storageLocation}
          onChange={(event) => setStorageLocation(event.target.value)}
        />
      </Field>
      <QuestionsEditor value={questions} onChange={setQuestions} />
      <PhotoPicker value={photos} onChange={setPhotos} />
      {error ? (
        <Notice tone="danger" title="Could not log the item">
          {error}
        </Notice>
      ) : null}
      <Button type="submit" pending={busy || nav.pending}>
        Log found item
      </Button>
    </form>
  );
}
