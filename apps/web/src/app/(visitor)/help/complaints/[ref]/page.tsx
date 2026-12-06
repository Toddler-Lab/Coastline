import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Lock } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/display';
import { Notice } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { PublicTimeline } from '@/components/complaints/timeline';
import { ReopenForm } from '@/components/complaints/reopen-form';
import { getViewer } from '@/lib/session';
import { loadMyComplaint } from '@/lib/complaints-server';
import { COMPLAINT_CATEGORY_LABEL, COMPLAINT_STATUS, complaintPhotoSrc } from '@/lib/complaints';
import { formatDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Complaint' };

export default async function ComplaintDetailPage({
  params,
}: {
  params: Promise<{ ref: string }>;
}) {
  const { ref } = await params;
  const viewer = await getViewer();
  const complaint = await loadMyComplaint(ref, viewer.userId);
  if (!complaint) notFound();
  const status = COMPLAINT_STATUS[complaint.status];

  return (
    <div className="page max-w-3xl pb-24">
      <PageHeader
        title={COMPLAINT_CATEGORY_LABEL[complaint.category]}
        subtitle={<span className="font-mono">{complaint.ref}</span>}
        backHref="/help/complaints"
        backLabel="Back to Complaints"
        className="lg:pt-6"
      />
      <div className="space-y-6">
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={status.tone} label={status.label} />
            <span className="text-body-sm text-muted">
              {complaint.spot ? `${complaint.spot.name}, ` : ''}
              {complaint.destination.name} · {formatDateTime(complaint.createdAt)}
            </span>
          </div>
          <p className="whitespace-pre-line text-body">{complaint.description}</p>
          {complaint.bookingRef ? (
            <p className="text-body-sm">
              Booking{' '}
              <Link
                href={`/trips/${encodeURIComponent(complaint.bookingRef)}`}
                className="font-mono text-primary underline"
              >
                {complaint.bookingRef}
              </Link>
            </p>
          ) : null}
          {complaint.media.length > 0 ? (
            <div className="space-y-2">
              <p className="flex items-center gap-1 text-caption text-muted">
                <Lock aria-hidden className="size-3" />
                Your photos, seen only by you, the desk and Coastline operations
              </p>
              <ul className="flex flex-wrap gap-2">
                {complaint.media.map((media) => (
                  <li key={media.id}>
                    {/* Private: proxied with the session; the API checks access on every request. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={complaintPhotoSrc(media.id)}
                      alt="Photo attached to your complaint"
                      className="size-24 rounded-sm border border-line object-cover"
                    />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        {complaint.status === 'ESCALATED' ? (
          <Notice tone="info" title="With Coastline operations">
            The desk passed your complaint to Coastline operations for a decision. You will see
            updates here.
          </Notice>
        ) : null}

        <section aria-labelledby="updates-title" className="space-y-3">
          <h2 id="updates-title" className="text-title-sm">
            Updates
          </h2>
          <PublicTimeline events={complaint.events} />
        </section>

        {complaint.canReopen && complaint.reopenUntil ? (
          <Card className="p-5">
            <ReopenForm reference={complaint.ref} until={complaint.reopenUntil} />
          </Card>
        ) : complaint.status === 'RESOLVED' && complaint.reopenCount > 0 ? (
          <p className="text-body-sm text-muted">
            This complaint was reopened once already and cannot be reopened again.
          </p>
        ) : null}

        <p className="text-body-sm text-muted">
          A refund on a linked booking follows the normal refund process for that booking.
        </p>
      </div>
    </div>
  );
}
