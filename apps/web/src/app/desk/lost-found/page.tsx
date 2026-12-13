import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import {
  LOST_FOUND_KINDS,
  LOST_FOUND_STATUSES,
  type LostFoundKind,
  type LostFoundStaffClaimDto,
  type LostFoundStaffRowDto,
  type LostFoundStatus,
} from '@coastline/api-contracts';
import { Plus, Search } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { ChipLink, ChipRow } from '@/components/ui/chip';
import { Card } from '@/components/ui/display';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';
import { Input } from '@/components/ui/field';
import { StaffPage } from '@/components/workspace/staff-page-shell';
import { StaffItemList } from '@/components/lost-found/staff-views';
import { ClaimActions } from '@/components/lost-found/staff-actions';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { loadClaimsQueue, loadStaffRows } from '@/lib/lost-found-server';
import { formatDateTime } from '@/lib/format';
import { CLAIM_STATUS, ITEM_STATUS } from '@/lib/lost-found';

export const metadata: Metadata = { title: 'Lost and found' };

type Query = Record<string, string | string[] | undefined>;
type View = 'items' | 'claims' | 'expired';

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function DeskLostFoundPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;
  const view: View =
    one(query.view) === 'claims' ? 'claims' : one(query.view) === 'expired' ? 'expired' : 'items';
  const kindRaw = one(query.kind);
  const kind = LOST_FOUND_KINDS.includes(kindRaw as LostFoundKind)
    ? (kindRaw as LostFoundKind)
    : undefined;
  const statusRaw = one(query.status);
  const status = LOST_FOUND_STATUSES.includes(statusRaw as LostFoundStatus)
    ? (statusRaw as LostFoundStatus)
    : undefined;
  const q = one(query.q)?.slice(0, 80);
  const viewer = await getViewer();

  let rows: LostFoundStaffRowDto[] = [];
  let claims: LostFoundStaffClaimDto[] = [];
  let failure: unknown = null;
  try {
    if (view === 'claims') claims = await loadClaimsQueue(viewer.userId);
    else if (view === 'expired') {
      rows = await loadStaffRows(viewer.userId, '/desk/lost-found', {
        kind: 'FOUND',
        status: 'EXPIRED',
      });
    } else rows = await loadStaffRows(viewer.userId, '/desk/lost-found', { kind, status, q });
  } catch (error) {
    failure = error;
  }

  const filterHref = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const next = { kind, status, q, ...patch };
    for (const [key, value] of Object.entries(next)) if (value) params.set(key, value);
    const text = params.toString();
    return `/desk/lost-found${text ? `?${text}` : ''}`;
  };

  return (
    <StaffPage
      title="Lost and found"
      description="Log found items, receive drop-offs, confirm matches, verify claims and hand over."
      actions={
        <NavLink pendingStyle="button" href="/desk/lost-found/new" className={buttonClass('primary', 'md')}>
          <Plus aria-hidden className="size-5" />
          Log found item
        </NavLink>
      }
    >
      <nav aria-label="Lost and found views" className="mb-4">
        <ChipRow label="View">
          <ChipLink href="/desk/lost-found" selected={view === 'items'}>
            Items
          </ChipLink>
          <ChipLink href="/desk/lost-found?view=claims" selected={view === 'claims'}>
            Claims queue
          </ChipLink>
          <ChipLink href="/desk/lost-found?view=expired" selected={view === 'expired'}>
            Expired, to dispose
          </ChipLink>
        </ChipRow>
      </nav>

      {failure ? (
        <ErrorState message={apiErrorMessage(failure)} retryHref="/desk/lost-found" />
      ) : view === 'claims' ? (
        claims.length === 0 ? (
          <EmptyState
            title="No open claims"
            body="Claims that passed the verification questions wait here for an ID check."
          />
        ) : (
          <ul className="space-y-2">
            {claims.map((claim) => {
              const claimStatus = CLAIM_STATUS[claim.status];
              return (
                <Card as="li" key={claim.ref} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-label">
                      <NavLink
                        href={`/desk/lost-found/${claim.foundItemRef}`}
                        className="text-primary hover:underline"
                      >
                        {claim.foundItemTitle}
                      </NavLink>
                      <span className="ml-2 font-mono text-caption text-muted">{claim.ref}</span>
                    </p>
                    <p className="text-body-sm text-muted">
                      {claim.claimantName} · pickup {formatDateTime(claim.pickupAt)}
                      {claim.contactPhone ? ` · ${claim.contactPhone}` : ''}
                    </p>
                  </div>
                  <StatusBadge tone={claimStatus.tone} label={claimStatus.label} />
                  <ClaimActions claim={claim} />
                </Card>
              );
            })}
          </ul>
        )
      ) : (
        <div className="space-y-3">
          {view === 'items' ? (
            <>
              <form action="/desk/lost-found" className="flex gap-2" role="search">
                {kind ? <input type="hidden" name="kind" value={kind} /> : null}
                {status ? <input type="hidden" name="status" value={status} /> : null}
                <Input
                  name="q"
                  defaultValue={q}
                  placeholder="Search title or reference"
                  aria-label="Search title or reference"
                />
                <button type="submit" className={buttonClass('secondary', 'md')}>
                  <Search aria-hidden className="size-5" />
                  Search
                </button>
              </form>
              <ChipRow label="Kind">
                <ChipLink href={filterHref({ kind: undefined })} selected={!kind}>
                  All
                </ChipLink>
                <ChipLink href={filterHref({ kind: 'FOUND' })} selected={kind === 'FOUND'}>
                  Found
                </ChipLink>
                <ChipLink href={filterHref({ kind: 'LOST' })} selected={kind === 'LOST'}>
                  Lost reports
                </ChipLink>
              </ChipRow>
              <ChipRow label="Status">
                <ChipLink href={filterHref({ status: undefined })} selected={!status}>
                  Any status
                </ChipLink>
                {(
                  ['AWAITING_DROPOFF', 'OPEN', 'MATCHED', 'CLAIM_PENDING', 'RETURNED'] as const
                ).map((value) => (
                  <ChipLink
                    key={value}
                    href={filterHref({ status: value })}
                    selected={status === value}
                  >
                    {ITEM_STATUS[value].label}
                  </ChipLink>
                ))}
              </ChipRow>
            </>
          ) : null}
          <StaffItemList
            rows={rows}
            hrefBase="/desk/lost-found"
            emptyBody={
              view === 'expired'
                ? 'No expired found items are waiting for disposal.'
                : 'No items match. Log a found item, or wait for visitors to report one.'
            }
          />
        </div>
      )}
    </StaffPage>
  );
}
