import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

describe('Navigation feedback architecture guard', () => {
  const srcDir = path.resolve(process.cwd(), 'src');
  const files = walk(srcDir).filter((file) => {
    if (!/\.(ts|tsx)$/.test(file)) return false;
    if (/\.test\.(ts|tsx)$/.test(file)) return false;
    return path.relative(srcDir, file).replace(/\\/g, '/') !== 'components/ui/progress-line.tsx';
  });

  it('forbids raw next/link imports outside progress-line.tsx', () => {
    const offenders = files
      .filter((file) => /from\s+['"]next\/link['"]/.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.relative(srcDir, file).replace(/\\/g, '/'));
    expect(offenders).toEqual([]);
  });

  it('forbids raw useRouter() calls outside progress-line.tsx', () => {
    const offenders = files
      .filter((file) => /\buseRouter\s*\(/.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.relative(srcDir, file).replace(/\\/g, '/'));
    expect(offenders).toEqual([]);
  });
});
