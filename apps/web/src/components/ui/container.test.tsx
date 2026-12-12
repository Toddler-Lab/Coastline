import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Container } from './container';

afterEach(cleanup);

describe('Container', () => {
  it('caps content at 1440 px with 16 / 24 / 32 / 40 px side padding', () => {
    render(<Container data-testid="c">content</Container>);
    const el = screen.getByTestId('c');
    expect(el.className).toContain('max-w-[1440px]');
    expect(el.className).toContain('mx-auto');
    expect(el.className).toContain('px-4');
    expect(el.className).toContain('sm:px-6');
    expect(el.className).toContain('lg:px-8');
    expect(el.className).toContain('xl:px-10');
  });

  it('renders the requested element and merges classes', () => {
    render(
      <Container as="main" className="py-8" id="main">
        page
      </Container>,
    );
    const el = screen.getByRole('main');
    expect(el.id).toBe('main');
    expect(el.className).toContain('py-8');
  });
});
