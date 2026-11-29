import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SectionTabs } from './section-tabs';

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
});
