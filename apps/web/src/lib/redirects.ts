/*
 * Typed access to the v3 redirect table in `apps/web/redirects.mjs`, plus a matcher for tests.
 */
import { V3_REDIRECTS as RULES } from '../../redirects.mjs';

export interface RedirectRule {
  source: string;
  destination: string;
  permanent: true;
}

export const V3_REDIRECTS: readonly RedirectRule[] = RULES;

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
