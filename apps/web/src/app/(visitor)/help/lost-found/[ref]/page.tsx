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
import { categoryLabel, claimStatus, itemStatus, matchStatus } from '@/lib/lost-found';
import { getI18n } from '@/lib/i18n-server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('Lost and found item', 'হারানো ও প্রাপ্তির জিনিস') };
}

type Params = { ref: string };

function placeLabel(item: { spot: { name: string } | null; destination: { name: string } }) {
  return item.spot ? `${item.spot.name}, ${item.destination.name}` : item.destination.name;
}

export default async function LostFoundItemPage({ params }: { params: Promise<Params> }) {
  const { ref } = await params;
  const viewer = await getViewer();
  const { m, t } = await getI18n();
  let detail;
  try {
    detail = await loadLostFoundDetail(ref, viewer.userId);
  } catch (error) {
    return (
      <div className="page max-w-2xl">
        <PageHeader title={m('help.lostFound')} backHref="/help/lost-found" className="lg:pt-6" />
        <ErrorState
          message={apiErrorMessage(error)}
          retryHref={`/help/lost-found/${ref}`}
          retryLabel={m('common.retry')}
        />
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
        backLabel={t('Back to Lost and found', 'হারানো ও প্রাপ্তিতে ফিরে যান')}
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

async function OwnerView({ item }: { item: LostFoundOwnItemDto }) {
  const { lang, t } = await getI18n();
  const status = itemStatus(item.status, lang);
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
            {item.kind === 'LOST'
              ? t('Your lost report', 'আপনার হারানো জিনিসের রিপোর্ট')
              : t('Your found report', 'আপনার পাওয়া জিনিসের রিপোর্ট')}
          </span>
        </div>
        <p className="text-body">{item.publicDescription}</p>
        <DetailRows
          rows={[
            { label: t('Category', 'ধরন'), value: categoryLabel(item.category, lang) },
            { label: t('Where', 'কোথায়'), value: placeLabel(item) },
            {
              label: item.kind === 'LOST' ? t('Lost', 'হারিয়েছে') : t('Found', 'পাওয়া গেছে'),
              value: `${formatDateTime(item.occurredFrom, lang)} – ${formatDateTime(item.occurredTo, lang)}`,
            },
            { label: t('Open until', 'চালু থাকবে'), value: formatDateTime(item.expiresAt, lang) },
          ]}
        />
        <p className="flex items-start gap-2 text-body-sm text-muted">
          <Lock aria-hidden className="mt-0.5 size-4 flex-none" />
          {t(
            'Private details, photos and your phone number are kept with the desk and not shown here.',
            'গোপন তথ্য, ছবি ও আপনার ফোন নম্বর ডেস্কের কাছে থাকে, এখানে দেখানো হয় না।',
          )}
        </p>
        <OwnerReportActions reference={item.ref} canClose={canClose} canRenew={canRenew} />
      </Card>

      {item.kind === 'FOUND' && item.status === 'AWAITING_DROPOFF' ? (
        <Notice tone="warn" title={t('Hand the item to the desk', 'জিনিসটি ডেস্কে জমা দিন')}>
          {t(`Take it to the ${item.desk} and quote`, `এটি ${item.desk}-এ নিয়ে যান এবং রেফারেন্স`)}{' '}
          <span className="font-mono">{item.ref}</span>
          {t(
            '. It is listed for the owner once the desk receives it.',
            ' বলুন। ডেস্ক গ্রহণ করলে মালিকের জন্য এটি তালিকায় আসবে।',
          )}
        </Notice>
      ) : null}
      {item.status === 'EXPIRED' && item.kind === 'LOST' ? (
        <Notice tone="info" title={t('This report has expired', 'এই রিপোর্টের মেয়াদ শেষ')}>
          {t(
            'Keep it open if you are still looking; it will be matched against new found items again.',
            'এখনো খুঁজলে এটি চালু রাখুন; নতুন পাওয়া জিনিসের সঙ্গে আবার মিলিয়ে দেখা হবে।',
          )}
        </Notice>
      ) : null}

      {item.kind === 'LOST' ? (
        <section aria-labelledby="matches-title" className="space-y-3">
          <h2 id="matches-title" className="text-title">
            {t('Possible matches', 'সম্ভাব্য মিল')}
          </h2>
          {item.matches.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title={t('No matches yet', 'এখনো কোনো মিল নেই')}
              body={t(
                'When a desk or business logs a similar item nearby, it appears here. Also check the found items board.',
                'কাছাকাছি কোনো ডেস্ক বা প্রতিষ্ঠান একই রকম জিনিস তালিকাভুক্ত করলে এখানে দেখা যাবে। পাওয়া জিনিসের বোর্ডও দেখুন।',
              )}
              action={{
                label: t('Browse found items', 'পাওয়া জিনিস দেখুন'),
                href: '/help/lost-found',
              }}
            />
          ) : (
            <ul className="space-y-3">
              {item.matches.map((match) => (
                <li key={match.id} className="space-y-1">
                  <StatusBadge
                    tone={matchStatus(match.status, lang).tone}
                    label={matchStatus(match.status, lang).label}
                  />
                  <LostItemCard item={match.item} lang={lang} />
                </li>
              ))}
            </ul>
          )}
          {item.matches.length > 0 ? (
            <p className="text-body-sm text-muted">
              {t(
                'Open a match and choose “This might be mine” to claim it.',
                'দাবি করতে মিলটি খুলে “এটি হয়তো আমার” বেছে নিন।',
              )}
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

async function ClaimStatusCard({ claim, desk }: { claim: LostFoundClaimDto; desk: string }) {
  const { lang, t } = await getI18n();
  const status = claimStatus(claim.status, lang);
  const open = claim.status === 'SUBMITTED' || claim.status === 'VERIFIED';
  return (
    <Card className="space-y-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-title-sm">{t('Your claim', 'আপনার দাবি')}</h2>
        <StatusBadge tone={status.tone} label={status.label} />
        <span className="font-mono text-caption text-muted">{claim.ref}</span>
      </div>
      {open ? (
        <p className="text-body-sm">
          {t(`Collect at the ${desk} on`, `${desk} থেকে সংগ্রহ করুন:`)}{' '}
          <strong>{formatDateTime(claim.pickupAt, lang)}</strong>
          {t(
            '. Bring photo ID; staff check it in person.',
            '। ছবিযুক্ত পরিচয়পত্র আনুন; কর্মীরা সরাসরি দেখবেন।',
          )}
        </p>
      ) : null}
      {claim.status === 'REJECTED' && claim.rejectReason ? (
        <p className="text-body-sm text-muted">
          {t('Reason', 'কারণ')}: {claim.rejectReason}
        </p>
      ) : null}
      {claim.status === 'HANDED_OVER' && claim.handedOverAt ? (
        <p className="text-body-sm text-muted">
          {t('Collected', 'সংগ্রহ করা হয়েছে')} {formatDateTime(claim.handedOverAt, lang)}.
        </p>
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
  const { lang, t } = await getI18n();
  const status = itemStatus(item.status, lang);

  return (
    <div className="space-y-6">
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={status.tone} label={status.label} />
          <span className="text-body-sm text-muted">{categoryLabel(item.category, lang)}</span>
        </div>
        <p className="text-body">{item.publicDescription}</p>
        <DetailRows
          rows={[
            { label: t('Found at', 'যেখানে পাওয়া গেছে'), value: placeLabel(item) },
            { label: t('Found on', 'যেদিন পাওয়া গেছে'), value: formatDateKey(item.foundOn, lang) },
            { label: t('Collect from', 'যেখান থেকে নেবেন'), value: item.desk },
          ]}
        />
        <p className="flex items-start gap-2 text-body-sm text-muted">
          <MapPin aria-hidden className="mt-0.5 size-4 flex-none" />
          {t(
            'Distinguishing details and photos stay with the desk, so only the owner can answer the questions below.',
            'শনাক্তকারী তথ্য ও ছবি ডেস্কের কাছে থাকে, তাই শুধু মালিকই নিচের প্রশ্নের উত্তর দিতে পারবেন।',
          )}
        </p>
      </Card>

      {viewer?.claim ? <ClaimStatusCard claim={viewer.claim} desk={item.desk} /> : null}

      {viewer?.locked ? (
        <Notice tone="danger" title={t('Claims locked', 'দাবি বন্ধ')}>
          {t(
            `Too many answers did not match, so you cannot claim this item online. If it is yours, visit the ${item.desk} in person.`,
            `অনেকগুলো উত্তর মেলেনি, তাই অনলাইনে এই জিনিস দাবি করা যাবে না। জিনিসটি আপনার হলে সরাসরি ${item.desk}-এ আসুন।`,
          )}
        </Notice>
      ) : viewer?.canClaim ? (
        <section aria-labelledby="claim-title" className="space-y-3">
          <h2 id="claim-title" className="text-title">
            {t('This might be mine', 'এটি হয়তো আমার')}
          </h2>
          <ClaimForm item={item} ownLostReports={ownLostReports} />
        </section>
      ) : !viewer ? (
        <Notice tone="info" title={t('Sign in to claim', 'দাবি করতে সাইন ইন করুন')}>
          {t(
            'Choose an account to answer the verification questions and book a collection time.',
            'যাচাইয়ের প্রশ্নের উত্তর দিতে ও সংগ্রহের সময় বুক করতে একটি অ্যাকাউন্ট বেছে নিন।',
          )}
        </Notice>
      ) : item.questions.length === 0 ? (
        <Notice tone="info" title={t('Not open to claims yet', 'এখনো দাবি নেওয়া হচ্ছে না')}>
          {t(
            'The desk has not set verification questions for this item yet. Check back soon.',
            'ডেস্ক এখনো এই জিনিসের যাচাইয়ের প্রশ্ন ঠিক করেনি। কিছুক্ষণ পরে আবার দেখুন।',
          )}
        </Notice>
      ) : null}
    </div>
  );
}
