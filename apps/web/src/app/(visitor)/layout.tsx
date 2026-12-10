import { AppHeader } from '@/components/shell/app-header';
import { ShellProvider } from '@/components/shell/shell-context';
import { BottomBar, OfflineBar } from '@/components/patterns/visitor-nav';
import { SiteFooter } from '@/components/patterns/site-footer';
import { VisitorMainShell } from '@/components/patterns/visitor-main-shell';

/**
 * The one visitor shell (design.md §5.1): AppHeader on every page, the bottom bar on compact
 * screens (or a flow page's action bar in its slot), and the footer.
 */
export default function VisitorLayout({ children }: { children: React.ReactNode }) {
  return (
    <ShellProvider>
      <div className="flex min-h-screen flex-col justify-between bg-bg text-fg">
        <div>
          <OfflineBar />
          <AppHeader />
          <VisitorMainShell>{children}</VisitorMainShell>
        </div>
        <SiteFooter />
        <BottomBar />
      </div>
    </ShellProvider>
  );
}
