'use client';
import { NavLink } from '@/components/ui/progress-line';

import type { SharedTourRouteSummaryDto } from '@coastline/api-contracts';
import { ExternalLink, Navigation, Route } from 'lucide-react';

export function AttachedRouteBadge({ route }: { route: SharedTourRouteSummaryDto }) {
  return (
    <div className="mt-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
          <Route className="size-3.5" />
          Planned Route ({route.shareCode}) · {route.checkpoints.length} checkpoint
          {route.checkpoints.length === 1 ? '' : 's'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <NavLink
            href={`/routes/${route.shareCode}`}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 font-medium text-fg hover:border-primary/50"
          >
            <ExternalLink className="size-3" />
            View Route Map
          </NavLink>
          <a
            href={route.externalNavigationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 font-semibold text-on-primary hover:opacity-90"
          >
            <Navigation className="size-3" />
            Open in Google Maps
          </a>
        </div>
      </div>

      {route.checkpoints.length > 0 ? (
        <p className="mt-1.5 text-muted">
          Stops: {route.checkpoints.map((cp, i) => `${i + 1}. ${cp.name}`).join(' → ')}
        </p>
      ) : null}
    </div>
  );
}
