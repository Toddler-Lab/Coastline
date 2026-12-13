import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/components/patterns/language';
import { PageSkeleton } from './page-skeletons';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
});

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

describe('PageSkeleton', () => {
  it('announces English loading copy by default', () => {
    render(
      <LanguageProvider initial="en">
        <PageSkeleton />
      </LanguageProvider>,
    );
    expect(screen.getByRole('status').textContent).toContain('Loading the page');
  });

  it('announces Bangla loading copy when language is bn', () => {
    render(
      <LanguageProvider initial="bn">
        <PageSkeleton />
      </LanguageProvider>,
    );
    expect(screen.getByRole('status').textContent).toContain('পেজ লোড হচ্ছে');
  });
});

describe('Route loading.tsx coverage', () => {
  const appDir = path.resolve(process.cwd(), 'src/app');
  const allFiles = walk(appDir);
  const pageDirs = allFiles
    .filter((f) => path.basename(f) === 'page.tsx')
    .map((f) => path.dirname(f));
  const loadingFiles = allFiles.filter((f) => path.basename(f) === 'loading.tsx');

  it('provides a loading.tsx alongside every page.tsx', () => {
    const missing = pageDirs
      .filter((dir) => !fs.existsSync(path.join(dir, 'loading.tsx')))
      .map((dir) => path.relative(appDir, dir) || '.');
    expect(missing).toEqual([]);
  });

  it('keeps every loading.tsx synchronous without server cookies/getI18n', () => {
    const asyncLoaders = loadingFiles
      .filter((file) => {
        const src = fs.readFileSync(file, 'utf8');
        return /\basync\s+function\b/.test(src) || src.includes('getI18n');
      })
      .map((file) => path.relative(appDir, file));
    expect(asyncLoaders).toEqual([]);
  });
});
