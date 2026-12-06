import type { Metadata } from 'next';
import {
  COMPLAINT_ACTIVE_STATUSES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUS_FILTERS,
  type ComplaintCategory,
  type ComplaintStaffQuery,
  type ComplaintStaffRowDto,
  type ComplaintStatus,
  type ComplaintStatusFilter,
} from '@coastline/api-contracts';
import { ChipLink, ChipRow } from '@/components/ui/chip';
import { ErrorState } from '@/components/ui/feedback-states';
import { MetricCard, StaffPage } from '@/components/workspace/staff-page-shell';
import { ComplaintQueue } from '@/components/complaints/staff-views';
import { getViewer } from '@/lib/session';
import { apiErrorMessage, loadDestinations } from '@/lib/places-server';
import { loadComplaintQueue } from '@/lib/complaints-server';
import { COMPLAINT_CATEGORY_LABEL, COMPLAINT_STAFF_STATUS } from '@/lib/complaints';

export const metadata: Metadata = { title: 'Complaints' };

type Query = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Operator oversight: every destination; assign and resolve escalations. */
export default async function AdminComplaintsPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;
  const rawStatus = one(query.status);
  const status = COMPLAINT_STATUS_FILTERS.includes(rawStatus as ComplaintStatusFilter)
    ? (rawStatus as ComplaintStatusFilter)
    : undefined;
  const rawCategory = one(query.category);
  const category = COMPLAINT_CATEGORIES.includes(rawCategory as ComplaintCategory)
    ? (rawCategory as ComplaintCategory)
    : undefined;
  const rawAssigned = one(query.assigned);
  const assigned = rawAssigned === 'me' || rawAssigned === 'unassigned' ? rawAssigned : undefined;
  const destination = one(query.destination)?.slice(0, 80) || undefined;
  const filters: ComplaintStaffQuery = { status, category, assigned, destination };
  const viewer = await getViewer();

  let rows: ComplaintStaffRowDto[] | null = null;
  let active: ComplaintStaffRowDto[] = [];
  let failure: unknown = null;
  const [destinationsResult] = await Promise.allSettled([loadDestinations(viewer.userId)]);
  const destinations =
    destinationsResult.status === 'fulfilled' ? destinationsResult.value.destinations : [];
  try {
    [rows, active] = await Promise.all([
      loadComplaintQueue(viewer.userId, '/admin/complaints', filters),
      loadComplaintQueue(viewer.userId, '/admin/complaints', { status: 'ACTIVE' }),
    ]);
  } catch (error) {
    failure = error;
  }

  const href = (patch: Partial<Record<keyof ComplaintStaffQuery, string | undefined>>) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...filters, ...patch }))
      if (value) params.set(key, value);
    const text = params.toString();
    return `/admin/complaints${text ? `?${text}` : ''}`;
  };
  const count = (predicate: (row: ComplaintStaffRowDto) => boolean) =>
    active.filter(predicate).length;
  const statusChips: ComplaintStatus[] = [...COMPLAINT_ACTIVE_STATUSES, 'RESOLVED', 'CLOSED'];

  return (
    <StaffPage
      title="Complaints"
      description="Every destination. Desk staff handle day-to-day complaints; escalations come here to assign and resolve."
    >
      {failure || !rows ? (
        <ErrorState message={apiErrorMessage(failure)} retryHref="/admin/complaints" />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <MetricCard
              label="Escalated"
              value={count((row) => row.status === 'ESCALATED')}
              href={href({ status: 'ESCALATED', assigned: undefined })}
            />
            <MetricCard
              label="Open, not acknowledged"
              value={count((row) => row.status === 'OPEN')}
              href={href({ status: 'OPEN', assigned: undefined })}
            />
            <MetricCard
              label="Past acknowledgement target"
              value={count((row) => row.overdue)}
              href={href({ status: 'OPEN', assigned: undefined })}
            />
            <MetricCard
              label="Assigned to me"
              value={count((row) => row.assignedTo?.id === viewer.userId)}
              href={href({ status: 'ACTIVE', assigned: 'me' })}
            />
          </div>

          <ChipRow label="Status">
            <ChipLink href={href({ status: undefined })} selected={!status}>
              Any status
            </ChipLink>
            <ChipLink href={href({ status: 'ACTIVE' })} selected={status === 'ACTIVE'}>
              Needs work
            </ChipLink>
            {statusChips.map((value) => (
              <ChipLink key={value} href={href({ status: value })} selected={status === value}>
                {COMPLAINT_STAFF_STATUS[value].label}
              </ChipLink>
            ))}
          </ChipRow>
          <ChipRow label="Assigned">
            <ChipLink href={href({ assigned: undefined })} selected={!assigned}>
              Anyone
            </ChipLink>
            <ChipLink href={href({ assigned: 'me' })} selected={assigned === 'me'}>
              Me
            </ChipLink>
            <ChipLink href={href({ assigned: 'unassigned' })} selected={assigned === 'unassigned'}>
              Unassigned
            </ChipLink>
          </ChipRow>
          {destinations.length > 1 ? (
            <ChipRow label="Destination">
              <ChipLink href={href({ destination: undefined })} selected={!destination}>
                All
              </ChipLink>
              {destinations.map((row) => (
                <ChipLink
                  key={row.slug}
                  href={href({ destination: row.slug })}
                  selected={destination === row.slug}
                >
                  {row.name}
                </ChipLink>
              ))}
            </ChipRow>
          ) : null}
          <ChipRow label="Category">
            <ChipLink href={href({ category: undefined })} selected={!category}>
              All
            </ChipLink>
            {COMPLAINT_CATEGORIES.map((value) => (
              <ChipLink key={value} href={href({ category: value })} selected={category === value}>
                {COMPLAINT_CATEGORY_LABEL[value]}
              </ChipLink>
            ))}
          </ChipRow>

          <ComplaintQueue
            rows={rows}
            hrefBase="/admin/complaints"
            emptyBody="No complaints match these filters."
          />
        </div>
      )}
    </StaffPage>
  );
}
