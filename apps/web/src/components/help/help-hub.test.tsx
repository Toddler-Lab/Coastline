import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '@/components/patterns/language';
import { HelpHub } from './help-hub';

afterEach(cleanup);

const renderHub = (props: React.ComponentProps<typeof HelpHub>) =>
  render(
    <LanguageProvider initial="en">
      <HelpHub {...props} />
    </LanguageProvider>,
  );

describe('HelpHub (build checklist 44.5)', () => {
  it('on /help: national 999, the help menu, the no-dispatch note and the FAQ', () => {
    const { container } = renderHub({ lang: 'en' });
    expect(container.querySelector('a[href="tel:999"]')).not.toBeNull();
    const menu = screen.getByRole('list', { name: 'Help options' });
    expect(within(menu).getByRole('link', { name: /lost/i }).getAttribute('href')).toBe(
      '/help/lost-found',
    );
    expect(screen.getByText(/does not dispatch/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /questions/i })).toBeTruthy();
  });

  it('scoped to a place: its own numbers and menu links carrying the place', () => {
    renderHub({
      lang: 'en',
      place: { destination: 'coxs-bazar', spot: 'laboni-beach', name: 'Laboni Beach' },
      contacts: [{ label: 'Beach desk', labelBn: 'বিচ ডেস্ক', phone: '01700000000', kind: 'DESK' }],
    });
    expect(screen.getByText(/Beach desk/)).toBeTruthy();
    const menu = screen.getByRole('list', { name: 'Help options' });
    for (const link of within(menu).getAllByRole('link')) {
      const href = link.getAttribute('href')!;
      if (href === '/help') continue;
      expect(href).toContain('destination=coxs-bazar');
      expect(href).toContain('spot=laboni-beach');
    }
    expect(screen.getByRole('heading', { level: 2, name: /Help at Laboni Beach/ })).toBeTruthy();
  });
});
