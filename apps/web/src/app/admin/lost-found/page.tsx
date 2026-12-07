import type { Metadata } from 'next';
import {
  LOST_FOUND_KINDS,
  LOST_FOUND_STATUSES,
  type LostFoundKind,
  type LostFoundStaffRowDto,
  type LostFoundStatus,
} from '@coastline/api-contracts';
import { ChipLink, ChipRow } from '@/components/ui/chip';
import { ErrorState } from '@/components/ui/feedback-states';
import { MetricCard, StaffPage } from '@/components/workspace/staff-page-shell';
import { StaffItemList } from '@/components/lost-found/staff-views';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { loadStaffRows } from '@/lib/lost-found-server';
import { ITEM_STATUS } from '@/lib/lost-found';

export const metadata: Metadata = { title: 'Lost and found' };

type Query = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Operator oversight across every destination. Desk actions stay with the desk. */
export default async function AdminLostFoundPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;
  const kindRaw = one(query.kind);
  const kind = LOST_FOUND_KINDS.includes(kindRaw as LostFoundKind)
    ? (kindRaw as LostFoundKind)
    : undefined;
  const statusRaw = one(query.status);
  const status = LOST_FOUND_STATUSES.includes(statusRaw as LostFoundStatus)
    ? (statusRaw as LostFoundStatus)
    : undefined;
  const viewer = await getViewer();

  let rows: LostFoundStaffRowDto[] | null = null;
  let all: LostFoundStaffRowDto[] = [];
  let failure: unknown = null;
  try {
    [rows, all] = await Promise.all([
      loadStaffRows(viewer.userId, '/admin/lost-found', { kind, status }),
      loadStaffRows(viewer.userId, '/admin/lost-found'),
    ]);
  } catch (error) {
    failure = error;
  }

  const count = (predicate: (row: LostFoundStaffRowDto) => boolean) => all.filter(predicate).length;
  const href = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ kind, status, ...patch }))
      if (value) params.set(key, value);
    const text = params.toString();
    return `/admin/lost-found${text ? `?${text}` : ''}`;
  };

  return (
    <StaffPage
      title="Lost and found"
      description="Every destination. Desk staff log, verify and hand over items; this view is read-only."
    >
      {failure || !rows ? (
        <ErrorState message={apiErrorMessage(failure)} retryHref="/admin/lost-found" />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <MetricCard
              label="Held found items"
              value={count(
                (row) =>
                  row.kind === 'FOUND' && ['OPEN', 'MATCHED', 'CLAIM_PENDING'].includes(row.status),
              )}
              href={href({ kind: 'FOUND', status: undefined })}
            />
            <MetricCard
              label="Open lost reports"
              value={count(
                (row) => row.kind === 'LOST' && ['OPEN', 'MATCHED'].includes(row.status),
              )}
              href={href({ kind: 'LOST', status: undefined })}
            />
            <MetricCard
              label="Open claims"
              value={all.reduce((sum, row) => sum + row.openClaims, 0)}
              href={href({ kind: undefined, status: 'CLAIM_PENDING' })}
            />
            <MetricCard
              label="Returned"
              value={count((row) => row.kind === 'FOUND' && row.status === 'RETURNED')}
              href={href({ kind: 'FOUND', status: 'RETURNED' })}
            />
          </div>
          <p className="text-caption text-muted">Counts cover the 100 most recent items.</p>
          <ChipRow label="Kind">
            <ChipLink href={href({ kind: undefined })} selected={!kind}>
              All
            </ChipLink>
            <ChipLink href={href({ kind: 'FOUND' })} selected={kind === 'FOUND'}>
              Found
            </ChipLink>
            <ChipLink href={href({ kind: 'LOST' })} selected={kind === 'LOST'}>
              Lost reports
            </ChipLink>
          </ChipRow>
          <ChipRow label="Status">
            <ChipLink href={href({ status: undefined })} selected={!status}>
              Any status
            </ChipLink>
            {LOST_FOUND_STATUSES.map((value) => (
              <ChipLink key={value} href={href({ status: value })} selected={status === value}>
                {ITEM_STATUS[value].label}
              </ChipLink>
            ))}
          </ChipRow>
          <StaffItemList
            rows={rows}
            hrefBase="/admin/lost-found"
            emptyBody="No items match these filters."
          />
        </div>
      )}
    </StaffPage>
  );
}
