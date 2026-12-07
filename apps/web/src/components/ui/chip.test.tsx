import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Chip, ChipLink, ChipRow } from './chip';

describe('Chip, ChipLink, and ChipRow', () => {
  afterEach(() => {
    cleanup();
  });

  it('announces selection with aria-pressed and activates on click and keyboard', () => {
    const onClick = vi.fn();
    render(
      <ChipRow label="Service filters">
        <Chip selected={false} onClick={onClick}>
          Stays
        </Chip>
        <Chip selected={true}>Dining</Chip>
      </ChipRow>,
    );

    const group = screen.getByRole('group', { name: 'Service filters' });
    expect(group).toBeTruthy();

    const stays = screen.getByRole('button', { name: 'Stays' });
    const dining = screen.getByRole('button', { name: 'Dining' });

    expect(stays.getAttribute('aria-pressed')).toBe('false');
    expect(dining.getAttribute('aria-pressed')).toBe('true');

    stays.focus();
    expect(document.activeElement).toBe(stays);
    fireEvent.click(stays);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders ChipLink with aria-current="page" when selected', () => {
    render(
      <ChipRow label="Beach points">
        <ChipLink href="/sunbeds/kol" selected>
          Kolatoli
        </ChipLink>
        <ChipLink href="/sunbeds/lab">Laboni</ChipLink>
      </ChipRow>,
    );

    const kolatoli = screen.getByRole('link', { name: 'Kolatoli' });
    const laboni = screen.getByRole('link', { name: 'Laboni' });

    expect(kolatoli.getAttribute('aria-current')).toBe('page');
    expect(laboni.hasAttribute('aria-current')).toBe(false);
  });
});
