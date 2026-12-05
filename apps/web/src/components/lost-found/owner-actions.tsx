'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { errorMessage, lostFoundApi } from '@/lib/lost-found';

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
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<'close' | 'renew' | null>(null);

  async function run(action: 'close' | 'renew') {
    if (
      action === 'close' &&
      !window.confirm('Close this report? It will stop matching new items.')
    ) {
      return;
    }
    setBusy(action);
    try {
      await (action === 'close' ? lostFoundApi.close(reference) : lostFoundApi.renew(reference));
      toast.push(
        action === 'close' ? 'Report closed.' : 'Report renewed for another holding period.',
        'success',
      );
      router.refresh();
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
          Keep it open
        </Button>
      ) : null}
      {canClose ? (
        <Button variant="text" loading={busy === 'close'} onClick={() => void run('close')}>
          Close report
        </Button>
      ) : null}
    </div>
  );
}

export function CancelClaimButton({ reference }: { reference: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="text"
      size="sm"
      loading={busy}
      onClick={async () => {
        if (!window.confirm('Cancel this claim?')) return;
        setBusy(true);
        try {
          await lostFoundApi.cancelClaim(reference);
          toast.push('Claim cancelled.', 'success');
          router.refresh();
        } catch (error) {
          toast.push(errorMessage(error), 'danger');
        } finally {
          setBusy(false);
        }
      }}
    >
      Cancel claim
    </Button>
  );
}
