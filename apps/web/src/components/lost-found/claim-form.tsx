'use client';

import { useId, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { LOST_FOUND_LIMITS, type FoundItemDetailDto } from '@coastline/api-contracts';
import { ShieldCheck } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { Notice } from '@/components/ui/feedback-states';
import { useToast } from '@/components/ui/toast';
import {
  claimFailure,
  dhakaLocalToIso,
  errorMessage,
  isoToDhakaLocal,
  lostFoundApi,
} from '@/lib/lost-found';
import { localizeDigits } from '@/lib/format';
import { useLanguage } from '@/components/patterns/language';

/**
 * "This might be mine": answer the item's questions and book a time to collect
 * it at the desk. Three wrong tries lock claims on this item.
 */
export function ClaimForm({
  item,
  ownLostReports,
}: {
  item: FoundItemDetailDto;
  ownLostReports: Array<{ ref: string; title: string }>;
}) {
  const id = useId();
  const nav = useNavigate();
  const toast = useToast();
  const { lang, t } = useLanguage();
  const [answers, setAnswers] = useState<string[]>(() => item.questions.map(() => ''));
  const [pickupAt, setPickupAt] = useState(() =>
    isoToDhakaLocal(new Date(Date.now() + 3 * 3_600_000).toISOString()),
  );
  const [contactPhone, setContactPhone] = useState('');
  const [lostItemRef, setLostItemRef] = useState(ownLostReports[0]?.ref ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(
    item.viewer?.attemptsRemaining ?? LOST_FOUND_LIMITS.maxFailedAttempts,
  );

  const minPickup = isoToDhakaLocal(new Date(Date.now() + 45 * 60_000).toISOString());
  const maxPickup = isoToDhakaLocal(new Date(Date.now() + 14 * 86_400_000).toISOString());

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await lostFoundApi.claim(item.ref, {
        answers,
        pickupAt: dhakaLocalToIso(pickupAt),
        contactPhone: contactPhone.trim() || undefined,
        lostItemRef: lostItemRef || undefined,
      });
      toast.push(
        t(
          'Claim sent. The desk will check it before you collect.',
          'দাবি পাঠানো হয়েছে। সংগ্রহের আগে ডেস্ক এটি যাচাই করবে।',
        ),
        'success',
      );
      nav.refresh();
    } catch (caught) {
      const failure = claimFailure(caught);
      if (failure) {
        setRemaining(failure.attemptsRemaining);
        if (failure.locked) nav.refresh();
      }
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" aria-describedby={`${id}-intro`}>
      <p id={`${id}-intro`} className="text-body-sm text-muted">
        {t(
          `Answer the questions the desk set for this item. You need ${LOST_FOUND_LIMITS.passAnswers} correct answers. You have ${remaining} ${remaining === 1 ? 'try' : 'tries'} left.`,
          `ডেস্কের ঠিক করা প্রশ্নগুলোর উত্তর দিন। ${localizeDigits(LOST_FOUND_LIMITS.passAnswers, lang)}টি সঠিক উত্তর লাগবে। আপনার আর ${localizeDigits(remaining, lang)}বার চেষ্টার সুযোগ আছে।`,
        )}
      </p>
      {item.questions.map((question, index) => (
        <Field key={index} label={question} htmlFor={`${id}-a${index}`}>
          <Input
            id={`${id}-a${index}`}
            required
            autoComplete="off"
            maxLength={LOST_FOUND_LIMITS.answerMax}
            value={answers[index] ?? ''}
            onChange={(event) =>
              setAnswers(answers.map((answer, i) => (i === index ? event.target.value : answer)))
            }
          />
        </Field>
      ))}
      <Field
        label={t('When can you collect it?', 'কখন সংগ্রহ করতে পারবেন?')}
        htmlFor={`${id}-pickup`}
        hint={t(
          `At ${item.desk}. Bangladesh time, within 14 days.`,
          `${item.desk}-এ। বাংলাদেশ সময়, ১৪ দিনের মধ্যে।`,
        )}
      >
        <Input
          id={`${id}-pickup`}
          type="datetime-local"
          required
          min={minPickup}
          max={maxPickup}
          value={pickupAt}
          onChange={(event) => setPickupAt(event.target.value)}
        />
      </Field>
      {ownLostReports.length > 0 ? (
        <Field
          label={t('Link your lost report', 'আপনার হারানো জিনিসের রিপোর্ট যুক্ত করুন')}
          htmlFor={`${id}-lost`}
          optional
        >
          <Select
            id={`${id}-lost`}
            value={lostItemRef}
            onChange={(event) => setLostItemRef(event.target.value)}
          >
            <option value="">{t('Do not link', 'যুক্ত করবেন না')}</option>
            {ownLostReports.map((report) => (
              <option key={report.ref} value={report.ref}>
                {report.title} ({report.ref})
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      <Field
        label={t('Phone number', 'ফোন নম্বর')}
        htmlFor={`${id}-phone`}
        optional
        hint={t('Only the desk sees it.', 'শুধু ডেস্ক এটি দেখবে।')}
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
      {error ? (
        <Notice tone="danger" title={t('Claim not accepted', 'দাবি গৃহীত হয়নি')}>
          {error}
        </Notice>
      ) : null}
      <p className="flex items-start gap-2 text-body-sm text-muted">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 flex-none" />
        {t(
          'Bring photo ID. Desk staff check it in person before handing the item over.',
          'ছবিযুক্ত পরিচয়পত্র আনুন। জিনিস হস্তান্তরের আগে ডেস্কের কর্মীরা সরাসরি দেখবেন।',
        )}
      </p>
      <Button type="submit" block pending={busy || nav.pending}>
        {t('Send claim', 'দাবি পাঠান')}
      </Button>
    </form>
  );
}
