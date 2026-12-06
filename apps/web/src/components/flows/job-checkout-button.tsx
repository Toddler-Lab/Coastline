'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { saveJobDraft } from '@/lib/checkout';
import { formatMoney } from '@/lib/format';

export function JobCheckoutButton({
  kind,
  jobRef,
  title,
  amountMinor,
  when,
}: {
  kind: 'photo' | 'ride';
  jobRef: string;
  title: string;
  amountMinor: number;
  when: string;
}) {
  const router = useRouter();
  return (
    <Button
      block
      onClick={() =>
        router.push(`/checkout/${saveJobDraft(kind, jobRef, title, amountMinor, when)}`)
      }
    >
      Continue to checkout · {formatMoney(amountMinor, 'BDT')}
    </Button>
  );
}
