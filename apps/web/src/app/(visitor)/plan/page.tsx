import type { Metadata } from 'next';
import type { PlannerCatalogResponse } from '@coastline/api-contracts';
import { Suspense } from 'react';
import { getViewer } from '@/lib/session';
import { getPlannerCatalogServer } from '@/lib/tour-planner-server';
import { TourPlannerStudio } from '@/components/planner/tour-planner-studio';

export const metadata: Metadata = {
  title: 'Tour Planner | Coastline',
  description:
    'Select checkpoints from Coastline’s listed tourist spots and dining venues, build your custom road route, and share it with your hired ride. Ask the Nautix guide about your route.',
};

const EMPTY_CATALOG: PlannerCatalogResponse = {
  destinations: [],
  places: [],
};

export default async function PlannerPage() {
  const viewer = await getViewer();
  const catalog = await getPlannerCatalogServer(viewer.userId).catch(() => EMPTY_CATALOG);
  return (
    <Suspense fallback={null}>
      <TourPlannerStudio initialCatalog={catalog} isSignedIn={Boolean(viewer.user)} />
    </Suspense>
  );
}
