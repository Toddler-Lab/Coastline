import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type {
  FoundItemDetailDto,
  LostFoundClaimDto,
  LostFoundOwnItemDto,
} from '@coastline/api-contracts';
import { Lock, MapPin, PackageSearch } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { Card, DetailRows } from '@/components/ui/display';
import { EmptyState, ErrorState, Notice } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { ClaimForm } from '@/components/lost-found/claim-form';
import { LostItemCard } from '@/components/lost-found/lost-item-card';
import { CancelClaimButton, OwnerReportActions } from '@/components/lost-found/owner-actions';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { loadLostFoundDetail, loadMyLostFound } from '@/lib/lost-found-server';
import { formatDateKey, formatDateTime } from '@/lib/format';
import { CATEGORY_LABEL, CLAIM_STATUS, ITEM_STATUS, MATCH_STATUS } from '@/lib/lost-found';

export const metadata: Metadata = { title: 'Lost and found item' };

type Params = { ref: string };

function placeLabel(item: { spot: { name: string } | null; destination: { name: string } }) {
  return item.spot ? `${item.spot.name}, ${item.destination.name}` : item.destination.name;
}

export default async function LostFoundItemPage({ params }: { params: Promise<Params> }) {
  const { ref } = await params;
  const viewer = await getViewer();
  let detail;
  try {
    detail = await loadLostFoundDetail(ref, viewer.userId);
  } catch (error) {
    return (
      <div className="page max-w-2xl">
        <PageHeader title="Lost and found" backHref="/help/lost-found" className="lg:pt-6" />
        <ErrorState message={apiErrorMessage(error)} retryHref={`/help/lost-found/${ref}`} />
      </div>
    );
  }
  if (!detail) notFound();

  return (
    <div className="page max-w-2xl pb-24">
      <PageHeader
        title={detail.item.title}
        subtitle={<span className="font-mono">{detail.item.ref}</span>}
        backHref="/help/lost-found"
        backLabel="Back to Lost and found"
        className="lg:pt-6"
      />
      {detail.view === 'owner' ? (
        <OwnerView item={detail.item} />
      ) : (
        <PublicView item={detail.item} userId={viewer.userId} />
      )}
    </div>
  );
}

function OwnerView({ item }: { item: LostFoundOwnItemDto }) {
  const status = ITEM_STATUS[item.status];
  const canClose =
    item.kind === 'LOST'
      ? ['OPEN', 'MATCHED', 'EXPIRED'].includes(item.status)
      : item.status === 'AWAITING_DROPOFF';
  const canRenew = item.kind === 'LOST' && ['OPEN', 'MATCHED', 'EXPIRED'].includes(item.status);
  return (
    <div className="space-y-6">
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={status.tone} label={status.label} />
          <span className="text-body-sm text-muted">
            {item.kind === 'LOST' ? 'Your lost report' : 'Your found report'}
          </span>
        </div>
        <p className="text-body">{item.publicDescription}</p>
        <DetailRows
          rows={[
            { label: 'Category', value: CATEGORY_LABEL[item.category] },
            { label: 'Where', value: placeLabel(item) },
            {
              label: item.kind === 'LOST' ? 'Lost' : 'Found',
              value: `${formatDateTime(item.occurredFrom)} – ${formatDateTime(item.occurredTo)}`,
            },
            { label: 'Open until', value: formatDateTime(item.expiresAt) },
          ]}
        />
        <p className="flex items-start gap-2 text-body-sm text-muted">
          <Lock aria-hidden className="mt-0.5 size-4 flex-none" />
          Private details, photos and your phone number are kept with the desk and not shown here.
        </p>
        <OwnerReportActions reference={item.ref} canClose={canClose} canRenew={canRenew} />
      </Card>

      {item.kind === 'FOUND' && item.status === 'AWAITING_DROPOFF' ? (
        <Notice tone="warn" title="Hand the item to the desk">
          Take it to the {item.desk} and quote <span className="font-mono">{item.ref}</span>. It is
          listed for the owner once the desk receives it.
        </Notice>
      ) : null}
      {item.status === 'EXPIRED' && item.kind === 'LOST' ? (
        <Notice tone="info" title="This report has expired">
          Keep it open if you are still looking; it will be matched against new found items again.
        </Notice>
      ) : null}

      {item.kind === 'LOST' ? (
        <section aria-labelledby="matches-title" className="space-y-3">
          <h2 id="matches-title" className="text-title">
            Possible matches
          </h2>
          {item.matches.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No matches yet"
              body="When a desk or business logs a similar item nearby, it appears here. Also check the found items board."
              action={{ label: 'Browse found items', href: '/help/lost-found' }}
            />
          ) : (
            <ul className="space-y-3">
              {item.matches.map((match) => (
                <li key={match.id} className="space-y-1">
                  <StatusBadge
                    tone={MATCH_STATUS[match.status].tone}
                    label={MATCH_STATUS[match.status].label}
                  />
                  <LostItemCard item={match.item} />
                </li>
              ))}
            </ul>
          )}
          {item.matches.length > 0 ? (
            <p className="text-body-sm text-muted">
              Open a match and choose “This might be mine” to claim it.
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function ClaimStatusCard({ claim, desk }: { claim: LostFoundClaimDto; desk: string }) {
  const status = CLAIM_STATUS[claim.status];
  const open = claim.status === 'SUBMITTED' || claim.status === 'VERIFIED';
  return (
    <Card className="space-y-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-title-sm">Your claim</h2>
        <StatusBadge tone={status.tone} label={status.label} />
        <span className="font-mono text-caption text-muted">{claim.ref}</span>
      </div>
      {open ? (
        <p className="text-body-sm">
          Collect at the {desk} on <strong>{formatDateTime(claim.pickupAt)}</strong>. Bring photo
          ID; staff check it in person.
        </p>
      ) : null}
      {claim.status === 'REJECTED' && claim.rejectReason ? (
        <p className="text-body-sm text-muted">Reason: {claim.rejectReason}</p>
      ) : null}
      {claim.status === 'HANDED_OVER' && claim.handedOverAt ? (
        <p className="text-body-sm text-muted">Collected {formatDateTime(claim.handedOverAt)}.</p>
      ) : null}
      {open ? <CancelClaimButton reference={claim.ref} /> : null}
    </Card>
  );
}

async function PublicView({ item, userId }: { item: FoundItemDetailDto; userId: string }) {
  const viewer = item.viewer;
  const mine = viewer?.canClaim ? await loadMyLostFound(userId).catch(() => null) : null;
  const ownLostReports =
    mine?.items
      .filter(
        (row) =>
          row.kind === 'LOST' &&
          (row.status === 'OPEN' || row.status === 'MATCHED') &&
          row.destination.slug === item.destination.slug,
      )
      .map((row) => ({ ref: row.ref, title: row.title })) ?? [];
  const status = ITEM_STATUS[item.status];

  return (
    <div className="space-y-6">
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={status.tone} label={status.label} />
          <span className="text-body-sm text-muted">{CATEGORY_LABEL[item.category]}</span>
        </div>
        <p className="text-body">{item.publicDescription}</p>
        <DetailRows
          rows={[
            { label: 'Found at', value: placeLabel(item) },
            { label: 'Found on', value: formatDateKey(item.foundOn) },
            { label: 'Collect from', value: item.desk },
          ]}
        />
        <p className="flex items-start gap-2 text-body-sm text-muted">
          <MapPin aria-hidden className="mt-0.5 size-4 flex-none" />
          Distinguishing details and photos stay with the desk, so only the owner can answer the
          questions below.
        </p>
      </Card>

      {viewer?.claim ? <ClaimStatusCard claim={viewer.claim} desk={item.desk} /> : null}

      {viewer?.locked ? (
        <Notice tone="danger" title="Claims locked">
          Too many answers did not match, so you cannot claim this item online. If it is yours,
          visit the {item.desk} in person.
        </Notice>
      ) : viewer?.canClaim ? (
        <section aria-labelledby="claim-title" className="space-y-3">
          <h2 id="claim-title" className="text-title">
            This might be mine
          </h2>
          <ClaimForm item={item} ownLostReports={ownLostReports} />
        </section>
      ) : !viewer ? (
        <Notice tone="info" title="Sign in to claim">
          Choose an account to answer the verification questions and book a collection time.
        </Notice>
      ) : item.questions.length === 0 ? (
        <Notice tone="info" title="Not open to claims yet">
          The desk has not set verification questions for this item yet. Check back soon.
        </Notice>
      ) : null}
    </div>
  );
}
