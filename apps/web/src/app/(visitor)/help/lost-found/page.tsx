import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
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
import { categoryLabel } from '@/lib/lost-found';
import { getI18n } from '@/lib/i18n-server';
import { localizedName, translate } from '@/lib/i18n';
import { localizeDigits } from '@/lib/format';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getI18n();
  return { title: translate(lang, 'help.lostFound') };
}

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LostFoundPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const viewer = await getViewer();
  const { lang, m, t } = await getI18n();
  const n = (value: number) => localizeDigits(value, lang);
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
  const destinationRow = destinations.find((row) => row.slug === destination);
  const destinationName = destinationRow ? localizedName(destinationRow, lang) : undefined;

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
        title={m('help.lostFound')}
        backHref="/help"
        backLabel={m('common.backToHelp')}
        className="lg:pt-6"
      />
      <div className="space-y-6">
        <div className="grid gap-3 md:grid-cols-2">
          <NavLink
            href={`/help/lost-found/report?kind=lost${destination ? `&destination=${destination}` : ''}`}
            className="block rounded-md border border-line bg-surface p-5 hover:bg-surface-alt"
          >
            <PackageSearch aria-hidden className="size-8 text-primary" />
            <h2 className="mt-2 text-title-sm">{m('lostFound.lost')}</h2>
            <p className="text-body-sm text-muted">
              {t(
                'Describe it, where and when. We match it with items handed to the desk.',
                'জিনিসটি কেমন, কোথায় ও কখন হারিয়েছে লিখুন। ডেস্কে জমা পড়া জিনিসের সঙ্গে আমরা মিলিয়ে দেখব।',
              )}
            </p>
          </NavLink>
          <NavLink
            href={`/help/lost-found/report?kind=found${destination ? `&destination=${destination}` : ''}`}
            className="block rounded-md border border-line bg-surface p-5 hover:bg-surface-alt"
          >
            <PackageOpen aria-hidden className="size-8 text-primary" />
            <h2 className="mt-2 text-title-sm">{m('lostFound.found')}</h2>
            <p className="text-body-sm text-muted">
              {t(
                'Report it and hand it to the Coastline desk so the owner can claim it.',
                'রিপোর্ট করুন এবং কোস্টলাইন ডেস্কে জমা দিন, যাতে মালিক দাবি করতে পারেন।',
              )}
            </p>
          </NavLink>
        </div>

        {activeReports.length > 0 || (mine?.claims.length ?? 0) > 0 ? (
          <Card className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-title-sm">
                {t('Your reports and claims', 'আপনার রিপোর্ট ও দাবি')}
              </p>
              <p className="text-body-sm text-muted">
                {t(
                  `${activeReports.length} open ${activeReports.length === 1 ? 'report' : 'reports'}, ${mine?.claims.length ?? 0} ${mine?.claims.length === 1 ? 'claim' : 'claims'}`,
                  `${n(activeReports.length)}টি চলমান রিপোর্ট, ${n(mine?.claims.length ?? 0)}টি দাবি`,
                )}
              </p>
            </div>
            <NavLink pendingStyle="button" href="/trips?tab=reports" className={buttonClass('secondary', 'sm')}>
              {t('View', 'দেখুন')}
              <ChevronRight aria-hidden className="size-4" />
            </NavLink>
          </Card>
        ) : null}

        <section aria-labelledby="board-title" className="space-y-3">
          <div>
            <h2 id="board-title" className="text-title">
              {destinationName
                ? t(`Found items in ${destinationName}`, `${destinationName}-এ পাওয়া জিনিস`)
                : m('lostFound.board')}
            </h2>
            <p className="text-body-sm text-muted">
              {t(
                'General descriptions only. Distinguishing details and photos stay with the desk.',
                'শুধু সাধারণ বিবরণ দেখানো হয়। শনাক্তকারী তথ্য ও ছবি ডেস্কের কাছে থাকে।',
              )}
            </p>
          </div>
          {destinations.length > 1 ? (
            <ChipRow label={m('common.destination')}>
              {destinations.map((row) => (
                <ChipLink
                  key={row.slug}
                  href={href({ destination: row.slug })}
                  selected={row.slug === destination}
                >
                  {localizedName(row, lang)}
                </ChipLink>
              ))}
            </ChipRow>
          ) : null}
          <ChipRow label={t('Category', 'ধরন')}>
            <ChipLink href={href({ category: null })} selected={!category}>
              {t('All', 'সব')}
            </ChipLink>
            {LOST_FOUND_CATEGORIES.map((value) => (
              <ChipLink key={value} href={href({ category: value })} selected={category === value}>
                {categoryLabel(value, lang)}
              </ChipLink>
            ))}
          </ChipRow>

          {!board ? (
            <ErrorState
              message={apiErrorMessage(
                boardResult.status === 'rejected' ? boardResult.reason : null,
              )}
              retryHref={href({})}
              retryLabel={m('common.retry')}
            />
          ) : board.items.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title={t('No found items listed', 'কোনো পাওয়া জিনিস তালিকায় নেই')}
              body={
                cursor
                  ? t('There are no older items.', 'এর আগের কোনো জিনিস নেই।')
                  : t(
                      'Items handed to a Coastline desk are listed here. Report your lost item and we will match it when something comes in.',
                      'কোস্টলাইন ডেস্কে জমা পড়া জিনিস এখানে দেখানো হয়। আপনার হারানো জিনিসের রিপোর্ট করুন; কিছু এলে আমরা মিলিয়ে দেখব।',
                    )
              }
            />
          ) : (
            <>
              <ul className="space-y-3">
                {board.items.map((item) => (
                  <li key={item.ref}>
                    <LostItemCard item={item} lang={lang} />
                  </li>
                ))}
              </ul>
              {board.nextCursor ? (
                <NavLink pendingStyle="button"
                  href={`${href({})}&cursor=${encodeURIComponent(board.nextCursor)}`}
                  className={buttonClass('secondary', 'md', 'w-full')}
                >
                  {t('Older items', 'আগের জিনিস')}
                </NavLink>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
