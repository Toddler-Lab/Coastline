import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DetailSkeleton,
  HubSkeleton,
  InboxSkeleton,
  ListGridSkeleton,
  PageSkeleton,
  RowsSkeleton,
  TableSkeleton,
  TripsSkeleton,
} from './page-skeletons';
import { navigationProgress } from './progress-line';

afterEach(() => {
  cleanup();
  navigationProgress.reset();
});

const SHAPES = [
  ['page', PageSkeleton],
  ['hub', HubSkeleton],
  ['list-grid', ListGridSkeleton],
  ['detail', DetailSkeleton],
  ['trips', TripsSkeleton],
  ['inbox', InboxSkeleton],
  ['table', TableSkeleton],
] as const;

describe('page-shape skeletons (design.md §9)', () => {
  for (const [shape, Component] of SHAPES) {
    it(`${shape}: one busy status region with a label and shimmering blocks`, () => {
      const { container } = render(<Component label="Loading" />);
      const region = screen.getByRole('status');
      expect(region.getAttribute('aria-busy')).toBe('true');
      expect(region.getAttribute('data-skeleton')).toBe(shape);
      expect(region.textContent).toContain('Loading');
      expect(container.querySelectorAll('.skeleton').length).toBeGreaterThan(2);
    });
  }

  it('keeps the progress line running while a route skeleton is shown', () => {
    const { unmount } = render(<HubSkeleton label="Loading" />);
    expect(navigationProgress.pending()).toBe(1);
    unmount();
    expect(navigationProgress.pending()).toBe(0);
  });

  it('hub draws a hero block like the photo hero', () => {
    const { container } = render(<HubSkeleton label="Loading" />);
    expect(container.querySelector('[data-part="hero"]')).not.toBeNull();
  });

  it('list grid draws listing cards', () => {
    const { container } = render(<ListGridSkeleton label="Loading" />);
    expect(container.querySelectorAll('[data-part="photo"]').length).toBeGreaterThanOrEqual(6);
  });

  it('rows: a section-level busy region that does not run the progress line', () => {
    const { container } = render(<RowsSkeleton label="Loading requests" rows={3} />);
    const region = screen.getByRole('status');
    expect(region.getAttribute('aria-busy')).toBe('true');
    expect(region.textContent).toContain('Loading requests');
    expect(container.querySelectorAll('[data-part="row"]')).toHaveLength(3);
    expect(navigationProgress.pending()).toBe(0);
  });
});
