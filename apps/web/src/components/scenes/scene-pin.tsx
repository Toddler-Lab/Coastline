'use client';

import type { DestinationAccent } from '@coastline/api-contracts';
import { cn } from '@/lib/cn';

/**
 * A pin on a 3D scene: a real button (keyboard and screen-reader reachable), rendered into a
 * MapLibre marker element through a portal. The dot takes the place's accent (decoration only).
 */
export function ScenePin({
  label,
  detail,
  selected,
  accent,
  onSelect,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  accent?: DestinationAccent;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      data-accent={accent}
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full py-1.5 pl-2.5 pr-3.5 text-label shadow-2 ring-1 transition-transform duration-[var(--t-fast)] hover:-translate-y-0.5 active:scale-95',
        selected
          ? 'bg-action-bg text-action-fg ring-transparent'
          : 'bg-glass-strong text-ink ring-line',
      )}
    >
      <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-accent ring-2 ring-surface" />
      <span>{label}</span>
      {detail ? (
        <span className={cn('text-caption', selected ? 'opacity-80' : 'text-muted')}>{detail}</span>
      ) : null}
    </button>
  );
}
