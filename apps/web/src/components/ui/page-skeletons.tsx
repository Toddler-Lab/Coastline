import { cn } from '@/lib/cn';
import { MorphHeroPlaceholder } from '@/components/heroes/morph-hero-placeholder';
import { Container } from './container';
import { Skeleton } from './skeleton';
import { RouteLoadingSignal } from './progress-line';
import { LocalizedSrLabel } from './localized-sr-label';

/*
 * Route-level skeletons, one per page shape (design.md §9, build checklist 42.5). Each is one
 * busy status region in the shape of the content that replaces it; `loading.tsx` files render
 * these synchronously without waiting on server cookies.
 */

interface ShapeProps {
  label?: string;
}

function Region({
  shape,
  label,
  labelEn,
  labelBn,
  className,
  children,
}: {
  shape: string;
  label?: string;
  labelEn: string;
  labelBn: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      data-skeleton={shape}
      data-testid={`skeleton-${shape}`}
      className={className}
    >
      <RouteLoadingSignal />
      <LocalizedSrLabel label={label} en={labelEn} bn={labelBn} />
      {children}
    </div>
  );
}

function HeaderBars() {
  return (
    <div className="space-y-3">
      <Skeleton.Block className="h-3 w-24" />
      <Skeleton.Block className="h-8 w-2/3 max-w-md" />
      <Skeleton.Block className="h-4 w-1/2 max-w-sm" />
    </div>
  );
}

/** Generic visitor page: header, then content panels. */
export function PageSkeleton({ label }: ShapeProps = {}) {
  return (
    <Region shape="page" label={label} labelEn="Loading the page" labelBn="পেজ লোড হচ্ছে">
      {/* Leaving a page by a place card can show this skeleton first; it carries the morph. */}
      <MorphHeroPlaceholder onlyWhenPending />
      <Container className="space-y-6 py-2">
        <HeaderBars />
        <Skeleton.Block className="h-40 rounded-lg" />
        <Skeleton.Text lines={3} />
      </Container>
    </Region>
  );
}

/** Destination or spot hub: photo hero, overview strip, spot cards. */
export function HubSkeleton({ label }: ShapeProps = {}) {
  return (
    <Region
      shape="hub"
      label={label}
      labelEn="Loading destination"
      labelBn="গন্তব্য লোড হচ্ছে"
      className="space-y-5"
    >
      <MorphHeroPlaceholder />
      <Container className="space-y-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton.Block key={i} className="h-16 rounded-md" />
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton.Card key={i} />
          ))}
        </div>
      </Container>
    </Region>
  );
}

/** Service list: filter chips, then a grid of listing cards. */
export function ListGridSkeleton({ label }: ShapeProps = {}) {
  return (
    <Region shape="list-grid" label={label} labelEn="Loading listings" labelBn="তালিকা লোড হচ্ছে">
      <Container className="space-y-5">
        <HeaderBars />
        <div className="flex gap-2 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton.Block key={i} className="h-11 w-24 shrink-0 rounded-full" />
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton.Card key={i} />
          ))}
        </div>
      </Container>
    </Region>
  );
}

/** Listing detail: gallery, title and facts beside a booking panel. */
export function DetailSkeleton({ label }: ShapeProps = {}) {
  return (
    <Region shape="detail" label={label} labelEn="Loading details" labelBn="বিস্তারিত লোড হচ্ছে">
      <Container className="space-y-6">
        <Skeleton.Block className="aspect-[16/7] w-full rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <HeaderBars />
            <Skeleton.Text lines={4} />
          </div>
          <div className="space-y-3 rounded-lg bg-surface p-5 shadow-1 ring-1 ring-line lg:col-span-4">
            <Skeleton.Block className="h-6 w-1/2" />
            <Skeleton.Block className="h-12" />
            <Skeleton.Block className="h-12" />
          </div>
        </div>
      </Container>
    </Region>
  );
}

/** Trips: tabs, then trip cards with a ticket. */
export function TripsSkeleton({ label }: ShapeProps = {}) {
  return (
    <Region shape="trips" label={label} labelEn="Loading trips" labelBn="ভ্রমণ লোড হচ্ছে">
      <Container className="space-y-5">
        <HeaderBars />
        <Skeleton.Block className="h-11 w-72 max-w-full rounded-control" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton.Ticket />
          <Skeleton.Card />
        </div>
      </Container>
    </Region>
  );
}

/** Inbox: a list of conversation rows. */
export function InboxSkeleton({ label }: ShapeProps = {}) {
  return (
    <Region shape="inbox" label={label} labelEn="Loading messages" labelBn="বার্তা লোড হচ্ছে">
      <Container className="space-y-4">
        <HeaderBars />
        <div className="divide-y divide-line rounded-lg bg-surface px-4 shadow-1 ring-1 ring-line">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton.Row key={i} />
          ))}
        </div>
      </Container>
    </Region>
  );
}

/** Provider, desk and admin portals: header, stat tiles and table rows (no showpiece motion). */
export function TableSkeleton({ label, className }: ShapeProps & { className?: string } = {}) {
  return (
    <Region
      shape="table"
      label={label}
      labelEn="Loading"
      labelBn="লোড হচ্ছে"
      className={cn('space-y-5 p-4 lg:p-8', className)}
    >
      <HeaderBars />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton.Block key={i} className="h-20 rounded-md" />
        ))}
      </div>
      <div className="divide-y divide-line rounded-lg bg-surface px-4 shadow-1 ring-1 ring-line">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton.Row key={i} />
        ))}
      </div>
    </Region>
  );
}

/**
 * Section-level skeleton for a list a client component is still fetching (design.md §9): rows in
 * a card, so the region never shows a false empty state. Not a navigation, so the progress line
 * stays off.
 */
export function RowsSkeleton({
  label,
  rows = 4,
  className,
}: { label: string; rows?: number; className?: string }) {
  return (
    <Skeleton.Region
      label={label}
      className={cn(
        'divide-y divide-line rounded-lg bg-surface px-4 shadow-1 ring-1 ring-line',
        className,
      )}
    >
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} data-part="row">
          <Skeleton.Row />
        </div>
      ))}
    </Skeleton.Region>
  );
}
