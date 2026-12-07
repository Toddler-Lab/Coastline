'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { PageEntrance } from '@/components/motion/primitives';

export function VisitorMainShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Hero pages have a full-bleed stage with fixed video/photo backdrop at the top.
  const hasHero =
    pathname === '/' || /^\/d\/[^/]+$/.test(pathname) || /^\/d\/[^/]+\/s\/[^/]+$/.test(pathname);

  return (
    <main
      id="main"
      className={cn(
        'min-h-[70dvh] w-full',
        hasHero ? 'pt-0' : 'pt-24 md:pt-28 coastal-mesh',
        'pb-8 lg:pb-12',
      )}
    >
      <PageEntrance>{children}</PageEntrance>
    </main>
  );
}
