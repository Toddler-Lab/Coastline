# Tour Planner Booking Persistence — Short Design

**Date:** 2026-12-13  
**Approach:** Option 1 — Fix same-tab `sessionStorage` hydration + checkpoint `bookHref`

## Intent & Why

When a visitor builds a route (Start A, checkpoints, End B) in `/plan` and clicks **Book** on a listed place, they navigate to `/l/<slug>/book?from=plan` and then return via **Back to planner** (`/plan`). Currently, returning to `/plan` wipes their route.

## Root Causes

1. **Hydration/save race (`tour-planner-studio.tsx`):** The mount restore `useEffect` sets `sessionHydratedRef.current = true` synchronously while queuing `setOrigin`, `setCheckpoints`, and `setDestination`. The save `useEffect` runs in the same commit with the initial `null / [] / null` state and overwrites `sessionStorage`, which React StrictMode's second mount then reads as empty.
2. **Broken checkpoint Book URL (`planner-route-timeline.tsx`):** `TourPlannerStudio` passes `TourCheckpointDto[]` (which has no `bookHref`) to `PlannerRouteTimeline`, and the timeline falls back to `/listings/<listingPublicId>` (a 404 route; Coastline listing routes are `/l/<slug>` and `/l/<slug>/book`).

## Decisions

- **Same-tab persistence:** Gate `savePlannerSession` on React state `sessionHydrated` (set in the same batched update as the restored route) so initial empty state never overwrites `sessionStorage`.
- **Checkpoint Book links:** Extend `PlannerRouteTimeline`'s checkpoint item type with optional `bookHref?: string | null` and pass `bookHref: cp.bookHref ?? cp.href ?? null` for Coastline-listed checkpoints from `TourPlannerStudio`. Remove dead `/listings/...` fallbacks in `PlannerRouteTimeline` and `PlannerAlongRouteList`.

## Constraints & Non-Goals

- Keep single-tab navigation (`Book` → `/l/.../book?from=plan` → `PlannerReturnBar` → `/plan`).
- No new backend endpoints or `TourCheckpointDto` schema changes in `@coastline/api-contracts`.
