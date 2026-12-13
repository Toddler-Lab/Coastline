'use client';

import { useId, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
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
import { useLanguage } from '@/components/patterns/language';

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
  const nav = useNavigate();
  const toast = useToast();
  const { t } = useLanguage();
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
      toast.push(
        t(
          `Reported. Your reference is ${item.ref}.`,
          `রিপোর্ট হয়েছে। আপনার রেফারেন্স ${item.ref}।`,
        ),
        'success',
      );
      nav.push(`/help/lost-found/${item.ref}`);
      nav.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <ChoiceGroup
        name={`${id}-kind`}
        legend={t('What happened?', 'কী হয়েছে?')}
        value={kind}
        onChange={(value) => setKind(value)}
        options={[
          { value: 'LOST', label: t('I lost something', 'আমি কিছু হারিয়েছি') },
          { value: 'FOUND', label: t('I found something', 'আমি কিছু পেয়েছি') },
        ]}
      />

      {kind === 'FOUND' ? (
        <Notice tone="info" title={t('Hand it to the desk', 'ডেস্কে জমা দিন')}>
          {t(
            `After you report it, take the item to the Coastline desk in ${destinationName || 'the destination'}. It is listed for owners to claim once the desk receives it.`,
            `রিপোর্টের পর জিনিসটি ${destinationName || 'গন্তব্যের'} কোস্টলাইন ডেস্কে নিয়ে যান। ডেস্ক গ্রহণ করলে মালিকের দাবির জন্য এটি তালিকায় আসবে।`,
          )}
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
        label={
          kind === 'LOST'
            ? t('When did you lose it?', 'কখন হারিয়েছেন?')
            : t('When did you find it?', 'কখন পেয়েছেন?')
        }
        value={when}
        onChange={setWhen}
      />

      <Field
        label={t('Short title', 'সংক্ষিপ্ত শিরোনাম')}
        htmlFor={`${id}-title`}
        hint={t('For example: Black Samsung phone', 'যেমন: কালো স্যামসাং ফোন')}
      >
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
        label={t('Public description', 'সবার জন্য বিবরণ')}
        htmlFor={`${id}-public`}
        hint={t(
          'Shown to everyone. Keep distinguishing details for the private box below.',
          'সবাই দেখতে পাবে। শনাক্তকারী তথ্য নিচের গোপন ঘরে লিখুন।',
        )}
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
        label={t('Private details', 'গোপন তথ্য')}
        htmlFor={`${id}-private`}
        optional
        hint={t(
          'Only desk staff read this: marks, contents, serial numbers.',
          'শুধু ডেস্কের কর্মীরা পড়েন: চিহ্ন, ভেতরের জিনিস, সিরিয়াল নম্বর।',
        )}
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
        label={t('Phone number', 'ফোন নম্বর')}
        htmlFor={`${id}-phone`}
        optional
        hint={t(
          'So the desk can reach you. Never shown publicly.',
          'যাতে ডেস্ক আপনার সঙ্গে যোগাযোগ করতে পারে। কখনো প্রকাশ্যে দেখানো হয় না।',
        )}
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
            label={t('Add verification questions now', 'এখনই যাচাইয়ের প্রশ্ন যোগ করুন')}
            description={t(
              'Optional. The desk adds them when you hand the item in.',
              'ঐচ্ছিক। জিনিস জমা দিলে ডেস্ক এগুলো যোগ করবে।',
            )}
            checked={withQuestions}
            onChange={(event) => setWithQuestions(event.target.checked)}
          />
          {withQuestions ? <QuestionsEditor value={questions} onChange={setQuestions} /> : null}
        </div>
      ) : null}

      <p className="flex items-start gap-2 text-body-sm text-muted">
        <Lock aria-hidden className="mt-0.5 size-4 flex-none" />
        {t(
          'Coastline is an independent platform. Desk staff check photo ID in person before handing anything over. This is not a police report.',
          'কোস্টলাইন একটি স্বাধীন প্ল্যাটফর্ম। কিছু হস্তান্তরের আগে ডেস্কের কর্মীরা সরাসরি ছবিযুক্ত পরিচয়পত্র দেখেন। এটি পুলিশ রিপোর্ট নয়।',
        )}
      </p>

      {error ? (
        <Notice tone="danger" title={t('Could not send the report', 'রিপোর্ট পাঠানো যায়নি')}>
          {error}
        </Notice>
      ) : null}

      <Button type="submit" size="lg" block pending={busy || nav.pending}>
        {kind === 'LOST'
          ? t('Report lost item', 'হারানো জিনিসের রিপোর্ট করুন')
          : t('Report found item', 'পাওয়া জিনিসের রিপোর্ট করুন')}
      </Button>
    </form>
  );
}
