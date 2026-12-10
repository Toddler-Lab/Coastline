/*
 * v2 → v3 redirects (design.md §6.2, build checklist 44.3). All permanent; Next.js passes the
 * original query string through. `next.config.ts` serves these; tests read the same table.
 *
 * `/guide` → `/plan?panel=guide` lands with the guide panel in WP-48.
 */

export interface RedirectRule {
  source: string;
  destination: string;
  permanent: true;
}

const SERVICES = 'stay|food|sunbeds|rides|things-to-do|photographers';
const LEGACY_THINGS = 'activities|boats|tours|tickets';

export const V3_REDIRECTS: RedirectRule[] = [
  { source: '/planner', destination: '/plan', permanent: true },
  { source: '/saved', destination: '/trips', permanent: true },
  { source: '/nearby', destination: '/search?type=nearby', permanent: true },
  { source: '/profile', destination: '/account', permanent: true },
  { source: '/stays', destination: '/search?type=stay', permanent: true },
  { source: '/dining', destination: '/search?type=food', permanent: true },
  { source: '/activities', destination: '/search?type=things-to-do', permanent: true },
  { source: '/rides', destination: '/search?type=rides', permanent: true },
  { source: '/photographers', destination: '/search?type=photographers', permanent: true },
  { source: '/sunbeds', destination: '/search?type=sunbeds', permanent: true },
  {
    source: `/d/:d/:legacy(${LEGACY_THINGS})`,
    destination: '/d/:d/things-to-do',
    permanent: true,
  },
  {
    source: `/d/:d/s/:s/:service(${SERVICES})`,
    destination: '/d/:d/:service?spot=:s',
    permanent: true,
  },
  {
    source: `/d/:d/s/:s/:legacy(${LEGACY_THINGS})`,
    destination: '/d/:d/things-to-do?spot=:s',
    permanent: true,
  },
];

/** Compiles the `:name` and `:name(a|b)` segments these rules use. */
function compile(source: string): { regex: RegExp; names: string[] } {
  const names: string[] = [];
  const pattern = source.replace(/:(\w+)(\(([^)]+)\))?/g, (_m, name: string, _g, alt?: string) => {
    names.push(name);
    return alt ? `(${alt})` : '([^/]+)';
  });
  return { regex: new RegExp(`^${pattern}$`), names };
}

/** The rule a path hits, with its destination filled in, or null. */
export function matchRedirect(path: string): RedirectRule | null {
  for (const rule of V3_REDIRECTS) {
    const { regex, names } = compile(rule.source);
    const hit = regex.exec(path);
    if (!hit) continue;
    const values = Object.fromEntries(names.map((name, i) => [name, hit[i + 1]!]));
    return {
      ...rule,
      destination: rule.destination.replace(/:(\w+)/g, (_m, name: string) => values[name] ?? ''),
    };
  }
  return null;
}
