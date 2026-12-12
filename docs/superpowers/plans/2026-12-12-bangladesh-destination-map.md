# Interactive Bangladesh Destination Map — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an interactive, light-only v3 SVG Bangladesh destination map with an independent 22-destination bilingual catalog merged with live backend destinations, embedded inside `DestinationsSection` (`Map | List` toggle, Map default) on `/` and `/destinations`, plus a `"Pick on map"` shortcut from the home hero.

**Architecture:**
1. Pure data & projection module `apps/web/src/lib/bangladesh-destinations.ts` projects `(latitude, longitude)` onto `apps/web/src/lib/bangladesh-districts.json` (`viewBox="-10 -10 448 632"`), nudges overlapping pins deterministically, and merges the 22-destination curated catalog with live `DestinationSummaryDto[]`.
2. `apps/web/src/components/landing/bangladesh-destination-map.tsx` renders the filter bar, 64-district / 8-division SVG map with Flag Green live pins and muted coming-soon pins, a floating `.glass` tooltip on hover/focus, and a solid `bg-surface` side preview card (stacked below the map on mobile).
3. `apps/web/src/components/landing/destinations-section.tsx` adds a segmented `Map | List` toggle (default `'map'`, listening for `coastline:open-destination-map`) while preserving `DestinationCard` rail/grid in `List` mode; `apps/web/src/components/landing/scenic-hero.tsx` adds a subtle `"Pick on map"` shortcut.

**Tech Stack:** Next.js 16.4, React 19, TypeScript 5.9, Tailwind CSS v4, Vitest 3.2 + Testing Library.

**Spec:** [2026-12-12-bangladesh-destination-map-design.md](../specs/2026-12-12-bangladesh-destination-map-design.md)

## Global Constraints
- Light theme only (`apps/web/DESIGN.md`): no dark classes, no `dl-*`, no `glass-*`.
- `.glass` ONLY on the floating hover tooltip over the map.
- Red Sun (`#E8303F`) ONLY as the small inner marker dot on active/hovered live pins.
- No emoji icons; use icons exported from `@/components/ui/icons`.
- Touch targets `min-h-11` (44px) on buttons/chips/tabs; transparent `r={16}` SVG hit circle on every pin.
- Bilingual (`en` / `bn`) across all labels and destination details.
- Curated-only destinations MUST NOT render `<a href="/d/...">`.

## Review Focus
1. Live non-district destination (`sundarbans`) projects inside the southern mangrove delta and renders as a live `<a href="/d/sundarbans">` pin.
2. Unknown future admin-added live destination appears automatically on the map at its projected lat/lng as a live `<a href="/d/<slug>">` pin.
3. Search/division filter with zero matching results renders an empty state with a `"Reset filters"` button.
4. Touch/mobile tap on a live pin previews it in the card without immediately navigating.
5. `scenic-hero.test.tsx` continues to pass completely.

---

### Task 1: Projection Math, Curated Catalog & Merge Helper (TDD)
- [ ] Write `apps/web/src/lib/bangladesh-destinations.test.ts`
- [ ] Run test to verify failure
- [ ] Implement `apps/web/src/lib/bangladesh-destinations.ts`
- [ ] Run test to verify pass

### Task 2: `BangladeshDestinationMap` Component (TDD)
- [ ] Write `apps/web/src/components/landing/bangladesh-destination-map.test.tsx`
- [ ] Run test to verify failure
- [ ] Implement `apps/web/src/components/landing/bangladesh-destination-map.tsx`
- [ ] Run test to verify pass

### Task 3: Integrate into `DestinationsSection` & `DroneStage`
- [ ] Update `apps/web/src/components/landing/destinations-section.tsx`
- [ ] Update `apps/web/src/components/landing/scenic-hero.tsx`
- [ ] Update `apps/web/src/components/landing/scenic-hero.test.tsx`

### Task 4: Verification & Quality Checks
- [ ] Run `pnpm --filter @coastline/web test`
- [ ] Run `pnpm typecheck`
- [ ] Run `.claude/skills/impeccable/scripts/impeccable detect` on changed UI files
