import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '@/components/patterns/language';
import { ServiceNavBar } from './service-nav-bar';

afterEach(cleanup);

describe('ServiceNavBar (design.md §5.2)', () => {
  it('renders All + all 6 services in order with destination hrefs and active underline', () => {
    render(
      <LanguageProvider initial="en">
        <ServiceNavBar destinationSlug="coxs-bazar" activeService="sunbeds" />
      </LanguageProvider>,
    );

    const nav = screen.getByRole('navigation', { name: 'Services' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      'All',
      'Stay',
      'Food',
      'Sunbeds',
      'Get around',
      'Things to do',
      'Photographers',
    ]);
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/d/coxs-bazar/book',
      '/d/coxs-bazar/stay',
      '/d/coxs-bazar/food',
      '/d/coxs-bazar/sunbeds',
      '/d/coxs-bazar/rides',
      '/d/coxs-bazar/things-to-do',
      '/d/coxs-bazar/photographers',
    ]);

    const sunbeds = within(nav).getByRole('link', { name: 'Sunbeds' });
    expect(sunbeds.getAttribute('aria-current')).toBe('page');
    expect(sunbeds.className).toContain('border-action-bg');
    expect(sunbeds.className).toContain('text-action-bg');
  });

  it('scopes All and service links to the spot when spotSlug is provided', () => {
    render(
      <LanguageProvider initial="en">
        <ServiceNavBar destinationSlug="coxs-bazar" spotSlug="laboni-beach" activeService="all" />
      </LanguageProvider>,
    );

    const nav = screen.getByRole('navigation', { name: 'Services' });
    const all = within(nav).getByRole('link', { name: 'All' });
    expect(all.getAttribute('href')).toBe('/d/coxs-bazar/s/laboni-beach/book');
    expect(all.getAttribute('aria-current')).toBe('page');

    expect(within(nav).getByRole('link', { name: 'Food' }).getAttribute('href')).toBe(
      '/d/coxs-bazar/food?spot=laboni-beach',
    );
  });

  it('uses Bangla labels when lang="bn"', () => {
    render(
      <LanguageProvider initial="bn">
        <ServiceNavBar destinationSlug="coxs-bazar" activeService="stay" />
      </LanguageProvider>,
    );

    const nav = screen.getByRole('navigation', { name: 'সেবাসমূহ' });
    expect(within(nav).getByRole('link', { name: 'সব' })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: 'থাকা' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('scrolls horizontally on phones and distributes left-to-right on desktop', () => {
    render(
      <LanguageProvider initial="en">
        <ServiceNavBar destinationSlug="coxs-bazar" activeService="all" />
      </LanguageProvider>,
    );

    const nav = screen.getByTestId('service-nav-bar');
    const rail = nav.firstElementChild as HTMLElement;
    expect(rail.className).toContain('overflow-x-auto');
    expect(rail.className).toContain('lg:justify-between');
  });
});
