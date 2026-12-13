'use client';

import { useLanguage } from '@/components/patterns/language';

/** Client-localized screen-reader status label for synchronous `loading.tsx` skeletons. */
export function LocalizedSrLabel({
  label,
  en,
  bn,
}: {
  label?: string;
  en: string;
  bn: string;
}) {
  const { lang } = useLanguage();
  return <span className="sr-only">{label ?? (lang === 'bn' ? bn : en)}</span>;
}
