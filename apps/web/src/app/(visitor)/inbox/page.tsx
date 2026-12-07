import type { Metadata } from 'next';
import { getViewer } from '@/lib/session';
import { InboxView } from '@/components/patterns/inbox-view';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { SignInPrompt } from '@/components/auth/sign-in-prompt';

export const metadata: Metadata = { title: 'Inbox & Notifications | Coastline' };

export default async function InboxPage() {
  const viewer = await getViewer();

  return (
    <div className="page max-w-5xl pb-24">
      <PageHeader
        title="Inbox & Notifications"
        subtitle="Booking updates, support alerts, and conversations with providers"
        className="lg:pt-6"
      />
      <div className="mt-4">
        {viewer.user ? (
          <InboxView workspace="visitor" />
        ) : (
          <SignInPrompt
            title="Sign in to open your inbox"
            body="Read booking confirmations, provider messages, and support updates."
            nextPath="/inbox"
          />
        )}
      </div>
    </div>
  );
}
