'use client';

import { useLanguage } from '@/components/patterns/language';
import { Button } from '@/components/ui/button';
import { useNavigate } from '@/components/ui/progress-line';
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
  const nav = useNavigate();
  const { lang, t } = useLanguage();
  return (
    <Button
      block
      pending={nav.pending}
      onClick={() =>
        nav.push(`/checkout/${saveJobDraft(kind, jobRef, title, amountMinor, when)}`)
      }
    >
      {t('Continue to checkout', 'চেকআউটে যান')} · {formatMoney(amountMinor, 'BDT', lang)}
    </Button>
  );
}
