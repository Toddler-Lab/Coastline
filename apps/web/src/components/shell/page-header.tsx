import { NavLink } from '@/components/ui/progress-line';
import { ChevronLeft } from '@/components/ui/icons';
import { cn } from '@/lib/cn';

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * The header of every non-hub page (design.md §5, build checklist 43.4): breadcrumb, title,
 * subtitle and actions. Pages never add their own navigation.
 */
export function PageHeader({
  breadcrumb,
  back,
  title,
  subtitle,
  actions,
  className,
  srOnlyOnDesktop = false,
}: {
  breadcrumb?: Crumb[];
  /** A single back link, for pages one step below an area (in place of a breadcrumb). */
  back?: { href: string; label: string };
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  /** Flow pages whose desktop layout titles the step elsewhere. */
  srOnlyOnDesktop?: boolean;
}) {
  return (
    <header className={cn('mb-4 flex flex-wrap items-end justify-between gap-2.5 sm:mb-6 sm:gap-4', className)}>
      <div className="min-w-0 flex-1">
        {back ? (
          <NavLink
            href={back.href}
            className="-ml-1.5 mb-1 inline-flex min-h-9 items-center gap-1 rounded-control pr-2 text-label text-muted transition-colors hover:text-ink sm:min-h-11"
          >
            <ChevronLeft aria-hidden className="size-5" />
            {back.label}
          </NavLink>
        ) : null}
        {breadcrumb?.length ? (
          <nav aria-label="Breadcrumb" className="mb-2">
            <ol className="flex flex-wrap items-center gap-x-1.5 text-caption text-muted">
              {breadcrumb.map((crumb, index) => {
                const last = index === breadcrumb.length - 1;
                return (
                  <li key={`${crumb.label}-${index}`} className="flex items-center gap-1.5">
                    {crumb.href && !last ? (
                      <NavLink
                        href={crumb.href}
                        className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline"
                      >
                        {crumb.label}
                      </NavLink>
                    ) : (
                      <span
                        aria-current={last ? 'page' : undefined}
                        className={cn(last && 'text-ink')}
                      >
                        {crumb.label}
                      </span>
                    )}
                    {!last ? <span aria-hidden>/</span> : null}
                  </li>
                );
              })}
            </ol>
          </nav>
        ) : null}
        <div className={cn(srOnlyOnDesktop && 'lg:sr-only')}>
          <h1 className="text-[clamp(22px,5.5vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em] text-ink sm:text-[clamp(26px,3vw,36px)]">
            {title}
          </h1>
          {subtitle ? <p className="mt-1 max-w-2xl text-sm text-muted sm:mt-1.5 sm:text-body">{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
