'use client';
import { translateBookingText } from '@/lib/booking-copy';
import { useLanguage } from './language';
export function useBookingCopy() {
  const { lang } = useLanguage();
  return Object.assign((text: string) => translateBookingText(text, lang), { lang });
}
