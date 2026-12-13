import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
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
import { complaintCategoryLabel, complaintPhotoSrc, complaintStatus } from '@/lib/complaints';
import { formatDateTime } from '@/lib/format';
import { getI18n } from '@/lib/i18n-server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Complaint', 'অভিযোগ') };
}

export default async function ComplaintDetailPage({
  params,
}: {
  params: Promise<{ ref: string }>;
}) {
  const { ref } = await params;
  const viewer = await getViewer();
  const { lang, t } = await getI18n();
  const complaint = await loadMyComplaint(ref, viewer.userId);
  if (!complaint) notFound();
  const status = complaintStatus(complaint.status, lang);

  return (
    <div className="page max-w-3xl pb-24">
      <PageHeader
        title={complaintCategoryLabel(complaint.category, lang)}
        subtitle={<span className="font-mono">{complaint.ref}</span>}
        backHref="/help/complaints"
        backLabel={t('Back to Complaints', 'অভিযোগে ফিরে যান')}
        className="lg:pt-6"
      />
      <div className="space-y-6">
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={status.tone} label={status.label} />
            <span className="text-body-sm text-muted">
              {complaint.spot ? `${complaint.spot.name}, ` : ''}
              {complaint.destination.name} · {formatDateTime(complaint.createdAt, lang)}
            </span>
          </div>
          <p className="whitespace-pre-line text-body">{complaint.description}</p>
          {complaint.bookingRef ? (
            <p className="text-body-sm">
              {t('Booking', 'বুকিং')}{' '}
              <NavLink
                href={`/trips/${encodeURIComponent(complaint.bookingRef)}`}
                className="font-mono text-primary underline"
              >
                {complaint.bookingRef}
              </NavLink>
            </p>
          ) : null}
          {complaint.media.length > 0 ? (
            <div className="space-y-2">
              <p className="flex items-center gap-1 text-caption text-muted">
                <Lock aria-hidden className="size-3" />
                {t(
                  'Your photos, seen only by you, the desk and Coastline operations',
                  'আপনার ছবি, যা শুধু আপনি, ডেস্ক ও কোস্টলাইন অপারেশনস দেখতে পায়',
                )}
              </p>
              <ul className="flex flex-wrap gap-2">
                {complaint.media.map((media) => (
                  <li key={media.id}>
                    {/* Private: proxied with the session; the API checks access on every request. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={complaintPhotoSrc(media.id)}
                      alt={t('Photo attached to your complaint', 'আপনার অভিযোগে যুক্ত ছবি')}
                      className="size-24 rounded-sm border border-line object-cover"
                    />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        {complaint.status === 'OPEN' && (
          <p className="text-body-sm text-muted">
            {lang === 'bn'
              ? 'ডেস্কের উত্তর দেওয়ার লক্ষ্য (ডেস্ক খোলা থাকার সময় অনুযায়ী): '
              : 'Desk acknowledgement target (during desk operating hours): '}
            {formatDateTime(complaint.acknowledgeDueAt, lang)}
          </p>
        )}
        {complaint.status === 'ESCALATED' ? (
          <Notice tone="info" title={status.label}>
            {t(
              'The desk passed your complaint to Coastline operations for a decision. You will see updates here.',
              'সিদ্ধান্তের জন্য ডেস্ক আপনার অভিযোগ কোস্টলাইন অপারেশনসে পাঠিয়েছে। হালনাগাদ এখানে দেখা যাবে।',
            )}
          </Notice>
        ) : null}

        <section aria-labelledby="updates-title" className="space-y-3">
          <h2 id="updates-title" className="text-title-sm">
            {t('Updates', 'হালনাগাদ')}
          </h2>
          <PublicTimeline events={complaint.events} lang={lang} />
        </section>

        {complaint.canReopen && complaint.reopenUntil ? (
          <Card className="p-5">
            <ReopenForm reference={complaint.ref} until={complaint.reopenUntil} />
          </Card>
        ) : complaint.status === 'RESOLVED' && complaint.reopenCount > 0 ? (
          <p className="text-body-sm text-muted">
            {t(
              'This complaint was reopened once already and cannot be reopened again.',
              'এই অভিযোগ একবার আবার খোলা হয়েছে, আর খোলা যাবে না।',
            )}
          </p>
        ) : null}

        <p className="text-body-sm text-muted">
          {t(
            'A refund on a linked booking follows the normal refund process for that booking.',
            'যুক্ত বুকিংয়ের রিফান্ড সেই বুকিংয়ের সাধারণ রিফান্ড প্রক্রিয়া অনুযায়ী হয়।',
          )}
        </p>
      </div>
    </div>
  );
}
