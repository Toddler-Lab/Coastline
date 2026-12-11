// @ts-check
/*
 * v2 → v3 redirects (design.md §6.2, build checklist 44.3). All permanent; Next.js passes the
 * original query string through. Plain JavaScript so `next.config.ts` can load it at runtime
 * (`next start` does not transpile TypeScript imports). `src/lib/redirects.ts` re-exports it.
 */

/** @typedef {{ source: string; destination: string; permanent: true }} RedirectRule */

const SERVICES = 'stay|food|sunbeds|rides|things-to-do|photographers';
const LEGACY_THINGS = 'activities|boats|tours|tickets';

/** @type {RedirectRule[]} */
export const V3_REDIRECTS = [
  { source: '/planner', destination: '/plan', permanent: true },
  { source: '/guide', destination: '/plan?panel=guide', permanent: true },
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
