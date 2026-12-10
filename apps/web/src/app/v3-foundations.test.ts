/**
 * WP-41 guard rails (docs/build-checklist-wp41-44.md, ADR-004): Coastline is light only,
 * uses the DESIGN.md tokens and has retired the v2 drone/glass layer.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(__dirname, '..');
const read = (rel: string) => readFileSync(path.join(SRC, rel), 'utf8');

function sourceFiles(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(tsx?|css)$/.test(name) && !name.endsWith('.test.ts') ? [full] : [];
  });
}

function offenders(pattern: RegExp, files = sourceFiles()): string[] {
  return files
    .filter((file) => pattern.test(readFileSync(file, 'utf8')))
    .map((file) => path.relative(SRC, file).replaceAll('\\', '/'));
}

/** The value of a custom property declared in the first `:root {…}` block. */
function rootToken(css: string, name: string): string | undefined {
  const root = /:root\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
  const match = new RegExp(`${name}:\\s*([^;]+);`).exec(root);
  return match?.[1].trim();
}

describe('WP-41.1 tokens', () => {
  const css = read('app/globals.css');

  it('maps the existing role names to the DESIGN.md colours', () => {
    expect(rootToken(css, '--bg')?.toUpperCase()).toBe('#F7F8F6');
    expect(rootToken(css, '--surface')?.toUpperCase()).toBe('#FFFFFF');
    expect(rootToken(css, '--surface-alt')?.toUpperCase()).toBe('#F0F3F1');
    expect(rootToken(css, '--fg')?.toUpperCase()).toBe('#14201B');
    expect(rootToken(css, '--muted')?.toUpperCase()).toBe('#56625C');
    expect(rootToken(css, '--line')?.toUpperCase()).toBe('#E2E7E4');
    expect(rootToken(css, '--primary')?.toUpperCase()).toBe('#006A4E');
    expect(rootToken(css, '--action-bg')?.toUpperCase()).toBe('#006A4E');
    expect(rootToken(css, '--primary-soft')?.toUpperCase()).toBe('#E2F1EB');
    expect(rootToken(css, '--danger')?.toUpperCase()).toBe('#B8152E');
    expect(rootToken(css, '--warn')?.toUpperCase()).toBe('#8A5A00');
    expect(rootToken(css, '--success')?.toUpperCase()).toBe('#1C7A43');
  });

  it('adds the v3 sun, glass, shadow, radius and motion tokens', () => {
    expect(rootToken(css, '--sun')?.toUpperCase()).toBe('#E8303F');
    for (const name of [
      '--glass',
      '--glass-strong',
      '--field-pill',
      '--glass-edge',
      '--glass-line',
      '--blur',
      '--sh-1',
      '--sh-2',
      '--sh-3',
      '--r-sm',
      '--r-md',
      '--r-lg',
      '--r-xl',
      '--r-float',
      '--ease',
      '--spring',
      '--t-fast',
      '--t',
      '--t-slow',
    ]) {
      expect(rootToken(css, name), name).toBeTruthy();
    }
  });

  it('has the lite overrides and a reduced-motion block', () => {
    expect(css).toMatch(/html\.lite\s*\{[^}]*--blur:\s*none/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it('has no dark theme anywhere in the source', () => {
    expect(offenders(/data-theme|prefers-color-scheme|coastline_theme/)).toEqual([]);
  });

  it('has no Tailwind dark: variants (they follow the OS setting)', () => {
    expect(offenders(/(^|[\s'"`])dark:[a-z]/m)).toEqual([]);
  });
});

describe('WP-41.2 theme feature removed', () => {
  it('deletes the theme module and the ThemeChoice control', () => {
    expect(existsSync(path.join(SRC, 'lib/theme.ts'))).toBe(false);
    expect(existsSync(path.join(SRC, 'components/patterns/theme-choice.tsx'))).toBe(false);
    expect(offenders(/ThemeChoice|@\/lib\/theme['"]/)).toEqual([]);
  });
});

describe('WP-41.3 fonts', () => {
  const layout = read('app/layout.tsx');

  it('self-hosts Figtree, Baloo Da 2 and Noto Sans Bengali', () => {
    const fonts = read('app/fonts.ts');
    expect(layout).not.toMatch(/next\/font\/google/);
    expect(layout).toMatch(/from '.\/fonts'/);
    expect(fonts).toMatch(/next\/font\/local/);
    for (const file of ['figtree-latin', 'baloo-da-2-bengali', 'noto-sans-bengali-bengali']) {
      expect(fonts, file).toContain(file);
      expect(existsSync(path.join(SRC, 'app/fonts', file + '.woff2')), file).toBe(true);
    }
  });

  it('quotes multi-word family names (an unquoted "Baloo Da 2" is invalid CSS)', () => {
    const fonts = read('app/fonts.ts');
    expect(fonts).toContain(`value: "'Baloo Da 2'"`);
    expect(fonts).toContain(`value: "'Noto Sans Bengali'"`);
  });

  it('stacks the shared family names, so every unicode-range subset is reachable', () => {
    const css = read('app/globals.css');
    expect(css).toMatch(/--font-sans:\s*Figtree,\s*'Noto Sans Bengali'/);
    expect(css).toMatch(/--font-bn-display:\s*'Baloo Da 2',\s*'Noto Sans Bengali'/);
    expect(css).toMatch(/--font-bangla:\s*'Noto Sans Bengali',\s*Figtree/);
  });

  it('sets the light theme colour', () => {
    expect(layout).toMatch(/themeColor:\s*'#F7F8F6'/i);
  });

  it('sets Bangla headings in Baloo Da 2', () => {
    expect(read('app/globals.css')).toMatch(
      /:lang\(bn\) h1,\s*:lang\(bn\) h2,\s*:lang\(bn\) h3\s*\{[^}]*var\(--font-bn-display\)/,
    );
  });
});

describe('WP-41.4 old visual layer retired', () => {
  it('deletes scenic-landing.css', () => {
    expect(existsSync(path.join(SRC, 'app/scenic-landing.css'))).toBe(false);
  });

  it('leaves no drone-landing or v2 glass classes', () => {
    expect(
      offenders(/\bdl-[a-z]|drone-landing-scope|coastal-mesh|glass-card|glass-panel|glass-tile/),
    ).toEqual([]);
  });

  it('deletes the retired landing components', () => {
    for (const name of [
      'ambient-audio-control',
      'fly-transition',
      'coastal-spot-marquee',
      'fixed-video-backdrop',
      'landing-trust-strip',
      'landing-account-section',
    ]) {
      expect(existsSync(path.join(SRC, `components/landing/${name}.tsx`)), name).toBe(false);
    }
  });

  it('uses role tokens instead of raw hex utility classes', () => {
    const tsx = sourceFiles().filter((file) => file.endsWith('.tsx'));
    expect(offenders(/\b[a-z-]+-\[#[0-9a-fA-F]{3,8}\]/, tsx)).toEqual([]);
  });
});

describe('WP-41.5 logo', () => {
  it('draws the new mark on flag green with a red sun', () => {
    const logo = read('components/patterns/logo.tsx');
    expect(logo).toMatch(/#006A4E/i);
    expect(logo).toMatch(/#E8303F/i);
  });
});

describe('WP-45 Saved removed', () => {
  it('has no Saved page, SaveButton or saved-items API call', () => {
    expect(existsSync(path.join(SRC, 'app/(visitor)/saved'))).toBe(false);
    expect(existsSync(path.join(SRC, 'components/patterns/save-button.tsx'))).toBe(false);
    expect(offenders(/SaveButton|clientApi\(\s*['"`]\/saved|SavedItem/)).toEqual([]);
  });
});
