import { NavLink } from '@/components/ui/progress-line';
import { ArrowLeft } from '@/components/ui/icons';
import type { Language } from '@/lib/i18n';

export function isFromPlanner(
  searchParams: Record<string, string | string[] | undefined> | undefined,
): boolean {
  const from = searchParams?.from;
  return Array.isArray(from) ? from[0] === 'plan' : from === 'plan';
}

export function PlannerReturnBar({
  lang,
  routeCode,
}: {
  lang: Language;
  routeCode?: string | null;
}) {
  const bn = lang === 'bn';
  const href = routeCode ? `/routes/${encodeURIComponent(routeCode)}` : '/plan';
  const label = routeCode
    ? bn
      ? 'পরিকল্পনায় ফিরুন'
      : 'Back to plan'
    : bn
      ? 'প্ল্যানারে ফিরে যান'
      : 'Back to planner';
  const note = bn ? 'ট্যুর প্ল্যানার থেকে খোলা হয়েছে' : 'Opened from Tour Planner';

  return (
    <div className="border-b border-line bg-surface-alt">
      <div className="page flex flex-wrap items-center justify-between gap-2 py-1.5">
        <span className="text-body-sm text-muted">{note}</span>
        <NavLink
          href={href}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-label text-primary hover:bg-surface"
        >
          <ArrowLeft aria-hidden className="size-4" />
          <span>{label}</span>
        </NavLink>
      </div>
    </div>
  );
}
