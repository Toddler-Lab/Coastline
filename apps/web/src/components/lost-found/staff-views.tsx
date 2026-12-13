import { NavLink } from '@/components/ui/progress-line';
import type { LostFoundStaffItemDto, LostFoundStaffRowDto } from '@coastline/api-contracts';
import { Lock, PackageOpen, PackageSearch } from '@/components/ui/icons';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card, DetailRows } from '@/components/ui/display';
import { EmptyState } from '@/components/ui/feedback-states';
import { formatDateTime } from '@/lib/format';
import {
  CATEGORY_LABEL,
  CLAIM_STATUS,
  DISPOSAL_LABEL,
  ITEM_STATUS,
  MATCH_STATUS,
} from '@/lib/lost-found';
import { ClaimActions, DisposeForm, MatchButtons, ReceiveForm } from './staff-actions';

function place(row: { spot: { name: string } | null; destination: { name: string } }) {
  return row.spot ? `${row.spot.name}, ${row.destination.name}` : row.destination.name;
}

/** Dense list of items for desk, provider and admin. */
export function StaffItemList({
  rows,
  hrefBase,
  emptyBody,
}: {
  rows: LostFoundStaffRowDto[];
  hrefBase: string | null;
  emptyBody: string;
}) {
  if (rows.length === 0) {
    return <EmptyState icon={PackageOpen} title="Nothing here" body={emptyBody} />;
  }
  return (
    <ul className="divide-y divide-line rounded-md border border-line bg-surface">
      {rows.map((row) => {
        const status = ITEM_STATUS[row.status];
        const Icon = row.kind === 'LOST' ? PackageSearch : PackageOpen;
        return (
          <li
            key={row.ref}
            className="relative flex items-center gap-3 px-4 py-3 hover:bg-surface-alt"
          >
            <Icon aria-hidden className="size-6 flex-none text-primary" />
            <div className="min-w-0 flex-1">
              <p className="text-label">
                {hrefBase ? (
                  <NavLink href={`${hrefBase}/${row.ref}`} className="after:absolute after:inset-0">
                    {row.title}
                  </NavLink>
                ) : (
                  row.title
                )}
                <span className="ml-2 font-mono text-caption text-muted">{row.ref}</span>
              </p>
              <p className="text-body-sm text-muted">
                {row.kind === 'LOST' ? 'Lost' : 'Found'} · {CATEGORY_LABEL[row.category]} ·{' '}
                {place(row)}
                {row.storageLocation ? ` · ${row.storageLocation}` : ''}
              </p>
            </div>
            <div className="flex flex-none flex-wrap items-center justify-end gap-1.5">
              {row.suggestedMatches > 0 ? (
                <Badge tone="primary">
                  {row.suggestedMatches} {row.suggestedMatches === 1 ? 'match' : 'matches'}
                </Badge>
              ) : null}
              {row.openClaims > 0 ? (
                <Badge tone="warn">
                  {row.openClaims} {row.openClaims === 1 ? 'claim' : 'claims'}
                </Badge>
              ) : null}
              <StatusBadge tone={status.tone} label={status.label} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Full staff view of one item, private fields included. `readOnly` is the
 * admin oversight view: no desk actions.
 */
export function StaffItemDetail({
  item,
  readOnly = false,
  hrefBase,
}: {
  item: LostFoundStaffItemDto;
  readOnly?: boolean;
  hrefBase: string;
}) {
  const status = ITEM_STATUS[item.status];
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={status.tone} label={status.label} />
            <Badge>{item.kind === 'LOST' ? 'Lost report' : 'Found item'}</Badge>
            <Badge>{CATEGORY_LABEL[item.category]}</Badge>
          </div>
          <p className="text-body">{item.publicDescription}</p>
          <DetailRows
            rows={[
              { label: 'Where', value: place(item) },
              {
                label: 'Time window',
                value: `${formatDateTime(item.occurredFrom)} – ${formatDateTime(item.occurredTo)}`,
              },
              {
                label: 'Reported by',
                value: item.providerName
                  ? `${item.reportedBy.name} (${item.providerName})`
                  : item.reportedBy.name,
              },
              { label: 'Logged', value: formatDateTime(item.createdAt) },
              ...(item.receivedAt
                ? [{ label: 'Received', value: formatDateTime(item.receivedAt) }]
                : []),
              { label: 'Holding until', value: formatDateTime(item.expiresAt) },
              ...(item.returnedAt
                ? [{ label: 'Returned', value: formatDateTime(item.returnedAt) }]
                : []),
              ...(item.disposal
                ? [
                    {
                      label: 'Disposal',
                      value: `${DISPOSAL_LABEL[item.disposal]}${item.disposalNote ? ` · ${item.disposalNote}` : ''}`,
                    },
                  ]
                : []),
            ]}
          />
        </Card>

        <Card className="space-y-3 border-warn/35 p-4">
          <h2 className="flex items-center gap-2 text-title-sm">
            <Lock aria-hidden className="size-5 text-warn" />
            Private: desk staff and admin only
          </h2>
          <DetailRows
            rows={[
              { label: 'Private details', value: item.privateDetails ?? '—' },
              { label: 'Storage', value: item.storageLocation ?? '—' },
              { label: 'Contact phone', value: item.contactPhone ?? '—' },
            ]}
          />
          {item.questions.length > 0 ? (
            <div>
              <p className="text-label">Verification questions</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-body-sm">
                {item.questions.map((question) => (
                  <li key={question.id}>{question.question}</li>
                ))}
              </ol>
              <p className="mt-1 text-caption text-muted">
                Answers are stored scrambled and cannot be shown.
              </p>
            </div>
          ) : null}
          {item.media.length > 0 ? (
            <ul className="grid grid-cols-4 gap-2">
              {item.media.map((photo) => (
                <li key={photo.id}>
                  <a
                    href={`/lost-found-photo/${photo.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="block"
                  >
                    {/* Private: proxied with the session; the API checks access on every request. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/lost-found-photo/${photo.id}?size=thumb`}
                      alt="Private photo of the item"
                      className="aspect-square w-full rounded-sm border border-line object-cover"
                    />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </Card>

        {!readOnly && item.status === 'AWAITING_DROPOFF' ? (
          <Card className="space-y-3 p-4">
            <h2 className="text-title-sm">Receive from the finder</h2>
            <ReceiveForm reference={item.ref} needsQuestions={item.questions.length === 0} />
          </Card>
        ) : null}
        {!readOnly && item.kind === 'FOUND' && item.status === 'EXPIRED' ? (
          <Card className="space-y-3 p-4">
            <h2 className="text-title-sm">Disposal</h2>
            <DisposeForm reference={item.ref} />
          </Card>
        ) : null}
      </div>

      <div className="space-y-5">
        {item.kind === 'FOUND' ? (
          <section aria-labelledby="claims-title" className="space-y-2">
            <h2 id="claims-title" className="text-title-sm">
              Claims
            </h2>
            {item.claims.length === 0 ? (
              <p className="text-body-sm text-muted">No claims yet.</p>
            ) : (
              <ul className="space-y-2">
                {item.claims.map((claim) => {
                  const claimStatus = CLAIM_STATUS[claim.status];
                  return (
                    <Card as="li" key={claim.ref} className="space-y-2 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-label">{claim.claimantName}</span>
                        <StatusBadge tone={claimStatus.tone} label={claimStatus.label} />
                        <span className="font-mono text-caption text-muted">{claim.ref}</span>
                      </div>
                      <p className="text-body-sm text-muted">
                        Pickup {formatDateTime(claim.pickupAt)}
                        {claim.contactPhone ? ` · ${claim.contactPhone}` : ''}
                        {claim.answersPassed ? ' · answers passed' : ''}
                        {claim.lostItemRef ? ` · lost report ${claim.lostItemRef}` : ''}
                      </p>
                      {claim.rejectReason ? (
                        <p className="text-body-sm text-muted">Reason: {claim.rejectReason}</p>
                      ) : null}
                      {claim.status === 'HANDED_OVER' ? (
                        <p className="text-body-sm text-muted">
                          ID checked · handed over{' '}
                          {claim.handedOverAt ? formatDateTime(claim.handedOverAt) : ''}
                          {claim.handoverNote ? ` · ${claim.handoverNote}` : ''}
                        </p>
                      ) : null}
                      {!readOnly ? <ClaimActions claim={claim} /> : null}
                    </Card>
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}

        <section aria-labelledby="matches-title" className="space-y-2">
          <h2 id="matches-title" className="text-title-sm">
            Matches
          </h2>
          {item.matches.length === 0 ? (
            <p className="text-body-sm text-muted">No suggested matches.</p>
          ) : (
            <ul className="space-y-2">
              {item.matches.map((match) => {
                const matchStatus = MATCH_STATUS[match.status];
                return (
                  <Card as="li" key={match.id} className="space-y-2 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <NavLink
                        href={`${hrefBase}/${match.item.ref}`}
                        className="text-label text-primary hover:underline"
                      >
                        {match.item.title}
                      </NavLink>
                      <span className="font-mono text-caption text-muted">{match.item.ref}</span>
                      <StatusBadge tone={matchStatus.tone} label={matchStatus.label} />
                      <Badge tone="neutral">Score {match.score}</Badge>
                    </div>
                    <p className="text-body-sm text-muted">
                      {match.item.kind === 'LOST' ? 'Lost' : 'Found'} ·{' '}
                      {match.item.spot?.name ?? 'Spot unknown'} ·{' '}
                      {formatDateTime(match.item.occurredFrom)}
                    </p>
                    {!readOnly && match.status === 'SUGGESTED' ? (
                      <MatchButtons matchId={match.id} />
                    ) : null}
                  </Card>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
