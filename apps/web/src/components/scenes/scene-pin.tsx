'use client';

import type { DestinationAccent } from '@coastline/api-contracts';
import { cn } from '@/lib/cn';
import { PIN_DOT_INSET, PIN_HEIGHT } from './pin-sides';

/**
 * A pin on a 3D scene: a real button (keyboard and screen-reader reachable), rendered into a
 * MapLibre marker element through a portal. The dot takes the place's accent (decoration only).
 */
export function ScenePin({
  label,
  detail,
  selected,
  accent,
  side = 'right',
  compact = false,
  onSelect,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  accent?: DestinationAccent;
  /** The side the label runs to from the dot, which marks the place. */
  side?: 'left' | 'right';
  /**
   * A 44 px dot target centred on the place, with the name kept as accessible text. Used on narrow
   * screens, where the destination chips show the names, and for a pin whose label would cover a
   * neighbour's; the chosen pin still shows its label.
   */
  compact?: boolean;
  onSelect: () => void;
}) {
  if (compact && !selected) {
    return (
      <button
        type="button"
        data-pin="dot"
        data-accent={accent}
        aria-pressed={false}
        onClick={onSelect}
        style={{ position: 'absolute', top: -PIN_HEIGHT / 2, left: -PIN_HEIGHT / 2 }}
        className="grid size-11 place-items-center rounded-full transition-transform duration-[var(--t-fast)] active:scale-95"
      >
        <span
          aria-hidden
          className="size-4 rounded-full bg-accent shadow-2 ring-[3px] ring-surface"
        />
        <span className="sr-only">
          {label}
          {detail ? ` ${detail}` : ''}
        </span>
      </button>
    );
  }
  return (
    <button
      type="button"
      data-pin="label"
      data-accent={accent}
      aria-pressed={selected}
      onClick={onSelect}
      // Placed so the dot's centre is on the marker point and the label runs to `side`.
      style={{
        position: 'absolute',
        top: -PIN_HEIGHT / 2,
        [side === 'right' ? 'left' : 'right']: -PIN_DOT_INSET,
      }}
      className={cn(
        'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full py-1.5 text-label shadow-2 ring-1 transition-transform duration-[var(--t-fast)] hover:-translate-y-0.5 active:scale-95',
        side === 'right' ? 'pl-2.5 pr-3.5' : 'flex-row-reverse pl-3.5 pr-2.5',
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
