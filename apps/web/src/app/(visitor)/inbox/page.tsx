import type { Metadata } from 'next';
import { InboxView } from '@/components/patterns/inbox-view';
import { PageHeader } from '@/components/patterns/spot-hub-sections';

export const metadata: Metadata = { title: 'Inbox & Notifications | Coastline' };

export default function InboxPage() {
  return (
    <div className="page max-w-5xl pb-24">
      <PageHeader
        title="Inbox & Notifications"
        subtitle="Booking updates, support alerts, and conversations with providers"
        className="lg:pt-6"
      />
      <div className="mt-4">
        <InboxView workspace="visitor" />
      </div>
    </div>
  );
}
