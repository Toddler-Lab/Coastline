import { NavLink } from '@/components/ui/progress-line';
import { notFound } from 'next/navigation';
import { ArrowLeft } from '@/components/ui/icons';
import { ErrorState } from '@/components/ui/feedback-states';
import { StaffPage } from '@/components/workspace/staff-page-shell';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { loadStaffComplaint } from '@/lib/complaints-server';
import { COMPLAINT_CATEGORY_LABEL, type StaffBase } from '@/lib/complaints';
import { ComplaintStaffDetail } from './staff-views';

/** Desk and admin complaint detail. Outside the desk's scope the API answers 404. */
export async function StaffComplaintPage({
  base,
  reference,
}: {
  base: StaffBase;
  reference: string;
}) {
  const viewer = await getViewer();
  let complaint;
  try {
    complaint = await loadStaffComplaint(viewer.userId, base, reference);
  } catch (error) {
    return (
      <StaffPage title="Complaint">
        <ErrorState message={apiErrorMessage(error)} retryHref={`${base}/${reference}`} />
      </StaffPage>
    );
  }
  if (!complaint) notFound();

  return (
    <StaffPage
      title={COMPLAINT_CATEGORY_LABEL[complaint.category]}
      description={<span className="font-mono">{complaint.ref}</span>}
      actions={
        <NavLink href={base} className="inline-flex h-11 items-center gap-1 text-label text-primary">
          <ArrowLeft aria-hidden className="size-5" />
          All complaints
        </NavLink>
      }
    >
      <ComplaintStaffDetail complaint={complaint} base={base} />
    </StaffPage>
  );
}
