import type { Metadata } from 'next';
import { getViewer } from '@/lib/session';
import { WorkspaceShell } from '@/components/workspace/workspace-shell';
import { WorkspaceDenied } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: { default: 'Desk', template: '%s · Desk · Coastline' } };

/** Spot desk: accessible to DESK staff (scoped to assigned destinations) and platform ADMINs. */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const role = viewer.user?.role;
  if (role !== 'DESK' && role !== 'ADMIN') return <WorkspaceDenied workspace="desk" />;
  return <WorkspaceShell workspace="desk">{children}</WorkspaceShell>;
}
