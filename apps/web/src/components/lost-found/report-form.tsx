'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LOST_FOUND_LIMITS,
  type LostFoundCategory,
  type LostFoundKind,
  type LostFoundQuestionInput,
} from '@coastline/api-contracts';
import { Lock } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { ChoiceGroup } from '@/components/ui/display';
import { Checkbox, Field, Input, TextArea } from '@/components/ui/field';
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

/** `/help/lost-found/report`: a lost report, or a found item to hand to the desk. */
export function ReportForm({
  places,
  initialKind,
  initialDestination,
}: {
  places: PlaceOption[];
  initialKind: LostFoundKind;
  initialDestination: string;
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [kind, setKind] = useState<LostFoundKind>(initialKind);
  const [destination, setDestination] = useState(initialDestination);
  const [spot, setSpot] = useState('');
  const [category, setCategory] = useState<LostFoundCategory>('PHONE');
  const [title, setTitle] = useState('');
  const [publicDescription, setPublicDescription] = useState('');
  const [privateDetails, setPrivateDetails] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [when, setWhen] = useState(defaultWindow);
  const [photos, setPhotos] = useState<Array<{ id: string; name: string }>>([]);
  const [withQuestions, setWithQuestions] = useState(false);
  const [questions, setQuestions] = useState<LostFoundQuestionInput[]>(emptyQuestions);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const destinationName = places.find((place) => place.slug === destination)?.name ?? '';

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const item = await lostFoundApi.report({
        kind,
        destination,
        spot: spot || undefined,
        category,
        title: title.trim(),
        publicDescription: publicDescription.trim(),
        privateDetails: privateDetails.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        ...windowToIso(when),
        mediaIds: photos.map((photo) => photo.id),
        questions: kind === 'FOUND' && withQuestions ? questions : undefined,
      });
      toast.push(`Reported. Your reference is ${item.ref}.`, 'success');
      router.push(`/help/lost-found/${item.ref}`);
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <ChoiceGroup
        name={`${id}-kind`}
        legend="What happened?"
        value={kind}
        onChange={(value) => setKind(value)}
        options={[
          { value: 'LOST', label: 'I lost something' },
          { value: 'FOUND', label: 'I found something' },
        ]}
      />

      {kind === 'FOUND' ? (
        <Notice tone="info" title="Hand it to the desk">
          After you report it, take the item to the Coastline desk in{' '}
          {destinationName || 'the destination'}. It is listed for owners to claim once the desk
          receives it.
        </Notice>
      ) : null}

      <PlaceFields
        places={places}
        destination={destination}
        spot={spot}
        onDestination={setDestination}
        onSpot={setSpot}
      />
      <CategoryField value={category} onChange={setCategory} />
      <WindowFields
        label={kind === 'LOST' ? 'When did you lose it?' : 'When did you find it?'}
        value={when}
        onChange={setWhen}
      />

      <Field label="Short title" htmlFor={`${id}-title`} hint="For example: Black Samsung phone">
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
        hint="Shown to everyone. Keep distinguishing details for the private box below."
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
        hint="Only desk staff read this: marks, contents, serial numbers."
      >
        <TextArea
          id={`${id}-private`}
          maxLength={LOST_FOUND_LIMITS.privateDetailsMax}
          value={privateDetails}
          onChange={(event) => setPrivateDetails(event.target.value)}
        />
      </Field>
      <PhotoPicker value={photos} onChange={setPhotos} />
      <Field
        label="Phone number"
        htmlFor={`${id}-phone`}
        optional
        hint="So the desk can reach you. Never shown publicly."
      >
        <Input
          id={`${id}-phone`}
          type="tel"
          inputMode="tel"
          pattern="[+0-9][0-9 ()\-]{5,19}"
          value={contactPhone}
          onChange={(event) => setContactPhone(event.target.value)}
        />
      </Field>

      {kind === 'FOUND' ? (
        <div className="space-y-3">
          <Checkbox
            label="Add verification questions now"
            description="Optional. The desk adds them when you hand the item in."
            checked={withQuestions}
            onChange={(event) => setWithQuestions(event.target.checked)}
          />
          {withQuestions ? <QuestionsEditor value={questions} onChange={setQuestions} /> : null}
        </div>
      ) : null}

      <p className="flex items-start gap-2 text-body-sm text-muted">
        <Lock aria-hidden className="mt-0.5 size-4 flex-none" />
        Coastline is an independent platform. Desk staff check photo ID in person before handing
        anything over. This is not a police report.
      </p>

      {error ? (
        <Notice tone="danger" title="Could not send the report">
          {error}
        </Notice>
      ) : null}

      <Button type="submit" size="lg" block loading={busy}>
        {kind === 'LOST' ? 'Report lost item' : 'Report found item'}
      </Button>
    </form>
  );
}
