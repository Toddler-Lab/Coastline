'use client';

import { useRouter } from 'next/navigation';
import { useLanguage } from '@/components/patterns/language';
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
  const { lang, t } = useLanguage();
  return (
    <Button
      block
      onClick={() =>
        router.push(`/checkout/${saveJobDraft(kind, jobRef, title, amountMinor, when)}`)
      }
    >
      {t('Continue to checkout', 'চেকআউটে যান')} · {formatMoney(amountMinor, 'BDT', lang)}
    </Button>
  );
}
