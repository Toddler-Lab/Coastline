import { NavLink } from '@/components/ui/progress-line';
import type { ComplaintStaffDto, ComplaintStaffRowDto } from '@coastline/api-contracts';
import { ChevronRight, Flag, Lock } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/display';
import { EmptyState } from '@/components/ui/feedback-states';
import {
  COMPLAINT_CATEGORY_LABEL,
  COMPLAINT_STAFF_STATUS,
  complaintPhotoSrc,
  type StaffBase,
} from '@/lib/complaints';
import { formatDateTime } from '@/lib/format';
import { ComplaintStaffActions } from './staff-actions';
import { StaffTimeline } from './timeline';

/** Desk and admin queue rows. */
export function ComplaintQueue({
  rows,
  hrefBase,
  emptyBody,
}: {
  rows: ComplaintStaffRowDto[];
  hrefBase: StaffBase;
  emptyBody: string;
}) {
  if (rows.length === 0) {
    return <EmptyState icon={Flag} title="No complaints here" body={emptyBody} />;
  }
  return (
    <ul className="space-y-2">
      {rows.map((row) => {
        const status = COMPLAINT_STAFF_STATUS[row.status];
        return (
          <Card
            as="li"
            key={row.ref}
            className="relative flex flex-wrap items-center gap-3 p-4 hover:bg-surface-alt"
          >
            <div className="min-w-0 flex-1">
              <p className="text-label">
                <NavLink href={`${hrefBase}/${row.ref}`} className="after:absolute after:inset-0">
                  {COMPLAINT_CATEGORY_LABEL[row.category]}
                </NavLink>
                <span className="ml-2 font-mono text-caption text-muted">{row.ref}</span>
              </p>
              <p className="line-clamp-2 text-body-sm">{row.summary}</p>
              <p className="text-caption text-muted">
                {row.touristName} · {row.spot?.name ?? row.destination.name} ·{' '}
                {formatDateTime(row.createdAt)}
                {row.bookingRef ? ` · booking ${row.bookingRef}` : ''}
                {row.assignedTo ? ` · assigned to ${row.assignedTo.name}` : ''}
                {row.reopenCount > 0 ? ' · reopened' : ''}
              </p>
            </div>
            {row.overdue ? <StatusBadge tone="danger" label="Overdue" /> : null}
            <StatusBadge tone={status.tone} label={status.label} />
            <ChevronRight aria-hidden className="size-5 flex-none text-muted" />
          </Card>
        );
      })}
    </ul>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-caption text-muted">{label}</dt>
      <dd className="text-body-sm">{children}</dd>
    </div>
  );
}

/** Full staff view of one complaint, with the actions this viewer may take. */
export function ComplaintStaffDetail({
  complaint,
  base,
}: {
  complaint: ComplaintStaffDto;
  base: StaffBase;
}) {
  const status = COMPLAINT_STAFF_STATUS[complaint.status];
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="space-y-6">
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-title-sm">{COMPLAINT_CATEGORY_LABEL[complaint.category]}</h2>
            <StatusBadge tone={status.tone} label={status.label} />
            {complaint.overdue ? (
              <StatusBadge tone="danger" label="Acknowledgement overdue" />
            ) : null}
          </div>
          <p className="whitespace-pre-line text-body">{complaint.description}</p>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Detail label="Visitor">{complaint.touristName}</Detail>
            <Detail label="Where">
              {complaint.spot ? `${complaint.spot.name}, ` : ''}
              {complaint.destination.name}
            </Detail>
            <Detail label="Booking">
              {complaint.bookingRef ? (
                <span className="font-mono">{complaint.bookingRef}</span>
              ) : (
                'Not linked'
              )}
            </Detail>
            <Detail label="Provider">{complaint.providerName ?? 'Not linked'}</Detail>
            <Detail label="Filed">{formatDateTime(complaint.createdAt)}</Detail>
            <Detail label="Acknowledge by">{formatDateTime(complaint.acknowledgeDueAt)}</Detail>
            <Detail label="Assigned to">{complaint.assignedTo?.name ?? 'Nobody'}</Detail>
            {complaint.resolvedAt ? (
              <Detail label="Resolved">{formatDateTime(complaint.resolvedAt)}</Detail>
            ) : null}
          </dl>
          {complaint.media.length > 0 ? (
            <div className="space-y-2">
              <p className="flex items-center gap-1 text-caption text-muted">
                <Lock aria-hidden className="size-3" />
                Private photos
              </p>
              <ul className="flex flex-wrap gap-2">
                {complaint.media.map((media) => (
                  <li key={media.id}>
                    <a href={complaintPhotoSrc(media.id, 'full')} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element -- private, uncached proxy */}
                      <img
                        src={complaintPhotoSrc(media.id)}
                        alt="Complaint photo"
                        className="size-24 rounded-sm object-cover"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
        <section aria-labelledby="history-title" className="space-y-3">
          <h2 id="history-title" className="text-title-sm">
            History
          </h2>
          <StaffTimeline events={complaint.events} />
        </section>
      </div>
      <Card as="section" aria-labelledby="actions-title" className="h-fit space-y-4 p-5">
        <h2 id="actions-title" className="text-title-sm">
          Actions
        </h2>
        <ComplaintStaffActions complaint={complaint} base={base} />
      </Card>
    </div>
  );
}
