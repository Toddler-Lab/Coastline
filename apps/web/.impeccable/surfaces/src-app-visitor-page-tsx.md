---
version: 1
slug: "src-app-visitor-page-tsx"
primary_target: "src/app/(visitor)/page.tsx"
related_targets: ["src/app/(visitor)/layout.tsx"]
---

## Scope

Visitor surfaces of Coastline, starting with Explore (`/`) and the shared component kit. Mode: Persuade on hub pages (Explore, destination, spot), Operate on lists, detail, flows and portals. Deliverable this round: a high-fidelity preview (`public/design-preview/`) for approval, then docs and DESIGN.md.

## Direction contract

THESIS: Real Bangladesh photographs lead; a calm, rounded, light product UI floats above them on frosted glass, and every touch answers with depth and motion. Refuses both the themed costume and a flat template grid.

OWN-WORLD: Cool white ground (#F7F8F6), solid white content cards with 20–28 px radii and soft three-level shadows; frosted white glass (blur, 1 px inner highlight) only on floating layers: top bar, place bar, bottom bar, sheets, the hero search pill, map controls. Brand flag green #006A4E for actions; the flag's red sun #E8303F only as a small dot: logo, Help, emergency, you-are-here. Figtree for English, Baloo Da 2 for Bangla headings, Noto Sans Bengali for Bangla body.

STORY: A visitor sees a real place, understands Coastline books everything there, searches a destination and dates, and lands on a hub where each service is one tap away. Every press visibly responds; nothing is ever silent while loading.

FIRST VIEWPORT: Full-bleed rounded photo stage (3D map in production) with a glass search pill centred low: Where · Spot · When · Search. Headline above it at left, a row of destination photo chips beneath; glass top bar with Explore · Plan · Trips · Inbox, Help (red dot), language, account.

FORM: seed: none (pinned) — user's words: "Airbnb, Animation, Transition, Glassmorphism, rounded corners", "Subtle touches" of Bangladesh, "Not enough real photos", "Too artsy / themed".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Signature interaction: a pressed photo card sinks, then its photo morphs (shared element) into the next page's hero while the progress line runs along the top bar.
Motion grammar: springs for movement (sheets, cards, tabs), 160–320 ms exponential ease-out for fades; press = scale 0.97 + shadow drop; hover = lift + 2–4° tilt toward pointer; skeletons shimmer once per 1.4 s; reduced motion swaps every move for a fade.
