import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Tabs } from './tabs';

afterEach(cleanup);

const ITEMS = [
  { id: 'all', label: 'All' },
  { id: 'stays', label: 'Stays' },
  { id: 'food', label: 'Food' },
];

describe('Tabs', () => {
  it('marks the active tab and gives only it a tab stop', () => {
    render(<Tabs label="Services" items={ITEMS} value="stays" onChange={() => {}} />);
    const tabs = screen.getAllByRole('tab');
    expect(screen.getByRole('tablist').getAttribute('aria-label')).toBe('Services');
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
    expect(tabs.map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
  });

  it('moves with arrow keys, wraps, and supports Home and End', () => {
    const onChange = vi.fn();
    render(<Tabs label="Services" items={ITEMS} value="all" onChange={onChange} />);
    const [all] = screen.getAllByRole('tab');
    fireEvent.keyDown(all!, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('stays');
    fireEvent.keyDown(all!, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('food');
    fireEvent.keyDown(all!, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith('food');
    fireEvent.keyDown(all!, { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith('all');
  });

  it('moves focus to the newly selected tab', () => {
    const { rerender } = render(
      <Tabs label="Services" items={ITEMS} value="all" onChange={() => {}} />,
    );
    const [all] = screen.getAllByRole('tab');
    all!.focus();
    fireEvent.keyDown(all!, { key: 'ArrowRight' });
    rerender(<Tabs label="Services" items={ITEMS} value="stays" onChange={() => {}} />);
    expect(document.activeElement?.textContent).toBe('Stays');
  });

  it('selects on click and draws one sliding pill under the active tab', () => {
    const onChange = vi.fn();
    const { container } = render(
      <Tabs label="Services" items={ITEMS} value="all" onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Food' }));
    expect(onChange).toHaveBeenCalledWith('food');
    expect(container.querySelectorAll('[data-pill]').length).toBe(1);
  });
});

describe('TabLinks (URL-driven tabs)', () => {
  it('is a labelled nav of links with the current one marked and one pill', async () => {
    const { TabLinks } = await import('./tabs');
    const { container } = render(
      <TabLinks
        label="Trip views"
        items={[
          { id: 'upcoming', label: 'Upcoming', href: '/trips' },
          { id: 'requests', label: 'Requests', href: '/trips?tab=requests', count: 2 },
        ]}
        value="requests"
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'Trip views' });
    const links = nav.querySelectorAll('a');
    expect(links.length).toBe(2);
    expect(links[1]!.getAttribute('aria-current')).toBe('page');
    expect(links[0]!.getAttribute('aria-current')).toBeNull();
    expect(links[1]!.textContent).toContain('2');
    expect(container.querySelectorAll('[data-pill]').length).toBe(1);
  });
});
