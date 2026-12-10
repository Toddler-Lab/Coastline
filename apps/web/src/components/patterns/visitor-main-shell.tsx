import React from 'react';
import { cn } from '@/lib/cn';
import { PageEntrance } from '@/components/motion/primitives';

/**
 * Page frame (build checklist 43.4): the main area always starts below the fixed top bar, so
 * errors and empty states never render under it. A hero that runs under the translucent header
 * opts in with `underHeader` and supplies its own spacing.
 */
export function VisitorMainShell({ children }: { children: React.ReactNode }) {
  return (
    <main
      id="main"
      className={cn('min-h-[70dvh] w-full bg-bg pb-8 pt-[calc(var(--topbar-h)+32px)] lg:pb-12')}
    >
      <PageEntrance>{children}</PageEntrance>
    </main>
  );
}

/** Pulls a full-bleed hero up under the floating top bar (top bar sits 12 px from the edge). */
export const UNDER_HEADER = '-mt-[calc(var(--topbar-h)+20px)]';
