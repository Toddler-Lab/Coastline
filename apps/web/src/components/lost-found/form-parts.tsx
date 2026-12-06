'use client';

import { useId, useState } from 'react';
import {
  LOST_FOUND_CATEGORIES,
  LOST_FOUND_LIMITS,
  type LostFoundCategory,
  type LostFoundQuestionInput,
} from '@coastline/api-contracts';
import type { MediaDto } from '@coastline/api-contracts';
import { ImagePlus, Lock, Plus, Trash2 } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { dhakaDateKey, localizeDigits } from '@/lib/format';
import { categoryLabel, errorMessage, uploadLostFoundPhoto } from '@/lib/lost-found';
import { useLanguage } from '@/components/patterns/language';
import type { PlaceOption } from '@/lib/lost-found-server';

export function PlaceFields({
  places,
  destination,
  spot,
  onDestination,
  onSpot,
}: {
  places: PlaceOption[];
  destination: string;
  spot: string;
  onDestination: (slug: string) => void;
  onSpot: (slug: string) => void;
}) {
  const id = useId();
  const spots = places.find((place) => place.slug === destination)?.spots ?? [];
  const { t } = useLanguage();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={t('Destination', 'গন্তব্য')} htmlFor={`${id}-dest`}>
        <Select
          id={`${id}-dest`}
          value={destination}
          required
          onChange={(event) => {
            onDestination(event.target.value);
            onSpot('');
          }}
        >
          {places.map((place) => (
            <option key={place.slug} value={place.slug}>
              {place.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('Spot', 'স্পট')} htmlFor={`${id}-spot`} optional>
        <Select id={`${id}-spot`} value={spot} onChange={(event) => onSpot(event.target.value)}>
          <option value="">{t('Not sure', 'নিশ্চিত নই')}</option>
          {spots.map((option) => (
            <option key={option.slug} value={option.slug}>
              {option.name}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}

export function CategoryField({
  value,
  onChange,
}: {
  value: LostFoundCategory;
  onChange: (value: LostFoundCategory) => void;
}) {
  const id = useId();
  const { lang, t } = useLanguage();
  return (
    <Field label={t('What is it?', 'জিনিসটি কী?')} htmlFor={id}>
      <Select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as LostFoundCategory)}
      >
        {LOST_FOUND_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {categoryLabel(category, lang)}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export interface WindowValue {
  date: string;
  from: string;
  to: string;
}

export function defaultWindow(): WindowValue {
  const now = new Date(Date.now() + 6 * 3_600_000);
  const hour = now.getUTCHours();
  const pad = (value: number) => String(value).padStart(2, '0');
  return {
    date: dhakaDateKey(),
    from: `${pad(Math.max(0, hour - 2))}:00`,
    to: `${pad(hour)}:${pad(now.getUTCMinutes())}`,
  };
}

/** The window as ISO instants; Asia/Dhaka wall time in, UTC out. */
export function windowToIso(value: WindowValue): { occurredFrom: string; occurredTo: string } {
  const at = (time: string) => new Date(`${value.date}T${time}:00+06:00`).toISOString();
  return { occurredFrom: at(value.from), occurredTo: at(value.to) };
}

export function WindowFields({
  label,
  value,
  onChange,
}: {
  label: string;
  value: WindowValue;
  onChange: (value: WindowValue) => void;
}) {
  const id = useId();
  const { t } = useLanguage();
  return (
    <fieldset className="space-y-2">
      <legend className="text-label">{label}</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('Date', 'তারিখ')} htmlFor={`${id}-date`}>
          <Input
            id={`${id}-date`}
            type="date"
            required
            max={dhakaDateKey()}
            value={value.date}
            onChange={(event) => onChange({ ...value, date: event.target.value })}
          />
        </Field>
        <Field label={t('From', 'থেকে')} htmlFor={`${id}-from`}>
          <Input
            id={`${id}-from`}
            type="time"
            required
            value={value.from}
            onChange={(event) => onChange({ ...value, from: event.target.value })}
          />
        </Field>
        <Field label={t('To', 'পর্যন্ত')} htmlFor={`${id}-to`}>
          <Input
            id={`${id}-to`}
            type="time"
            required
            value={value.to}
            onChange={(event) => onChange({ ...value, to: event.target.value })}
          />
        </Field>
      </div>
      <p className="text-caption text-muted">
        {t('Bangladesh time. A rough window is fine.', 'বাংলাদেশ সময়। আনুমানিক সময় দিলেই চলবে।')}
      </p>
    </fieldset>
  );
}

export function emptyQuestions(
  count: number = LOST_FOUND_LIMITS.minQuestions,
): LostFoundQuestionInput[] {
  return Array.from({ length: count }, () => ({ question: '', answer: '' }));
}

/**
 * Two or three questions only the owner can answer. Answers are hashed by the
 * API and never shown again, so the form says so.
 */
export function QuestionsEditor({
  value,
  onChange,
}: {
  value: LostFoundQuestionInput[];
  onChange: (value: LostFoundQuestionInput[]) => void;
}) {
  const id = useId();
  const { lang, t } = useLanguage();
  const update = (index: number, patch: Partial<LostFoundQuestionInput>) =>
    onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  return (
    <fieldset className="space-y-3">
      <legend className="text-label">{t('Verification questions', 'যাচাইয়ের প্রশ্ন')}</legend>
      <p className="text-body-sm text-muted">
        {t(
          'Ask about details that are not in the public description, like a wallpaper, a sticker or what is inside. Two correct answers are needed to claim. Answers are stored scrambled and never shown again.',
          'এমন তথ্য জিজ্ঞেস করুন যা প্রকাশ্য বিবরণে নেই, যেমন ওয়ালপেপার, স্টিকার বা ভেতরে কী আছে। দাবি করতে দুটি সঠিক উত্তর লাগবে। উত্তরগুলো সাংকেতিকভাবে সংরক্ষিত হয় এবং আর কখনো দেখানো হয় না।',
        )}
      </p>
      {value.map((row, index) => (
        <div
          key={index}
          className="grid gap-2 rounded-md border border-line p-3 sm:grid-cols-[1fr_12rem_auto]"
        >
          <Field
            label={t(`Question ${index + 1}`, `প্রশ্ন ${localizeDigits(index + 1, lang)}`)}
            htmlFor={`${id}-q${index}`}
          >
            <Input
              id={`${id}-q${index}`}
              required
              maxLength={LOST_FOUND_LIMITS.questionMax}
              placeholder={t('What colour is the case?', 'কভারের রং কী?')}
              value={row.question}
              onChange={(event) => update(index, { question: event.target.value })}
            />
          </Field>
          <Field label={t('Answer', 'উত্তর')} htmlFor={`${id}-a${index}`}>
            <Input
              id={`${id}-a${index}`}
              required
              autoComplete="off"
              maxLength={LOST_FOUND_LIMITS.answerMax}
              value={row.answer}
              onChange={(event) => update(index, { answer: event.target.value })}
            />
          </Field>
          {value.length > LOST_FOUND_LIMITS.minQuestions ? (
            <Button
              variant="ghost"
              size="sm"
              className="self-end"
              aria-label={t(
                `Remove question ${index + 1}`,
                `প্রশ্ন ${localizeDigits(index + 1, lang)} সরান`,
              )}
              onClick={() => onChange(value.filter((_, i) => i !== index))}
            >
              <Trash2 aria-hidden className="size-5" />
            </Button>
          ) : null}
        </div>
      ))}
      {value.length < LOST_FOUND_LIMITS.maxQuestions ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onChange([...value, { question: '', answer: '' }])}
        >
          <Plus aria-hidden className="size-5" />
          {t('Add a question', 'প্রশ্ন যোগ করুন')}
        </Button>
      ) : null}
    </fieldset>
  );
}

/**
 * Private photos, visible to desk staff and admin only. Uploads LOST_FOUND
 * media by default; complaints pass their own uploader and limit.
 */
export function PhotoPicker({
  value,
  onChange,
  upload = uploadLostFoundPhoto,
  max = LOST_FOUND_LIMITS.maxPhotos,
  hint,
}: {
  value: Array<{ id: string; name: string }>;
  onChange: (value: Array<{ id: string; name: string }>) => void;
  upload?: (file: File) => Promise<MediaDto>;
  max?: number;
  hint?: string;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { lang, t } = useLanguage();

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setBusy(true);
    try {
      const room = max - value.length;
      const picked = [...files].slice(0, room);
      const uploaded = [];
      for (const file of picked) {
        const media = await upload(file);
        uploaded.push({ id: media.id, name: file.name });
      }
      onChange([...value, ...uploaded]);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Field
      label={t('Photos', 'ছবি')}
      htmlFor={id}
      optional
      error={error}
      hint={
        hint ??
        t(
          `Up to ${max} images. Private: only desk staff see them.`,
          `সর্বোচ্চ ${localizeDigits(max, lang)}টি ছবি। গোপন: শুধু ডেস্কের কর্মীরা দেখেন।`,
        )
      }
    >
      <div className="space-y-2">
        {value.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {value.map((photo) => (
              <li
                key={photo.id}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-alt pl-3 pr-1 text-body-sm"
              >
                <Lock aria-hidden className="size-4 text-muted" />
                <span className="max-w-40 truncate">{photo.name}</span>
                <button
                  type="button"
                  aria-label={t(`Remove ${photo.name}`, `${photo.name} সরান`)}
                  className="grid size-7 place-items-center rounded-full hover:bg-surface"
                  onClick={() => onChange(value.filter((row) => row.id !== photo.id))}
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {value.length < max ? (
          <label
            htmlFor={id}
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-sm border border-dashed border-line px-3 text-label hover:bg-surface-alt"
          >
            <ImagePlus aria-hidden className="size-5 text-primary" />
            {busy ? t('Uploading…', 'আপলোড হচ্ছে…') : t('Add photos', 'ছবি যোগ করুন')}
            <input
              id={id}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              disabled={busy}
              onChange={(event) => {
                void onFiles(event.target.files);
                event.target.value = '';
              }}
            />
          </label>
        ) : null}
      </div>
    </Field>
  );
}
