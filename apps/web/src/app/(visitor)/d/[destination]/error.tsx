'use client';

import { ErrorState } from '@/components/ui/feedback-states';
import { Container } from '@/components/ui/container';
import { NavLink } from '@/components/ui/progress-line';
import { buttonClass } from '@/components/ui/button';
import { useLanguage } from '@/components/patterns/language';

/** Destination and spot hub error (design.md §9: every hub has its own error state). */
export default function DestinationError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Container className="max-w-xl py-6">
      <ErrorState
        title={t('This place did not load', 'এই স্থানটি লোড হয়নি')}
        message={t(
          'We could not load this destination just now. Try again, or explore other places.',
          'এই মুহূর্তে গন্তব্যটি লোড করা যায়নি। আবার চেষ্টা করুন বা অন্য স্থান দেখুন।',
        )}
        retryLabel={t('Try again', 'আবার চেষ্টা করুন')}
        onRetry={reset}
      />
      <NavLink pendingStyle="button" href="/" className={buttonClass('text', 'md', 'mt-4')}>
        {t('Explore other places', 'অন্য স্থান দেখুন')}
      </NavLink>
    </Container>
  );
}
