import { LandingNav } from '@/components/landing/landing-nav';
import { BottomBar, OfflineBar } from '@/components/patterns/visitor-nav';
import { HelpButton } from '@/components/patterns/help-drawer';
import { SiteFooter } from '@/components/patterns/site-footer';
import { VisitorMainShell } from '@/components/patterns/visitor-main-shell';
import { HubNavigationProvider } from '@/components/patterns/hub-navigation';

/**
 * Visitor shell: 2026 floating glass navigation across all pages,
 * unified typography, responsive footer, and bottom bar on mobile.
 */
export default function VisitorLayout({ children }: { children: React.ReactNode }) {
  return (
    <HubNavigationProvider>
      <div className="drone-landing-scope min-h-screen bg-bg text-fg flex flex-col justify-between">
        <div>
          <OfflineBar />
          <LandingNav />
          <VisitorMainShell>{children}</VisitorMainShell>
        </div>
        <SiteFooter />
        <BottomBar />
        <HelpButton />
      </div>
    </HubNavigationProvider>
  );
}
