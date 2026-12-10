import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Skeleton } from './skeleton';

afterEach(cleanup);

describe('Skeleton', () => {
  it('is hidden from assistive tech and shimmers', () => {
    const { container } = render(<Skeleton.Block className="h-10" />);
    const el = container.firstElementChild!;
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.className).toContain('skeleton');
  });

  it('draws text lines, the last one shorter', () => {
    const { container } = render(<Skeleton.Text lines={3} />);
    const lines = container.querySelectorAll('.skeleton');
    expect(lines.length).toBe(3);
    expect(lines[2]!.className).toContain('w-2/3');
  });

  it('draws a card in the listing shape: photo, title, meta and price bars', () => {
    const { container } = render(<Skeleton.Card />);
    expect(container.querySelectorAll('[data-part]').length).toBe(4);
  });

  it('draws rows and tickets', () => {
    const { container } = render(
      <>
        <Skeleton.Row />
        <Skeleton.Ticket />
      </>,
    );
    expect(container.querySelectorAll('.skeleton').length).toBeGreaterThan(3);
  });

  it('labels a loading region once for screen readers', () => {
    render(
      <Skeleton.Region label="Loading stays">
        <Skeleton.Card />
      </Skeleton.Region>,
    );
    const region = screen.getByRole('status');
    expect(region.getAttribute('aria-busy')).toBe('true');
    expect(region.textContent).toContain('Loading stays');
  });
});
