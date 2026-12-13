import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { Flag, Plus, Siren } from '@/components/ui/icons';
import { buttonClass } from '@/components/ui/button';
import { ErrorState, Notice } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { ComplaintList } from '@/components/complaints/complaint-list';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { loadMyComplaints } from '@/lib/complaints-server';
import { getI18n } from '@/lib/i18n-server';
import { translate } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'complaints.title') };
}

/** `/help/complaints`: the visitor's complaints and a way to report a new problem. */
export default async function ComplaintsPage() {
  const viewer = await getViewer();
  const { lang, m, t } = await getI18n();
  let rows = null;
  let failure: unknown = null;
  try {
    rows = await loadMyComplaints(viewer.userId);
  } catch (error) {
    failure = error;
  }

  return (
    <div className="page max-w-3xl pb-24">
      <PageHeader
        title={m('complaints.title')}
        backHref="/help"
        backLabel={m('common.backToHelp')}
        className="lg:pt-6"
        actions={
          <NavLink pendingStyle="button" href="/help/complaints/new" className={buttonClass('primary', 'md')}>
            <Plus aria-hidden className="size-5" />
            {m('complaints.new')}
          </NavLink>
        }
      />
      <div className="space-y-6">
        <Notice tone="warn" icon={Siren} title={t('In danger right now?', 'এখনই বিপদে আছেন?')}>
          {t(
            'Call 999. Coastline does not dispatch police or rescue.',
            '৯৯৯-এ কল করুন। কোস্টলাইন পুলিশ বা উদ্ধারকারী পাঠায় না।',
          )}{' '}
          <NavLink href="/help/emergency" className="font-semibold text-fg underline">
            {t('Emergency information', 'জরুরি তথ্য')}
          </NavLink>
        </Notice>
        <p className="flex items-start gap-2 text-body-sm text-muted">
          <Flag aria-hidden className="mt-0.5 size-4 flex-none" />
          {t(
            'The Coastline desk at the destination reads every complaint, follows up with the provider and tells you what was done.',
            'গন্তব্যের কোস্টলাইন ডেস্ক প্রতিটি অভিযোগ পড়ে, সেবাদাতার সঙ্গে কথা বলে এবং কী করা হলো আপনাকে জানায়।',
          )}
        </p>
        {failure || !rows ? (
          <ErrorState
            message={apiErrorMessage(failure)}
            retryHref="/help/complaints"
            retryLabel={m('common.retry')}
          />
        ) : (
          <ComplaintList rows={rows} lang={lang} />
        )}
      </div>
    </div>
  );
}
