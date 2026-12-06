import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LanguageProvider } from './language';
import { SiteFooter } from './site-footer';

describe('SiteFooter', () => {
  it('follows the language and keeps the no-dispatch note', () => {
    render(
      <LanguageProvider initial="bn">
        <SiteFooter />
      </LanguageProvider>,
    );
    expect(screen.getByText('কোস্টলাইন পুলিশ বা উদ্ধারকারী পাঠায় না।')).toBeTruthy();
    expect(screen.getByText(/৯৯৯ জাতীয় জরুরি সেবা/)).toBeTruthy();
    expect(screen.queryByText('Help & Safety')).toBeNull();
  });
});
