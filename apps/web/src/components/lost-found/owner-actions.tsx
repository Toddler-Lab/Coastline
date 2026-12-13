'use client';

import { useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { errorMessage, lostFoundApi } from '@/lib/lost-found';
import { useLanguage } from '@/components/patterns/language';

/** Close or renew one's own report. */
export function OwnerReportActions({
  reference,
  canClose,
  canRenew,
}: {
  reference: string;
  canClose: boolean;
  canRenew: boolean;
}) {
  const nav = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState<'close' | 'renew' | null>(null);
  const { t } = useLanguage();

  async function run(action: 'close' | 'renew') {
    if (
      action === 'close' &&
      !window.confirm(
        t(
          'Close this report? It will stop matching new items.',
          'এই রিপোর্ট বন্ধ করবেন? এটি আর নতুন জিনিসের সঙ্গে মেলানো হবে না।',
        ),
      )
    ) {
      return;
    }
    setBusy(action);
    try {
      await (action === 'close' ? lostFoundApi.close(reference) : lostFoundApi.renew(reference));
      toast.push(
        action === 'close'
          ? t('Report closed.', 'রিপোর্ট বন্ধ হয়েছে।')
          : t(
              'Report renewed for another holding period.',
              'রিপোর্ট আরও এক মেয়াদের জন্য নবায়ন হয়েছে।',
            ),
        'success',
      );
      nav.refresh();
    } catch (error) {
      toast.push(errorMessage(error), 'danger');
    } finally {
      setBusy(null);
    }
  }

  if (!canClose && !canRenew) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {canRenew ? (
        <Button variant="secondary" loading={busy === 'renew'} onClick={() => void run('renew')}>
          {t('Keep it open', 'চালু রাখুন')}
        </Button>
      ) : null}
      {canClose ? (
        <Button variant="text" loading={busy === 'close'} onClick={() => void run('close')}>
          {t('Close report', 'রিপোর্ট বন্ধ করুন')}
        </Button>
      ) : null}
    </div>
  );
}

export function CancelClaimButton({ reference }: { reference: string }) {
  const nav = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { t } = useLanguage();
  return (
    <Button
      variant="text"
      size="sm"
      pending={busy || nav.pending}
      onClick={async () => {
        if (!window.confirm(t('Cancel this claim?', 'এই দাবি বাতিল করবেন?'))) return;
        setBusy(true);
        try {
          await lostFoundApi.cancelClaim(reference);
          toast.push(t('Claim cancelled.', 'দাবি বাতিল হয়েছে।'), 'success');
          nav.refresh();
        } catch (error) {
          toast.push(errorMessage(error), 'danger');
        } finally {
          setBusy(false);
        }
      }}
    >
      {t('Cancel claim', 'দাবি বাতিল করুন')}
    </Button>
  );
}
