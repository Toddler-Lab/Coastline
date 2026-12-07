'use client';

import type { SessionUser } from '@coastline/api-contracts';
import { Sheet } from '@/components/ui/sheet';
import { useLanguage } from '@/components/patterns/language';
import { AuthForm } from './auth-form';

export function AuthSheet({
  open,
  reason,
  onClose,
  onSuccess,
}: {
  open: boolean;
  reason?: string;
  onClose: () => void;
  onSuccess: (user: SessionUser) => void;
}) {
  const { lang } = useLanguage();
  const bn = lang === 'bn';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={bn ? 'সাইন ইন করুন' : 'Sign in to Coastline'}
      description={
        bn
          ? 'আপনার বাছাই করা তথ্য ঠিক রেখেই সাইন ইন বা নতুন অ্যাকাউন্ট তৈরি করুন।'
          : 'Sign in or create an account without losing your current selection.'
      }
    >
      <AuthForm compact reason={reason} onSuccess={onSuccess} />
    </Sheet>
  );
}
