import Link from 'next/link';
import type { ComplaintOwnSummaryDto } from '@coastline/api-contracts';
import { ChevronRight, Flag } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/display';
import { EmptyState } from '@/components/ui/feedback-states';
import { COMPLAINT_CATEGORY_LABEL, COMPLAINT_STATUS } from '@/lib/complaints';
import { formatDateTime } from '@/lib/format';

/** The visitor's own complaints, newest first; used on `/help/complaints` and Trips, Reports. */
export function ComplaintList({
  rows,
  compact = false,
}: {
  rows: ComplaintOwnSummaryDto[];
  compact?: boolean;
}) {
  if (rows.length === 0) {
    return compact ? null : (
      <EmptyState
        icon={Flag}
        title="No complaints"
        body="Problems you report to the Coastline desk appear here with their status."
        action={{ label: 'Report a problem', href: '/help/complaints/new' }}
      />
    );
  }
  return (
    <ul className="space-y-2">
      {rows.map((row) => {
        const status = COMPLAINT_STATUS[row.status];
        return (
          <Card
            as="li"
            key={row.ref}
            className="relative flex items-center gap-3 p-4 hover:bg-surface-alt"
          >
            <Flag aria-hidden className="size-6 flex-none text-primary" />
            <div className="min-w-0 flex-1">
              <Link
                href={`/help/complaints/${row.ref}`}
                className="text-title-sm after:absolute after:inset-0"
              >
                {COMPLAINT_CATEGORY_LABEL[row.category]}
              </Link>
              <p className="text-body-sm text-muted">
                {row.ref} · {row.spot?.name ?? row.destination.name} ·{' '}
                {formatDateTime(row.createdAt)}
                {row.bookingRef ? ` · ${row.bookingRef}` : ''}
              </p>
            </div>
            <StatusBadge tone={status.tone} label={status.label} />
            <ChevronRight aria-hidden className="size-5 flex-none text-muted" />
          </Card>
        );
      })}
    </ul>
  );
}
