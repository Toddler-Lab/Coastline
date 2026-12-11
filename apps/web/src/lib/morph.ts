'use client';

import { useSyncExternalStore } from 'react';

/**
 * Card-to-hero morph (design.md §3.6, WP-47). A card photo and the hero it opens share a React
 * `<ViewTransition>` name, so the browser morphs one into the other.
 *
 * Visitor routes stream behind `loading.tsx`, so the real hero is not in the navigation's first
 * commit and could not pair with the card. The card therefore records the photo it opens; the hub
 * skeleton renders that photo under the same name, which pairs at once, and the real hero then
 * takes its place in the same box.
 */
export type MorphKind = 'destination' | 'spot';

/** The shared view-transition name for a place's photo. */
export function morphName(kind: MorphKind, slug: string): string {
  return `${kind}-photo-${slug.replace(/[^a-z0-9-]/gi, '-')}`;
}

export interface PendingMorph {
  name: string;
  photo: string;
  /** The page the card opens; the skeleton uses the photo only while loading this page. */
  href: string;
  /** The page the card was pressed on (the path can still read this while the skeleton renders). */
  from?: string;
  /** When the card was pressed (ms). */
  at?: number;
}

/** A pending photo older than this is ignored (the navigation was abandoned or failed). */
export const PENDING_MORPH_TTL_MS = 10_000;

/** Whether the hub skeleton at `pathname` should show this pending photo. */
export function pendingMorphFor(
  pending: PendingMorph | null,
  pathname: string,
  now = Date.now(),
): boolean {
  if (!pending) return false;
  if (pending.at !== undefined && now - pending.at > PENDING_MORPH_TTL_MS) return false;
  const target = pending.href.split('?')[0];
  return pathname === target || (pending.from !== undefined && pathname === pending.from);
}

let pending: PendingMorph | null = null;
const listeners = new Set<() => void>();

/** Called by a card when it is pressed, before the navigation starts. */
export function setPendingMorph(next: PendingMorph | null): void {
  pending = next;
  if (!next) placeholderShown = null;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The name the hub skeleton last showed a card's photo under. The real hero then settles over that
 * copy; if the page arrived before any skeleton, it pairs with the card directly and morphs.
 */
let placeholderShown: string | null = null;

export function markPlaceholderShown(name: string | null): void {
  placeholderShown = name;
}

export function placeholderWasShown(name: string): boolean {
  return placeholderShown === name;
}

/** The photo a card is morphing into the next hero, if any. */
export function usePendingMorph(): PendingMorph | null {
  return useSyncExternalStore(
    subscribe,
    () => pending,
    () => null,
  );
}

let resetInstalled = false;

/**
 * Clears the pending photo when any link other than a place card is clicked, so a later
 * navigation never shows an earlier card's photo in its skeleton. Installed once, by the first
 * card that mounts.
 */
export function installMorphReset(): void {
  if (resetInstalled || typeof document === 'undefined') return;
  resetInstalled = true;
  document.addEventListener(
    'click',
    (event) => {
      const link = (event.target as Element | null)?.closest?.('a[href]');
      if (link && !link.hasAttribute('data-place-card')) setPendingMorph(null);
    },
    true,
  );
}
