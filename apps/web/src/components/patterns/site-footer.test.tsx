import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { LanguageProvider } from './language';
import { SiteFooter } from './site-footer';

afterEach(cleanup);

const DESTINATIONS = [
  { slug: 'coxs-bazar', name: "Cox's Bazar", nameBn: 'কক্সবাজার' },
  { slug: 'bandarban', name: 'Bandarban', nameBn: 'বান্দরবান' },
];

describe('SiteFooter (build checklist 44.6)', () => {
  it('follows the language and keeps the no-dispatch note', () => {
    render(
      <LanguageProvider initial="bn">
        <SiteFooter destinations={DESTINATIONS} />
      </LanguageProvider>,
    );
    expect(screen.getByText('কোস্টলাইন পুলিশ বা উদ্ধারকারী পাঠায় না।')).toBeTruthy();
    expect(screen.getByText(/৯৯৯ জাতীয় জরুরি সেবা/)).toBeTruthy();
  });

  it('lists destinations from data and every service by its one name', () => {
    render(
      <LanguageProvider initial="en">
        <SiteFooter destinations={DESTINATIONS} />
      </LanguageProvider>,
    );
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Bandarban' }).getAttribute('href')).toBe(
      '/d/bandarban',
    );
    expect(within(footer).getByRole('link', { name: 'Get around' }).getAttribute('href')).toBe(
      '/search?type=rides',
    );
    expect(within(footer).getByRole('link', { name: 'Things to do' })).toBeTruthy();
  });

  it('has one Help & emergency link, no Saved, and no marketing year copy', () => {
    render(
      <LanguageProvider initial="en">
        <SiteFooter destinations={DESTINATIONS} />
      </LanguageProvider>,
    );
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getAllByRole('link', { name: /Help & emergency/ })).toHaveLength(1);
    expect(within(footer).queryByRole('link', { name: /Saved/ })).toBeNull();
    expect(footer.textContent).not.toMatch(/Bangladesh 2026|Next-generation/);
  });
});
