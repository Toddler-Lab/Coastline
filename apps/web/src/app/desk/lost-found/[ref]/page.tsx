import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from '@/components/ui/icons';
import { ErrorState } from '@/components/ui/feedback-states';
import { StaffPage } from '@/components/workspace/staff-page-shell';
import { StaffItemDetail } from '@/components/lost-found/staff-views';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { loadStaffItem } from '@/lib/lost-found-server';

export const metadata: Metadata = { title: 'Lost and found item' };

export default async function DeskLostFoundItemPage({
  params,
}: {
  params: Promise<{ ref: string }>;
}) {
  const { ref } = await params;
  const viewer = await getViewer();
  let item;
  try {
    item = await loadStaffItem(viewer.userId, '/desk/lost-found', ref);
  } catch (error) {
    return (
      <StaffPage title="Lost and found">
        <ErrorState message={apiErrorMessage(error)} retryHref={`/desk/lost-found/${ref}`} />
      </StaffPage>
    );
  }
  if (!item) notFound();

  return (
    <StaffPage
      title={item.title}
      description={<span className="font-mono">{item.ref}</span>}
      actions={
        <NavLink
          href="/desk/lost-found"
          className="inline-flex h-11 items-center gap-1 text-label text-primary"
        >
          <ArrowLeft aria-hidden className="size-5" />
          All items
        </NavLink>
      }
    >
      <StaffItemDetail item={item} hrefBase="/desk/lost-found" />
    </StaffPage>
  );
}
