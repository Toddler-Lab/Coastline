import { AppHeader } from '@/components/shell/app-header';
import { ShellProvider } from '@/components/shell/shell-context';
import { BottomBar, OfflineBar } from '@/components/patterns/visitor-nav';
import { SiteFooter } from '@/components/patterns/site-footer';
import { VisitorMainShell } from '@/components/patterns/visitor-main-shell';
import { loadDestinations } from '@/lib/places-server';
import { getViewer } from '@/lib/session';

/**
 * The one visitor shell (design.md §5.1): AppHeader on every page, the bottom bar on compact
 * screens (or a flow page's action bar in its slot), and the footer.
 */
export default async function VisitorLayout({ children }: { children: React.ReactNode }) {
  // Cached per request; the footer lists destinations from data (build checklist 44.6).
  const viewer = await getViewer();
  const { destinations } = await loadDestinations(viewer.userId);
  return (
    <ShellProvider>
      <div className="flex min-h-screen flex-col justify-between bg-bg text-fg">
        <div>
          <OfflineBar />
          <AppHeader />
          <VisitorMainShell>{children}</VisitorMainShell>
        </div>
        <SiteFooter
          destinations={destinations.map(({ slug, name, nameBn }) => ({ slug, name, nameBn }))}
        />
        <BottomBar />
      </div>
    </ShellProvider>
  );
}
