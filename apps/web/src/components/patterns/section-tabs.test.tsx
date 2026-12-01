import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SectionTabs } from './section-tabs';
import { HubNavigationProvider, useHubNavigation } from './hub-navigation';

vi.mock('next/navigation', () => ({ usePathname: () => '/d/coxs-bazar/activities' }));

function HeaderTarget() {
  const navigation = useHubNavigation();
  return (
    <header data-testid="hub-header">
      <div ref={navigation?.setTarget} />
    </header>
  );
}

describe('SectionTabs', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    globalThis.IntersectionObserver = class {
      observe = vi.fn();
      disconnect = vi.fn();
      unobserve = vi.fn();
      takeRecords = vi.fn(() => []);
      root = null;
      rootMargin = '';
      thresholds = [];
    } as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    cleanup();
  });

  it('uses separate page URLs and marks the current route instead of section anchors', () => {
    render(
      <SectionTabs
        label="Destination pages"
        tabs={[
          { id: 'spots', label: 'Spots', href: '/d/coxs-bazar/spots' },
          { id: 'activities', label: 'Activities', href: '/d/coxs-bazar/activities' },
        ]}
      />,
    );
    expect(screen.getByRole('link', { name: 'Spots' }).getAttribute('href')).toBe(
      '/d/coxs-bazar/spots',
    );
    expect(screen.getByRole('link', { name: 'Activities' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(screen.getByRole('link', { name: 'Spots' }).hasAttribute('aria-current')).toBe(false);
  });

  it('moves hub sections into the header without a duplicate lower navigation', () => {
    render(
      <HubNavigationProvider>
        <HeaderTarget />
        <main>
          <SectionTabs
            label="Destination sections"
            tabs={[
              { id: 'spots', label: 'Spots' },
              { id: 'stays', label: 'Stays' },
            ]}
          />
          <section id="spots" />
          <section id="stays" />
        </main>
      </HubNavigationProvider>,
    );
    const navigation = screen.getByRole('navigation', { name: 'Destination sections' });
    expect(screen.getByTestId('hub-header').contains(navigation)).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Stays' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('link', { name: 'Stays' }));
    expect(screen.getByRole('link', { name: 'Stays' }).getAttribute('aria-current')).toBe('true');
  });

  it('renders accessible navigation and updates active tab on click', () => {
    render(
      <div>
        <SectionTabs
          label="Spot sections"
          tabs={[
            { id: 'stays', label: 'Stays' },
            { id: 'dining', label: 'Dining' },
            { id: 'sunbeds', label: 'Sunbeds' },
          ]}
        />
        <section id="stays" />
        <section id="dining" />
        <section id="sunbeds" />
      </div>,
    );

    const nav = screen.getByRole('navigation', { name: 'Spot sections' });
    expect(nav).toBeTruthy();

    const staysTab = screen.getByRole('link', { name: 'Stays' });
    const diningTab = screen.getByRole('link', { name: 'Dining' });

    expect(staysTab.getAttribute('aria-current')).toBe('true');
    expect(diningTab.hasAttribute('aria-current')).toBe(false);

    diningTab.focus();
    expect(document.activeElement).toBe(diningTab);
    fireEvent.click(diningTab);

    expect(diningTab.getAttribute('aria-current')).toBe('true');
    expect(staysTab.hasAttribute('aria-current')).toBe(false);
  });

  it('toggles a collapsible section panel in the hub header and closes on selection, Escape, or outside click', () => {
    render(
      <HubNavigationProvider>
        <HeaderTarget />
        <main>
          <SectionTabs
            label="Destination pages"
            tabs={[
              { id: 'overview', label: 'Overview', href: '/d/coxs-bazar' },
              { id: 'activities', label: 'Activities', href: '/d/coxs-bazar/activities' },
              { id: 'sunbeds', label: 'Sunbeds', href: '/d/coxs-bazar/sunbeds' },
            ]}
          />
          <button type="button">Outside</button>
        </main>
      </HubNavigationProvider>,
    );

    const trigger = screen.getByRole('button', { name: 'Destination pages: Activities' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('[data-tab-panel="sunbeds"]')).toBeNull();

    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const panelSunbeds = document.querySelector<HTMLAnchorElement>('[data-tab-panel="sunbeds"]');
    expect(panelSunbeds).not.toBeNull();

    // Selecting a tab closes the collapsible panel
    fireEvent.click(panelSunbeds!);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('[data-tab-panel="sunbeds"]')).toBeNull();

    // Pressing Escape closes the panel and returns focus to the trigger
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);

    // Clicking outside closes the panel
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }));
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });
});
