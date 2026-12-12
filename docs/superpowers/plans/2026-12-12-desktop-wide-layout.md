# Desktop Wide Layout (Option A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate blank left/right desktop margins and tall single-column stacks across Coastline tourist pages by moving discovery/hub/list containers to `1440px`, upgrading browse grids to 4 columns (3 columns for Photographers, 6 columns for services), and converting Sunbeds, Search, Help, and Trips to 2-column desktop splits while keeping Checkout/Forms/Legal narrow.

**Architecture:** Bump the shared container width (`Container`, `.page`, `PlaceBar`, `ServiceNavBar`, and hub/hero panels) from `1200px` to `1440px` (`16 / 24 / 32 / 40px` side padding), then refine each page's internal grid and split layout using existing Coastline v3 role tokens.

**Tech Stack:** Next.js App Router, React 19, TypeScript, Tailwind CSS v4, Vitest, agent-browser.

## Global Constraints
- Light theme only (`bg-bg`, `bg-surface`, `bg-surface-alt`, `ring-line`, `text-ink`, `text-muted`, `bg-action-bg`, `text-action-fg`). Never add dark styles, raw hex in components, glass behind body text, emoji icons, or a Saved feature.
- Preserve EN and BN strings without truncation; keep touch targets >= 44px; keep mobile 360px-first with zero horizontal overflow.
- Keep Flow / Checkout / Forms / Legal pages (`/terms`, `/privacy`, `/about`, `/checkout/[draft]`, `/l/[listing]/book`) narrow (`max-w-3xl` / `640px` + summary).
- Do not modify `apps/web/next-env.d.ts`.

## Tasks
- [ ] Task 1: Bump global desktop container `1200px` -> `1440px` (`DESIGN.md`, `docs/design.md`, `globals.css`, `container.tsx`, `place-bar.tsx`, `service-nav-bar.tsx`, landing/hero/planner/nearby containers).
- [ ] Task 2: Home / Explore (`/`) desktop balance (`ContinueRow`, `ServiceChips` 6-col grid, `PlanBand` 2-col route preview).
- [ ] Task 3: Destination Hub (`/d/[d]` & `/d/[d]/book`) grid balance + blank `/book` fix (`ServiceTileGrid` 6-col, `CardRow` 4-col, `DestinationSupport` `hideHeading`, `ScrollReveal` fix).
- [ ] Task 4: Service Lists (`service-list.tsx` 4-col, `rides-directory.tsx` 4-col, `marketplace.tsx` 3-col).
- [ ] Task 5: Sunbeds 2-column desktop workspace (`sunbed-picker.tsx` sticky map left + controls/grid/inline Reserve right).
- [ ] Task 6: Help Hub 2-column desktop split (`help/page.tsx`, `help-hub.tsx`).
- [ ] Task 7: Search (`/search`) & Trips (`/trips`) desktop splits.
- [ ] Verification: `typecheck`, `test`, `impeccable detect`, and `agent-browser` screenshots at `1600x960` and `375x812`.
