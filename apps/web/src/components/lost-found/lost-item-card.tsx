import { NavLink } from '@/components/ui/progress-line';
import type { FoundItemPublicDto, LostFoundStatus } from '@coastline/api-contracts';
import { ChevronRight, MapPin, PackageOpen } from '@/components/ui/icons';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/display';
import { formatDateKey } from '@/lib/format';
import { categoryLabel, itemStatus } from '@/lib/lost-found';
import type { Language } from '@/lib/i18n';

/** A found item on the public board: general description only, no photos. */
export function LostItemCard({
  item,
  status,
  href = `/help/lost-found/${item.ref}`,
  lang = 'en',
}: {
  lang?: Language;
  item: FoundItemPublicDto;
  status?: LostFoundStatus;
  href?: string;
}) {
  return (
    <Card as="article" className="relative flex gap-3 p-4 hover:bg-surface-alt">
      <span className="grid size-11 flex-none place-items-center rounded-full bg-primary-soft text-primary">
        <PackageOpen aria-hidden className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-title-sm">
            <NavLink href={href} className="after:absolute after:inset-0">
              {item.title}
            </NavLink>
          </h3>
          {status ? (
            <StatusBadge
              tone={itemStatus(status, lang).tone}
              label={itemStatus(status, lang).label}
            />
          ) : null}
        </div>
        <p className="mt-0.5 line-clamp-2 text-body-sm text-muted">{item.publicDescription}</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted">
          <span>{categoryLabel(item.category, lang)}</span>
          <span className="inline-flex items-center gap-1">
            <MapPin aria-hidden className="size-3.5" />
            {item.spot ? `${item.spot.name}, ${item.destination.name}` : item.destination.name}
          </span>
          <span>
            {lang === 'bn'
              ? `পাওয়া গেছে ${formatDateKey(item.foundOn, lang)}`
              : `Found ${formatDateKey(item.foundOn)}`}
          </span>
        </p>
      </div>
      <ChevronRight aria-hidden className="size-5 flex-none self-center text-muted" />
    </Card>
  );
}
