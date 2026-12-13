'use client';

import { useId, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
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
import { complaintCategoryLabel, complaintsApi, uploadComplaintPhoto } from '@/lib/complaints';
import { localizeDigits } from '@/lib/format';
import { useLanguage } from '@/components/patterns/language';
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
  const nav = useNavigate();
  const toast = useToast();
  const { lang, t } = useLanguage();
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
      setError(t('Choose what the problem is about.', 'সমস্যাটি কী নিয়ে তা বেছে নিন।'));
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
      toast.push(
        t(
          `Complaint sent. Your reference is ${complaint.ref}.`,
          `অভিযোগ পাঠানো হয়েছে। আপনার রেফারেন্স ${complaint.ref}।`,
        ),
        'success',
      );
      nav.push(`/help/complaints/${complaint.ref}`);
      nav.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <ChoiceGroup
        name={`${id}-category`}
        legend={t('What is the problem about?', 'সমস্যাটি কী নিয়ে?')}
        value={category}
        onChange={(value) => setCategory(value)}
        options={COMPLAINT_CATEGORIES.map((value) => ({
          value,
          label: complaintCategoryLabel(value, lang),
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
        label={t('What happened?', 'কী হয়েছে?')}
        htmlFor={`${id}-description`}
        hint={t(
          'Say when and where, who was involved and what you would like done.',
          'কখন ও কোথায়, কারা জড়িত এবং আপনি কী সমাধান চান তা লিখুন।',
        )}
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
        label={t('Booking reference', 'বুকিং রেফারেন্স')}
        htmlFor={`${id}-booking`}
        optional
        hint={t(
          'Link one of your bookings, for example a sunbed or table, so the desk can look it up.',
          'আপনার কোনো বুকিং (যেমন সানবেড বা টেবিল) যুক্ত করুন, যাতে ডেস্ক খুঁজে দেখতে পারে।',
        )}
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
        hint={t(
          `Up to ${COMPLAINT_LIMITS.maxPhotos} images. Private: only you, the desk and Coastline operations see them.`,
          `সর্বোচ্চ ${localizeDigits(COMPLAINT_LIMITS.maxPhotos, lang)}টি ছবি। গোপন: শুধু আপনি, ডেস্ক ও কোস্টলাইন অপারেশনস দেখতে পায়।`,
        )}
      />

      <p className="flex items-start gap-2 text-body-sm text-muted">
        <Lock aria-hidden className="mt-0.5 size-4 flex-none" />
        {t(
          'Coastline is an independent platform. The desk follows up with the provider; this is not a police report or an official complaint to a regulator.',
          'কোস্টলাইন একটি স্বাধীন প্ল্যাটফর্ম। ডেস্ক সেবাদাতার সঙ্গে যোগাযোগ করে; এটি পুলিশ রিপোর্ট বা কোনো নিয়ন্ত্রক সংস্থার কাছে আনুষ্ঠানিক অভিযোগ নয়।',
        )}
      </p>

      {error ? (
        <Notice tone="danger" title={t('Could not send the complaint', 'অভিযোগ পাঠানো যায়নি')}>
          {error}
        </Notice>
      ) : null}

      <Button type="submit" size="lg" block pending={busy || nav.pending}>
        {t('Send complaint', 'অভিযোগ পাঠান')}
      </Button>
    </form>
  );
}
