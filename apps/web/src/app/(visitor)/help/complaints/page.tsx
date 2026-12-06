import type { Metadata } from 'next';
import Link from 'next/link';
import { Flag, Plus, Siren } from '@/components/ui/icons';
import { buttonClass } from '@/components/ui/button';
import { ErrorState, Notice } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { ComplaintList } from '@/components/complaints/complaint-list';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { loadMyComplaints } from '@/lib/complaints-server';

export const metadata: Metadata = { title: 'Complaints' };

/** `/help/complaints`: the visitor's complaints and a way to report a new problem. */
export default async function ComplaintsPage() {
  const viewer = await getViewer();
  let rows = null;
  let failure: unknown = null;
  try {
    rows = await loadMyComplaints(viewer.userId);
  } catch (error) {
    failure = error;
  }

  return (
    <div className="page max-w-3xl pb-24">
      <PageHeader
        title="Complaints"
        backHref="/help"
        backLabel="Back to Help"
        className="lg:pt-6"
        actions={
          <Link href="/help/complaints/new" className={buttonClass('primary', 'md')}>
            <Plus aria-hidden className="size-5" />
            Report a problem
          </Link>
        }
      />
      <div className="space-y-6">
        <Notice tone="warn" icon={Siren} title="In danger right now?">
          Call 999. Coastline does not dispatch police or rescue.{' '}
          <Link href="/help/emergency" className="font-semibold text-fg underline">
            Emergency information
          </Link>
        </Notice>
        <p className="flex items-start gap-2 text-body-sm text-muted">
          <Flag aria-hidden className="mt-0.5 size-4 flex-none" />
          The Coastline desk at the destination reads every complaint, follows up with the provider
          and tells you what was done.
        </p>
        {failure || !rows ? (
          <ErrorState message={apiErrorMessage(failure)} retryHref="/help/complaints" />
        ) : (
          <ComplaintList rows={rows} />
        )}
      </div>
    </div>
  );
}
