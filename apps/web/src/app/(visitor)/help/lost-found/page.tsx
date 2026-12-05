import type { Metadata } from 'next';
import Link from 'next/link';
import {
  LOST_FOUND_CATEGORIES,
  type FoundItemBoardDto,
  type LostFoundCategory,
  type MyLostFoundDto,
} from '@coastline/api-contracts';
import { ChevronRight, PackageOpen, PackageSearch } from '@/components/ui/icons';
import { buttonClass } from '@/components/ui/button';
import { ChipLink, ChipRow } from '@/components/ui/chip';
import { Card } from '@/components/ui/display';
import { EmptyState, ErrorState } from '@/components/ui/feedback-states';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { LostItemCard } from '@/components/lost-found/lost-item-card';
import { getViewer } from '@/lib/session';
import { apiErrorMessage, currentDestinationSlug, loadDestinations } from '@/lib/places-server';
import { loadBoard, loadMyLostFound } from '@/lib/lost-found-server';
import { CATEGORY_LABEL } from '@/lib/lost-found';

export const metadata: Metadata = { title: 'Lost and found' };

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LostFoundPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const viewer = await getViewer();
  const { destinations } = await loadDestinations(viewer.userId);
  const requested = one(query.destination);
  const destination =
    requested && destinations.some((row) => row.slug === requested)
      ? requested
      : await currentDestinationSlug(destinations);
  const rawCategory = one(query.category);
  const category = LOST_FOUND_CATEGORIES.includes(rawCategory as LostFoundCategory)
    ? (rawCategory as LostFoundCategory)
    : undefined;
  const cursor = one(query.cursor);

  const [boardResult, mineResult] = await Promise.allSettled([
    loadBoard(viewer.userId, { destination: destination ?? undefined, category, cursor }),
    viewer.user ? loadMyLostFound(viewer.userId) : Promise.resolve<MyLostFoundDto | null>(null),
  ]);
  const board: FoundItemBoardDto | null =
    boardResult.status === 'fulfilled' ? boardResult.value : null;
  const mine = mineResult.status === 'fulfilled' ? mineResult.value : null;
  const activeReports =
    mine?.items.filter((item) => !['RETURNED', 'CLOSED', 'DISPOSED'].includes(item.status)) ?? [];
  const destinationName = destinations.find((row) => row.slug === destination)?.name;

  const href = (patch: { destination?: string; category?: string | null }) => {
    const params = new URLSearchParams();
    const dest = patch.destination ?? destination;
    if (dest) params.set('destination', dest);
    const cat = patch.category === null ? undefined : (patch.category ?? category);
    if (cat) params.set('category', cat);
    return `/help/lost-found?${params.toString()}`;
  };

  return (
    <div className="page max-w-3xl pb-24">
      <PageHeader
        title="Lost and found"
        backHref="/help"
        backLabel="Back to Help"
        className="lg:pt-6"
      />
      <div className="space-y-6">
        <div className="grid gap-3 md:grid-cols-2">
          <Link
            href={`/help/lost-found/report?kind=lost${destination ? `&destination=${destination}` : ''}`}
            className="block rounded-md border border-line bg-surface p-5 hover:bg-surface-alt"
          >
            <PackageSearch aria-hidden className="size-8 text-primary" />
            <h2 className="mt-2 text-title-sm">I lost something</h2>
            <p className="text-body-sm text-muted">
              Describe it, where and when. We match it with items handed to the desk.
            </p>
          </Link>
          <Link
            href={`/help/lost-found/report?kind=found${destination ? `&destination=${destination}` : ''}`}
            className="block rounded-md border border-line bg-surface p-5 hover:bg-surface-alt"
          >
            <PackageOpen aria-hidden className="size-8 text-primary" />
            <h2 className="mt-2 text-title-sm">I found something</h2>
            <p className="text-body-sm text-muted">
              Report it and hand it to the Coastline desk so the owner can claim it.
            </p>
          </Link>
        </div>

        {activeReports.length > 0 || (mine?.claims.length ?? 0) > 0 ? (
          <Card className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-title-sm">Your reports and claims</p>
              <p className="text-body-sm text-muted">
                {activeReports.length} open {activeReports.length === 1 ? 'report' : 'reports'},{' '}
                {mine?.claims.length ?? 0} {mine?.claims.length === 1 ? 'claim' : 'claims'}
              </p>
            </div>
            <Link href="/trips?tab=reports" className={buttonClass('secondary', 'sm')}>
              View
              <ChevronRight aria-hidden className="size-4" />
            </Link>
          </Card>
        ) : null}

        <section aria-labelledby="board-title" className="space-y-3">
          <div>
            <h2 id="board-title" className="text-title">
              Found items{destinationName ? ` in ${destinationName}` : ''}
            </h2>
            <p className="text-body-sm text-muted">
              General descriptions only. Distinguishing details and photos stay with the desk.
            </p>
          </div>
          {destinations.length > 1 ? (
            <ChipRow label="Destination">
              {destinations.map((row) => (
                <ChipLink
                  key={row.slug}
                  href={href({ destination: row.slug })}
                  selected={row.slug === destination}
                >
                  {row.name}
                </ChipLink>
              ))}
            </ChipRow>
          ) : null}
          <ChipRow label="Category">
            <ChipLink href={href({ category: null })} selected={!category}>
              All
            </ChipLink>
            {LOST_FOUND_CATEGORIES.map((value) => (
              <ChipLink key={value} href={href({ category: value })} selected={category === value}>
                {CATEGORY_LABEL[value]}
              </ChipLink>
            ))}
          </ChipRow>

          {!board ? (
            <ErrorState
              message={apiErrorMessage(
                boardResult.status === 'rejected' ? boardResult.reason : null,
              )}
              retryHref={href({})}
            />
          ) : board.items.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title="No found items listed"
              body={
                cursor
                  ? 'There are no older items.'
                  : 'Items handed to a Coastline desk are listed here. Report your lost item and we will match it when something comes in.'
              }
            />
          ) : (
            <>
              <ul className="space-y-3">
                {board.items.map((item) => (
                  <li key={item.ref}>
                    <LostItemCard item={item} />
                  </li>
                ))}
              </ul>
              {board.nextCursor ? (
                <Link
                  href={`${href({})}&cursor=${encodeURIComponent(board.nextCursor)}`}
                  className={buttonClass('secondary', 'md', 'w-full')}
                >
                  Older items
                </Link>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
