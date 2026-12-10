import { cn } from '@/lib/cn';

/*
 * Skeletons in the exact shape of the content (design.md §3.7, §9): they shimmer once per 1.4 s
 * and hold a static fill under reduced motion. Never a full-page spinner, never a blank area.
 */

function Block({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton', className)} />;
}

function Text({ lines = 2, className }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn('space-y-2', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className={cn('skeleton h-3.5', i === lines - 1 && lines > 1 ? 'w-2/3' : 'w-full')}
        />
      ))}
    </div>
  );
}

/** Listing card: photo block, title bar, meta bar, price bar. */
function Card({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('overflow-hidden rounded-lg bg-surface shadow-1 ring-1 ring-line', className)}
    >
      <div data-part="photo" className="skeleton aspect-[4/3] rounded-none" />
      <div className="space-y-2.5 px-[18px] pb-[18px] pt-4">
        <div data-part="title" className="skeleton h-4 w-3/4" />
        <div data-part="meta" className="skeleton h-3 w-1/2" />
        <div data-part="price" className="skeleton mt-3 h-5 w-1/3" />
      </div>
    </div>
  );
}

/** Table or list row: avatar, two text bars, trailing value. */
function Row({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('flex items-center gap-3 py-3', className)}>
      <div className="skeleton size-10 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="skeleton h-3.5 w-2/5" />
        <div className="skeleton h-3 w-3/5" />
      </div>
      <div className="skeleton h-4 w-16" />
    </div>
  );
}

/** Ticket: header bar, QR square, reference bar. */
function Ticket({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('space-y-4 rounded-lg bg-surface p-5 shadow-1 ring-1 ring-line', className)}
    >
      <div className="skeleton h-5 w-1/2" />
      <div className="skeleton mx-auto size-40" />
      <div className="skeleton mx-auto h-4 w-1/3" />
    </div>
  );
}

/** Wraps skeletons so assistive tech hears one "loading" message for the region. */
function Region({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** `<Skeleton className>` is a block; the parts cover each content shape. */
export const Skeleton = Object.assign(Block, { Block, Text, Card, Row, Ticket, Region });
