'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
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
  const router = useRouter();
  const toast = useToast();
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
      toast.push('Claim sent. The desk will check it before you collect.', 'success');
      router.refresh();
    } catch (caught) {
      const failure = claimFailure(caught);
      if (failure) {
        setRemaining(failure.attemptsRemaining);
        if (failure.locked) router.refresh();
      }
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" aria-describedby={`${id}-intro`}>
      <p id={`${id}-intro`} className="text-body-sm text-muted">
        Answer the questions the desk set for this item. You need {LOST_FOUND_LIMITS.passAnswers}{' '}
        correct answers. You have {remaining} {remaining === 1 ? 'try' : 'tries'} left.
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
        label="When can you collect it?"
        htmlFor={`${id}-pickup`}
        hint={`At ${item.desk}. Bangladesh time, within 14 days.`}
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
        <Field label="Link your lost report" htmlFor={`${id}-lost`} optional>
          <Select
            id={`${id}-lost`}
            value={lostItemRef}
            onChange={(event) => setLostItemRef(event.target.value)}
          >
            <option value="">Do not link</option>
            {ownLostReports.map((report) => (
              <option key={report.ref} value={report.ref}>
                {report.title} ({report.ref})
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      <Field label="Phone number" htmlFor={`${id}-phone`} optional hint="Only the desk sees it.">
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
        <Notice tone="danger" title="Claim not accepted">
          {error}
        </Notice>
      ) : null}
      <p className="flex items-start gap-2 text-body-sm text-muted">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 flex-none" />
        Bring photo ID. Desk staff check it in person before handing the item over.
      </p>
      <Button type="submit" block loading={busy}>
        Send claim
      </Button>
    </form>
  );
}
