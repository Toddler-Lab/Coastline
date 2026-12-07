import type { Metadata } from 'next';
import {
  COMPLAINT_STATUS_FILTERS,
  type ComplaintStaffRowDto,
  type ComplaintStatusFilter,
} from '@coastline/api-contracts';
import { Search } from '@/components/ui/icons';
import { buttonClass } from '@/components/ui/button';
import { ChipLink, ChipRow } from '@/components/ui/chip';
import { ErrorState } from '@/components/ui/feedback-states';
import { Input } from '@/components/ui/field';
import { StaffPage } from '@/components/workspace/staff-page-shell';
import { ComplaintQueue } from '@/components/complaints/staff-views';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { loadComplaintQueue } from '@/lib/complaints-server';

export const metadata: Metadata = { title: 'Complaints' };

type Query = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

const VIEWS: Array<{ value: ComplaintStatusFilter | 'ALL'; label: string }> = [
  { value: 'ACTIVE', label: 'Needs work' },
  { value: 'OPEN', label: 'New' },
  { value: 'ESCALATED', label: 'Escalated' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'ALL', label: 'All' },
];

/** WP-23: complaints for the desk's destinations; scope is enforced by the API. */
export default async function DeskComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;
  const rawStatus = one(query.status);
  const view: ComplaintStatusFilter | 'ALL' =
    rawStatus === 'ALL'
      ? 'ALL'
      : COMPLAINT_STATUS_FILTERS.includes(rawStatus as ComplaintStatusFilter)
        ? (rawStatus as ComplaintStatusFilter)
        : 'ACTIVE';
  const q = one(query.q)?.trim().slice(0, 60) || undefined;
  const viewer = await getViewer();

  let rows: ComplaintStaffRowDto[] | null = null;
  let failure: unknown = null;
  try {
    rows = await loadComplaintQueue(viewer.userId, '/desk/complaints', {
      status: view === 'ALL' ? undefined : view,
      q,
    });
  } catch (error) {
    failure = error;
  }

  const href = (status: string) => {
    const params = new URLSearchParams({ status });
    if (q) params.set('q', q);
    return `/desk/complaints?${params.toString()}`;
  };
  const overdue = rows?.filter((row) => row.overdue).length ?? 0;

  return (
    <StaffPage
      title="Complaints"
      description="Acknowledge new complaints, add notes (internal or for the visitor), escalate to operations or resolve."
    >
      <div className="space-y-4">
        <form action="/desk/complaints" className="flex gap-2" role="search">
          <input type="hidden" name="status" value={view} />
          <Input
            name="q"
            defaultValue={q}
            placeholder="Complaint or booking reference"
            aria-label="Search by complaint or booking reference"
          />
          <button type="submit" className={buttonClass('secondary', 'md')}>
            <Search aria-hidden className="size-5" />
            Search
          </button>
        </form>
        <ChipRow label="Status">
          {VIEWS.map((option) => (
            <ChipLink key={option.value} href={href(option.value)} selected={view === option.value}>
              {option.label}
            </ChipLink>
          ))}
        </ChipRow>
        {overdue > 0 ? (
          <p className="text-body-sm font-semibold text-danger">
            {overdue} {overdue === 1 ? 'complaint is' : 'complaints are'} past the acknowledgement
            target.
          </p>
        ) : null}
        {failure || !rows ? (
          <ErrorState message={apiErrorMessage(failure)} retryHref="/desk/complaints" />
        ) : (
          <ComplaintQueue
            rows={rows}
            hrefBase="/desk/complaints"
            emptyBody={
              view === 'ACTIVE'
                ? 'Nothing waiting. New complaints from visitors at your destinations appear here.'
                : 'No complaints match this filter.'
            }
          />
        )}
      </div>
    </StaffPage>
  );
}
