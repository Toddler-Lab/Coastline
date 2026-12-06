import Link from 'next/link';
import { ChevronRight, Flag, PackageOpen, PackageSearch } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/display';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';
import { formatDateTime } from '@/lib/format';
import { CLAIM_STATUS, ITEM_STATUS } from '@/lib/lost-found';
import { loadMyLostFound } from '@/lib/lost-found-server';
import { loadMyComplaints } from '@/lib/complaints-server';
import { ComplaintList } from '@/components/complaints/complaint-list';
import { apiErrorMessage } from '@/lib/places-server';

function Row({
  href,
  icon: Icon,
  title,
  meta,
  badge,
}: {
  href: string;
  icon: typeof PackageSearch;
  title: string;
  meta: string;
  badge: { label: string; tone: Parameters<typeof StatusBadge>[0]['tone'] };
}) {
  return (
    <Card as="li" className="relative flex items-center gap-3 p-4 hover:bg-surface-alt">
      <Icon aria-hidden className="size-6 flex-none text-primary" />
      <div className="min-w-0 flex-1">
        <Link href={href} className="text-title-sm after:absolute after:inset-0">
          {title}
        </Link>
        <p className="text-body-sm text-muted">{meta}</p>
      </div>
      <StatusBadge tone={badge.tone} label={badge.label} />
      <ChevronRight aria-hidden className="size-5 flex-none text-muted" />
    </Card>
  );
}

/** Trips, Reports: the visitor's complaints, lost and found reports and claims with their status. */
export async function TripsReports({ userId }: { userId: string }) {
  let mine;
  let complaints;
  try {
    [mine, complaints] = await Promise.all([loadMyLostFound(userId), loadMyComplaints(userId)]);
  } catch (error) {
    return <ErrorState message={apiErrorMessage(error)} retryHref="/trips?tab=reports" />;
  }
  if (mine.items.length === 0 && mine.claims.length === 0 && complaints.length === 0) {
    return (
      <EmptyState
        icon={Flag}
        title="No reports"
        body="Complaints, lost-item reports, found items you hand in and your claims appear here with their status."
        action={{ label: 'Lost and found', href: '/help/lost-found' }}
      />
    );
  }
  return (
    <div className="space-y-6">
      {complaints.length > 0 ? (
        <section aria-labelledby="complaints-title" className="space-y-2">
          <h2 id="complaints-title" className="text-title-sm">
            Complaints
          </h2>
          <ComplaintList rows={complaints} compact />
        </section>
      ) : null}
      {mine.claims.length > 0 ? (
        <section aria-labelledby="claims-title" className="space-y-2">
          <h2 id="claims-title" className="text-title-sm">
            Claims
          </h2>
          <ul className="space-y-2">
            {mine.claims.map((claim) => (
              <Row
                key={claim.ref}
                href={`/help/lost-found/${claim.foundItemRef}`}
                icon={PackageOpen}
                title={claim.foundItemTitle}
                meta={`${claim.ref} · collect ${formatDateTime(claim.pickupAt)}`}
                badge={CLAIM_STATUS[claim.status]}
              />
            ))}
          </ul>
        </section>
      ) : null}
      {mine.items.length > 0 ? (
        <section aria-labelledby="lf-reports-title" className="space-y-2">
          <h2 id="lf-reports-title" className="text-title-sm">
            Lost and found reports
          </h2>
          <ul className="space-y-2">
            {mine.items.map((item) => {
              const suggestions = item.matches.filter(
                (match) => match.status !== 'DISMISSED',
              ).length;
              return (
                <Row
                  key={item.ref}
                  href={`/help/lost-found/${item.ref}`}
                  icon={item.kind === 'LOST' ? PackageSearch : PackageOpen}
                  title={item.title}
                  meta={`${item.kind === 'LOST' ? 'Lost' : 'Found'} · ${item.ref}${
                    suggestions > 0
                      ? ` · ${suggestions} possible ${suggestions === 1 ? 'match' : 'matches'}`
                      : ''
                  }`}
                  badge={ITEM_STATUS[item.status]}
                />
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
