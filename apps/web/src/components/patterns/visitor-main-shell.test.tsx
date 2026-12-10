import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VisitorMainShell } from './visitor-main-shell';

let pathname = '/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));
afterEach(cleanup);

describe('VisitorMainShell page frame (build checklist 43.4)', () => {
  for (const path of ['/', '/d/coxs-bazar', '/d/coxs-bazar/s/laboni-beach', '/trips', '/help']) {
    it(`pads below the fixed top bar on ${path}, so nothing renders under it`, () => {
      pathname = path;
      render(<VisitorMainShell>content</VisitorMainShell>);
      expect(screen.getByRole('main').className).toContain('pt-[calc(var(--topbar-h)+32px)]');
    });
  }
});
