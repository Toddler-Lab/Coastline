'use client';
import { Info, LogIn } from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback-states';
import { useAuthPrompt, useSession } from '@/components/patterns/session';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';

/**
 * Explains why a booking flow cannot finish for the current viewer. A signed-out visitor is asked
 * to sign in (the sign-in sheet keeps the page and its choices); only a signed-in staff account is
 * told to switch to a visitor account. Renders nothing for a visitor who can book.
 */
export function BookingAccessNotice({
  staffTitle,
  staffBody,
  className,
}: {
  /** English text, translated through the booking copy catalogue. */
  staffTitle: string;
  staffBody: string;
  className?: string;
}) {
  const { user } = useSession();
  const { requireAuth } = useAuthPrompt();
  const copy = useBookingCopy();
  if (user?.role === 'TOURIST') return null;

  if (!user) {
    return (
      <Notice tone="info" icon={Info} className={className} title={copy('Sign in to book')}>
        <p>{copy('You can look around first. Sign in or create a visitor account to book.')}</p>
        <Button
          variant="secondary"
          size="md"
          className="mt-3"
          onClick={() => requireAuth(undefined, copy('Sign in to book'))}
        >
          <LogIn aria-hidden className="size-4" />
          {copy('Sign in')}
        </Button>
      </Notice>
    );
  }

  return (
    <Notice tone="warn" icon={Info} className={className} title={copy(staffTitle)}>
      {copy(staffBody)}
    </Notice>
  );
}
