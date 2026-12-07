import type { Metadata } from 'next';
import type { PlannerCatalogResponse } from '@coastline/api-contracts';
import { getViewer } from '@/lib/session';
import { getPlannerCatalogServer, getTourPlannerPresetsServer } from '@/lib/tour-planner-server';
import { TourPlannerStudio } from '@/components/planner/tour-planner-studio';

export const metadata: Metadata = {
  title: 'Tour Planner | Coastline',
  description:
    'Select checkpoints from Coastline’s listed tourist spots and dining venues, build your custom road route, and share it with your hired ride.',
};

const EMPTY_CATALOG: PlannerCatalogResponse = {
  destinations: [],
  places: [],
};

export default async function PlannerPage() {
  const viewer = await getViewer();
  const [catalog, presets] = await Promise.all([
    getPlannerCatalogServer(viewer.userId).catch(() => EMPTY_CATALOG),
    getTourPlannerPresetsServer(viewer.userId).catch(() => []),
  ]);
  return <TourPlannerStudio initialCatalog={catalog} presets={presets} />;
}
