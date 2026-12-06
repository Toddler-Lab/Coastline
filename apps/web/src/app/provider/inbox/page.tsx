import type { Metadata } from 'next';
import { InboxView } from '@/components/patterns/inbox-view';
import { StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Inbox' };

export default function Page() {
  return (
    <StaffPage
      title="Inbox"
      description="Conversations with guests and live workspace notifications."
    >
      <InboxView workspace="provider" />
    </StaffPage>
  );
}
