import { resolveServiceKey, serviceHref, type ServiceKey } from './services';

type Param = string | string[] | undefined;

export type SearchView =
  | { kind: 'search' }
  | { kind: 'nearby' }
  | { kind: 'service'; key: ServiceKey }
  | { kind: 'redirect'; href: string };

const first = (value: Param) => (Array.isArray(value) ? value[0] : value);

/**
 * What `/search` shows (design.md §6.1, build checklist 44.4): a cross-destination service list
 * for `type=<service>`, the Nearby explorer for `type=nearby`, the destination's own list when
 * `d` is given, and plain search otherwise.
 */
export function resolveSearchType(query: { type?: Param; d?: Param; spot?: Param }): SearchView {
  const type = first(query.type);
  if (type === 'nearby') return { kind: 'nearby' };
  const key = type ? resolveServiceKey(type) : null;
  if (!key) return { kind: 'search' };
  const destination = first(query.d);
  if (destination)
    return { kind: 'redirect', href: serviceHref(key, destination, first(query.spot)) };
  return { kind: 'service', key };
}
