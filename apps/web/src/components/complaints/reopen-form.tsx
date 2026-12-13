'use client';

import { useId, useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { COMPLAINT_LIMITS } from '@coastline/api-contracts';
import { Button } from '@/components/ui/button';
import { Field, TextArea } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { complaintsApi } from '@/lib/complaints';
import { errorMessage } from '@/lib/lost-found';
import { formatDateTime } from '@/lib/format';
import { useLanguage } from '@/components/patterns/language';

/** A resolved complaint can be reopened once, within 7 days of resolution. */
export function ReopenForm({ reference, until }: { reference: string; until: string }) {
  const id = useId();
  const nav = useNavigate();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const { lang, t } = useLanguage();

  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
          await complaintsApi.reopen(reference, reason.trim());
          toast.push(
            t(
              'Complaint reopened. The desk will look at it again.',
              'অভিযোগ আবার খোলা হয়েছে। ডেস্ক আবার এটি দেখবে।',
            ),
            'success',
          );
          setReason('');
          nav.refresh();
        } catch (error) {
          toast.push(errorMessage(error), 'danger');
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field
        label={t('Not sorted? Reopen this complaint', 'সমাধান হয়নি? অভিযোগটি আবার খুলুন')}
        htmlFor={`${id}-reason`}
        hint={t(
          `You can reopen once, until ${formatDateTime(until)}.`,
          `${formatDateTime(until, lang)} পর্যন্ত একবার আবার খোলা যাবে।`,
        )}
      >
        <TextArea
          id={`${id}-reason`}
          required
          minLength={3}
          maxLength={COMPLAINT_LIMITS.noteMax}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </Field>
      <Button
        type="submit"
        variant="secondary"
        pending={busy || nav.pending}
        disabled={reason.trim().length < 3}
      >
        {t('Reopen complaint', 'অভিযোগ আবার খুলুন')}
      </Button>
    </form>
  );
}
