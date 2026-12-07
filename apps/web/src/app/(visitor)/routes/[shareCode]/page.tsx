import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getViewer } from '@/lib/session';
import { getSharedTourRouteServer } from '@/lib/tour-planner-server';
import { SharedRouteView } from '@/components/planner/shared-route-view';

export const metadata: Metadata = {
  title: 'Shared Tour Route | Coastline',
};

export default async function SharedRoutePage({
  params,
}: {
  params: Promise<{ shareCode: string }>;
}) {
  const { shareCode } = await params;
  const viewer = await getViewer();

  const route = await getSharedTourRouteServer(shareCode, viewer.userId).catch(() => null);
  if (!route) {
    notFound();
  }

  return <SharedRouteView route={route} />;
}
