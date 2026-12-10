import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PageHeader } from './page-header';

afterEach(cleanup);

describe('PageHeader', () => {
  it('renders breadcrumb, h1 title, subtitle and actions', () => {
    render(
      <PageHeader
        breadcrumb={[
          { label: 'Bangladesh', href: '/' },
          { label: "Cox's Bazar", href: '/d/coxs-bazar' },
          { label: 'Stay' },
        ]}
        title="Stays in Cox's Bazar"
        subtitle="12 places"
        actions={<button type="button">Map</button>}
      />,
    );
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(crumbs.querySelectorAll('a').length).toBe(2);
    expect(crumbs.querySelector('[aria-current="page"]')?.textContent).toBe('Stay');
    expect(screen.getByRole('heading', { level: 1, name: "Stays in Cox's Bazar" })).toBeTruthy();
    expect(screen.getByText('12 places')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Map' })).toBeTruthy();
  });

  it('works with a title only', () => {
    render(<PageHeader title="Trips" />);
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Trips' })).toBeTruthy();
  });

  it('renders a back link before the title when given one', () => {
    render(<PageHeader title="Help" back={{ href: '/', label: 'Back to Explore' }} />);
    const link = screen.getByRole('link', { name: /Back to Explore/ });
    expect(link.getAttribute('href')).toBe('/');
    expect(link.className).toContain('min-h-11');
  });

  it('can keep the title for screen readers only on desktop', () => {
    render(<PageHeader title="Checkout" srOnlyOnDesktop />);
    expect(screen.getByRole('heading', { level: 1 }).parentElement?.className).toContain(
      'lg:sr-only',
    );
  });
});
