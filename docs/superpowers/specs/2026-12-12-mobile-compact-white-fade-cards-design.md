# Mobile Compact Cards & Scale Design

**Date:** 2026-12-12
**Status:** Approved & Implemented

## Intent & Why
Listing cards on smartphones (~375px wide) previously consumed ~430px vertically (one card per viewport) and stamped redundant service-type chips (`Stay`, `Food`, `Things to do`) over every card image even when the user had already selected that service tab. Tightening mobile chrome (`< 640px`) and card photo height doubles visible content on phones while preserving Coastline's original edge-to-edge card layout.

## Key Decisions
1. **Compact Edge-to-Edge Card Layout** (`HotelCard`, `VenueCard`, `SpotCard`, `ActivityCard`):
   - Shorter edge-to-edge photo container (`h-40 sm:h-44`) clipped cleanly by the card's outer `rounded-2xl sm:rounded-lg` corners, sitting directly above the card body.
   - Star rating / new badge floats top-right on the photo (`bg-white/90 backdrop-blur-sm`) so hotel and activity titles get full width.
2. **Service Type Badge Rule (`showTypeBadge`)**:
   - Default `showTypeBadge = false` on `HotelCard`, `VenueCard`, `SpotCard`, and `ActivityCard`.
   - Single-category lists and section-headed rails omit the redundant chip; mixed feeds (e.g. `DestinationBook` "Popular" rail) pass `showTypeBadge`.
   - Removed the second top-right `modeLabel` glass pill on `ActivityCard`.
3. **Mobile-Only Scale Tightening (`< 640px`, desktop `sm+` unchanged)**:
   - Filter chips (`Chip`, `ChipLink`): `h-9 px-3 text-xs` on phones -> `sm:h-11 sm:px-4 sm:text-label`.
   - `ServiceNavBar`: tighter mobile gap (`gap-3.5 sm:gap-5`) and tab height (`min-h-10 sm:min-h-11`).
   - `PageHeader`: tighter mobile bottom margin, back link, heading clamp, and subtitle.
   - `ServiceTile`, `ServiceTileGrid`, `CardRow`, `CardRowItem`, `RowLink`, and `SunbedPointCard`: compact mobile padding, `size-9` icon badges, and `gap-3` grids.
