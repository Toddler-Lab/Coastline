# Tour Planner Booking Persistence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ensure a Tour Planner route (Start A, checkpoints, End B) persists in `sessionStorage` across **Book** navigation and **Back to planner**, and ensure checkpoint **Book** links use valid `/l/...` URLs.

**Architecture:** Replace the mutable `sessionHydratedRef` guard in `TourPlannerStudio` with a `sessionHydrated` React state flag so `savePlannerSession` never runs before restored state commits (including under React StrictMode). Pass optional `bookHref` on timeline checkpoints from `TourPlannerStudio` to `PlannerRouteTimeline` and remove dead `/listings/<id>` fallbacks.

**Tech Stack:** Next.js App Router, React 19 (StrictMode enabled), TypeScript, Vitest + Testing Library, `agent-browser` CLI.

**Spec:** `docs/superpowers/specs/2026-12-13-planner-booking-persistence-design.md`

## Global Constraints

- Preserve existing `TourCheckpointDto` contract in `@coastline/api-contracts` (no breaking schema changes).
- Keep single-tab navigation with `?from=plan` via `withPlannerReturnQuery`.
- Only report tests/checks as passing after running them on the final edit.

## Review Focus

- React StrictMode double-mount on `/plan` with an existing `coastline:planner:route:v1` payload must preserve the full route (`origin`, `checkpoints`, `destination`) in both `sessionStorage` and rendered DOM.
- Empty/first-visit `/plan` (no `sessionStorage` entry) must still allow setting/clearing routes and persisting subsequent edits.
- Checkpoints that are `COASTLINE_LISTING` with `bookHref` (e.g. `/l/hotel-sayeman-beach-resort/book`) must render `Book` with `?from=plan`, never `/listings/<id>`.
- Checkpoints without `bookHref` (e.g. OSM places or spots without booking) must not render a broken `Book` link.
- `PlannerAlongRouteList` must not emit `/listings/<id>` when `source.url` is absent.

---

### Task 1: Fix `sessionStorage` hydration/save race in `TourPlannerStudio`

**Files:**
- Modify: `apps/web/src/components/planner/tour-planner-studio.tsx:220-251`
- Test: `apps/web/src/components/planner/tour-planner-studio.test.tsx`

**Interfaces:**
- Consumes: `loadPlannerSession`, `savePlannerSession`, `PLANNER_SESSION_STORAGE_KEY` from `./planner-session`
- Produces: StrictMode-safe `sessionHydrated` state gating `savePlannerSession` in `TourPlannerStudio`

- [ ] **Step 1: Write the failing StrictMode persistence test**

In `apps/web/src/components/planner/tour-planner-studio.test.tsx`, add a test:

```tsx
it('preserves pre-existing sessionStorage route across React StrictMode mount', async () => {
  setDesktop(true);
  const seeded = {
    activeRegion: 'coxs-bazar',
    origin: MOCK_PLACE_A,
    checkpoints: [
      {
        ...MOCK_PLACE_A,
        id: 'hotel:sayeman',
        name: 'Sayeman Beach Resort',
        sourceName: 'Coastline',
        listingPublicId: 'LST-STAY-1',
        bookHref: '/l/hotel-sayeman-beach-resort/book',
      },
    ],
    destination: MOCK_PLACE_B,
  };
  window.sessionStorage.setItem(PLANNER_SESSION_STORAGE_KEY, JSON.stringify(seeded));

  render(
    <StrictMode>
      <LanguageProvider>
        <TourPlannerStudio initialCatalog={EMPTY_CATALOG} />
      </LanguageProvider>
    </StrictMode>,
  );

  await waitFor(() => {
    expect(screen.getByText('Laboni Beach')).toBeInTheDocument();
    expect(screen.getByText('Sayeman Beach Resort')).toBeInTheDocument();
    expect(screen.getByText('Inani Beach')).toBeInTheDocument();
  });

  const saved = JSON.parse(window.sessionStorage.getItem(PLANNER_SESSION_STORAGE_KEY) || '{}');
  expect(saved.origin?.name).toBe('Laboni Beach');
  expect(saved.checkpoints).toHaveLength(1);
  expect(saved.destination?.name).toBe('Inani Beach');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test -- src/components/planner/tour-planner-studio.test.tsx`
Expected: FAIL because `sessionHydratedRef` allows the initial `null / [] / null` state to overwrite `sessionStorage` before StrictMode's second mount reads it.

- [ ] **Step 3: Replace `sessionHydratedRef` with `sessionHydrated` state in `apps/web/src/components/planner/tour-planner-studio.tsx`**

Replace `const sessionHydratedRef = useRef(false);` with `const [sessionHydrated, setSessionHydrated] = useState(false);`, call `setSessionHydrated(true);` at the end of the restore `useEffect`, and gate the save `useEffect` on `if (!sessionHydrated) return;` (with `[sessionHydrated, activeRegion, origin, checkpoints, destination]` deps).

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @coastline/web test -- src/components/planner/tour-planner-studio.test.tsx`
Expected: PASS

---

### Task 2: Fix checkpoint `Book` links in `PlannerRouteTimeline` and `PlannerAlongRouteList`

**Files:**
- Modify: `apps/web/src/components/planner/planner-route-timeline.tsx:22-25,230-236`
- Modify: `apps/web/src/components/planner/planner-along-route-list.tsx:117-122`
- Modify: `apps/web/src/components/planner/tour-planner-studio.tsx:264-265,672-676`
- Test: `apps/web/src/components/planner/planner-workspace-components.test.tsx`

**Interfaces:**
- Consumes: `withPlannerReturnQuery` from `./planner-session`
- Produces: `PlannerTimelineCheckpoint = TourCheckpointDto & { bookHref?: string | null }` in `planner-route-timeline.tsx`

- [ ] **Step 1: Write the failing test for checkpoint `Book` links**

In `apps/web/src/components/planner/planner-workspace-components.test.tsx`, add tests asserting:
1. A checkpoint with `bookHref: '/l/hotel-sayeman-beach-resort/book'` renders a `Book` link pointing to `/l/hotel-sayeman-beach-resort/book?from=plan`.
2. A checkpoint with `kind: 'COASTLINE_LISTING'`, `listingPublicId: 'pub-inani-1'`, and no `bookHref` does **not** render a `/listings/pub-inani-1` link.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test -- src/components/planner/planner-workspace-components.test.tsx`
Expected: FAIL because `PlannerRouteTimeline` ignores `cp.bookHref` and emits `/listings/pub-inani-1?from=plan`.

- [ ] **Step 3: Update `PlannerRouteTimeline`, `PlannerAlongRouteList`, and `TourPlannerStudio`**

1. In `apps/web/src/components/planner/planner-route-timeline.tsx`:
   - Export `type PlannerTimelineCheckpoint = TourCheckpointDto & { bookHref?: string | null };` and type `PlannerRouteTimelineProps.checkpoints` as `PlannerTimelineCheckpoint[]`.
   - Compute `const cpBookHref = cp.bookHref ? withPlannerReturnQuery(cp.bookHref) : null;`.
2. In `apps/web/src/components/planner/tour-planner-studio.tsx`:
   - Build `timelineCheckpoints` from `checkpoints`: `{ ...toCheckpointDto(cp), bookHref: cp.bookHref ?? cp.href ?? null }` when `cp.sourceName === 'Coastline' || Boolean(cp.listingPublicId)` (otherwise `bookHref: null`), and pass `checkpoints={timelineCheckpoints}` to `<PlannerRouteTimeline />`.
3. In `apps/web/src/components/planner/planner-along-route-list.tsx`:
   - Change `rawBookHref` to `candidate.source.url ?? null` (removing the dead `/listings/${candidate.listingPublicId}` fallback).

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @coastline/web test -- src/components/planner/planner-workspace-components.test.tsx src/components/planner/tour-planner-studio.test.tsx`
Expected: PASS

---

### Task 3: Verify full planner suite and `agent-browser` round-trip

**Files:**
- Test only (no code edits)

- [ ] **Step 1: Run all planner unit/component tests and typecheck**

Run: `pnpm --filter @coastline/web test -- src/components/planner` and `pnpm --filter @coastline/web typecheck`
Expected: All tests and typecheck pass.

- [ ] **Step 2: Verify in `agent-browser`**

1. Open `http://localhost:3000/plan`, create route (Start + Checkpoint + End), verify `sessionStorage` is populated.
2. Navigate to `/l/hotel-sayeman-beach-resort/book?from=plan` (or click `Book` on a listed place).
3. Click **Back to planner**.
4. Verify `sessionStorage` still holds the full route and the UI renders Start, Checkpoint, End, and enabled **Share with Hired Ride**.
