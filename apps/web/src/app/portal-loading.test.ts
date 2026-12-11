import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * WP-49: a portal navigation is a transition, so an already-mounted Suspense boundary keeps the
 * old page instead of showing its fallback. Only a boundary in the new page's own folder mounts
 * fresh and shows the skeleton, so every portal page folder needs its own `loading.tsx`.
 */

function pageFolders(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const here = entries.some((e) => e.isFile() && e.name === 'page.tsx') ? [dir] : [];
  return here.concat(
    entries.filter((e) => e.isDirectory()).flatMap((e) => pageFolders(path.join(dir, e.name))),
  );
}

describe('portal route skeletons (design.md §9)', () => {
  for (const workspace of ['provider', 'desk', 'admin']) {
    it(`every ${workspace} page folder has its own loading.tsx`, () => {
      const root = path.join(__dirname, workspace);
      const missing = pageFolders(root).filter(
        (folder) => !fs.existsSync(path.join(folder, 'loading.tsx')),
      );
      expect(missing.map((folder) => path.relative(__dirname, folder))).toEqual([]);
    });
  }
});
