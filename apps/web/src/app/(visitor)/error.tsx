'use client';

import { ErrorState } from '@/components/ui/feedback-states';
import { Container } from '@/components/ui/container';
import { NavLink } from '@/components/ui/progress-line';
import { buttonClass } from '@/components/ui/button';
import { useLanguage } from '@/components/patterns/language';

/** Visitor-page error (design.md §9): what failed, a retry, and the way to anything paid. */
export default function VisitorError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Container className="max-w-xl py-6">
      <ErrorState
        title={t('This page did not load', 'পেজটি লোড হয়নি')}
        message={t(
          'Something went wrong on our side. Anything you already paid for is safe in Trips.',
          'আমাদের দিকে একটি সমস্যা হয়েছে। আপনার পরিশোধিত সবকিছু ট্রিপে নিরাপদ আছে।',
        )}
        retryLabel={t('Try again', 'আবার চেষ্টা করুন')}
        onRetry={reset}
      />
      <NavLink pendingStyle="button" href="/trips" className={buttonClass('text', 'md', 'mt-4')}>
        {t('Open Trips', 'ট্রিপ খুলুন')}
      </NavLink>
    </Container>
  );
}
