import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider, LanguageRefresh, LanguageSwitch, useLanguage } from './language';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

function Probe() {
  const { t, m } = useLanguage();
  return (
    <>
      <span data-testid="probe">{t('Search spots', 'স্পট খুঁজুন')}</span>
      <span data-testid="catalogue">{m('spot.sunbedsFree', { count: 12 })}</span>
    </>
  );
}

describe('LanguageProvider', () => {
  it('renders English copy by default and switches to Bangla from the shared switch', () => {
    render(
      <LanguageProvider initial="en">
        <LanguageSwitch />
        <Probe />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('probe').textContent).toBe('Search spots');
    expect(screen.getByTestId('catalogue').textContent).toBe('12 free');

    fireEvent.click(screen.getByRole('button', { name: 'বাংলা' }));

    expect(screen.getByTestId('probe').textContent).toBe('স্পট খুঁজুন');
    expect(screen.getByTestId('catalogue').textContent).toBe('১২টি খালি');
    expect(screen.getByRole('button', { name: 'বাংলা' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('group', { name: 'ভাষা' })).toBeTruthy();
    expect(document.documentElement.lang).toBe('bn');
    expect(document.cookie).toContain('coastline_lang=bn');
  });

  it('starts in Bangla from the cookie value and switches back to English', () => {
    render(
      <LanguageProvider initial="bn">
        <LanguageSwitch />
        <Probe />
      </LanguageProvider>,
    );
    expect(screen.getByTestId('catalogue').textContent).toBe('১২টি খালি');

    fireEvent.click(screen.getByRole('button', { name: 'EN' }));

    expect(screen.getByTestId('catalogue').textContent).toBe('12 free');
    expect(document.documentElement.lang).toBe('en');
    expect(document.cookie).toContain('coastline_lang=en');
  });

  it('refreshes server-rendered pages only when the language changes', () => {
    refresh.mockClear();
    render(
      <LanguageProvider initial="en">
        <LanguageRefresh />
        <LanguageSwitch />
      </LanguageProvider>,
    );
    expect(refresh).not.toHaveBeenCalled();

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'বাংলা' }));
    });
    expect(refresh).toHaveBeenCalledTimes(1);

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'বাংলা' }));
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
