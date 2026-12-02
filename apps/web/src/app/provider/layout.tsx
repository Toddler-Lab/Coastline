import type { Metadata } from 'next';
import { getViewer } from '@/lib/session';
import { WorkspaceShell } from '@/components/workspace/workspace-shell';
import { WorkspaceDenied } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = {
  title: { default: 'Provider', template: '%s · Provider · Coastline' },
};

/** Provider portal: accessible to PROVIDER members (OWNER/STAFF) and platform ADMINs. */
export default async function ProviderLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const role = viewer.user?.role;
  if (role !== 'PROVIDER' && role !== 'ADMIN') {
    return <WorkspaceDenied workspace="provider" />;
  }
  return <WorkspaceShell workspace="provider">{children}</WorkspaceShell>;
}
