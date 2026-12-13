import { NavLink } from '@/components/ui/progress-line';
import type { ComplaintOwnSummaryDto } from '@coastline/api-contracts';
import { ChevronRight, Flag } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/display';
import { EmptyState } from '@/components/ui/feedback-states';
import { complaintCategoryLabel, complaintStatus } from '@/lib/complaints';
import { formatDateTime } from '@/lib/format';
import { translate, type Language } from '@/lib/i18n';

/** The visitor's own complaints, newest first; used on `/help/complaints` and Trips, Reports. */
export function ComplaintList({
  rows,
  compact = false,
  lang = 'en',
}: {
  rows: ComplaintOwnSummaryDto[];
  compact?: boolean;
  lang?: Language;
}) {
  const bn = lang === 'bn';
  if (rows.length === 0) {
    return compact ? null : (
      <EmptyState
        icon={Flag}
        title={bn ? 'কোনো অভিযোগ নেই' : 'No complaints'}
        body={
          bn
            ? 'কোস্টলাইন ডেস্কে জানানো সমস্যা অবস্থাসহ এখানে দেখা যাবে।'
            : 'Problems you report to the Coastline desk appear here with their status.'
        }
        action={{ label: translate(lang, 'complaints.new'), href: '/help/complaints/new' }}
      />
    );
  }
  return (
    <ul className="space-y-2">
      {rows.map((row) => {
        const status = complaintStatus(row.status, lang);
        return (
          <Card
            as="li"
            key={row.ref}
            className="relative flex items-center gap-3 p-4 hover:bg-surface-alt"
          >
            <Flag aria-hidden className="size-6 flex-none text-primary" />
            <div className="min-w-0 flex-1">
              <NavLink
                href={`/help/complaints/${row.ref}`}
                className="text-title-sm after:absolute after:inset-0"
              >
                {complaintCategoryLabel(row.category, lang)}
              </NavLink>
              <p className="text-body-sm text-muted">
                {row.ref} · {row.spot?.name ?? row.destination.name} ·{' '}
                {formatDateTime(row.createdAt, lang)}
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
