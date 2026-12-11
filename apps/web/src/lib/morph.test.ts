import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  PENDING_MORPH_TTL_MS,
  installMorphReset,
  morphName,
  pendingMorphFor,
  setPendingMorph,
  usePendingMorph,
} from './morph';

afterEach(() => setPendingMorph(null));

describe('morphName', () => {
  it('names a place photo by kind and slug, safe for a view-transition name', () => {
    expect(morphName('destination', 'coxs-bazar')).toBe('destination-photo-coxs-bazar');
    expect(morphName('spot', "laboni beach's")).toBe('spot-photo-laboni-beach-s');
  });

  it('gives a destination and a spot with the same slug different names', () => {
    expect(morphName('destination', 'x')).not.toBe(morphName('spot', 'x'));
  });
});

describe('pending morph', () => {
  it('is shared with subscribers and can be cleared', () => {
    const { result } = renderHook(() => usePendingMorph());
    expect(result.current).toBeNull();
    const next = { name: 'destination-photo-sylhet', photo: '/p.webp', href: '/d/sylhet' };
    act(() => setPendingMorph(next));
    expect(result.current).toEqual(next);
    act(() => setPendingMorph(null));
    expect(result.current).toBeNull();
  });
});

describe('pendingMorphFor', () => {
  const pending = {
    name: 'destination-photo-sylhet',
    photo: '/s.webp',
    href: '/d/sylhet?date=2026-12-20',
    from: '/',
    at: 1_000,
  };

  it("applies on the card's target page, ignoring the query", () => {
    expect(pendingMorphFor(pending, '/d/sylhet', 2_000)).toBe(true);
  });

  it('applies while the path still reads the page the card was pressed on', () => {
    expect(pendingMorphFor(pending, '/', 2_000)).toBe(true);
  });

  it('ignores other pages and stale presses', () => {
    expect(pendingMorphFor(pending, '/d/rangamati', 2_000)).toBe(false);
    expect(pendingMorphFor(pending, '/d/sylhet', 1_000 + PENDING_MORPH_TTL_MS + 1)).toBe(false);
    expect(pendingMorphFor(null, '/d/sylhet')).toBe(false);
  });
});

describe('installMorphReset', () => {
  it('clears the pending photo when another link is clicked, not when a card is', () => {
    installMorphReset();
    const card = document.createElement('a');
    card.href = '/d/sylhet';
    card.setAttribute('data-place-card', 'destination');
    const other = document.createElement('a');
    other.href = '/trips';
    document.body.append(card, other);
    const next = { name: 'destination-photo-sylhet', photo: '/s.webp', href: '/d/sylhet' };

    setPendingMorph(next);
    card.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    let seen: unknown;
    const { result } = renderHook(() => usePendingMorph());
    seen = result.current;
    expect(seen).toEqual(next);

    act(() => {
      other.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    expect(result.current).toBeNull();
    card.remove();
    other.remove();
  });
});
