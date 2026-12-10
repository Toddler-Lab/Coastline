---
name: Coastline
description: Real Bangladesh places first; a calm, rounded, light product UI floats above them on frosted glass.
colors:
  ground: "#F7F8F6"
  surface: "#FFFFFF"
  surface-sunk: "#F0F3F1"
  ink: "#14201B"
  muted: "#56625C"
  line: "#E2E7E4"
  flag-green: "#006A4E"
  flag-green-press: "#00523C"
  flag-green-soft: "#E2F1EB"
  on-brand: "#FFFFFF"
  sun-red: "#E8303F"
  danger: "#B8152E"
  danger-soft: "#FDE4E7"
  warn: "#8A5A00"
  warn-soft: "#FFF1D6"
  ok: "#1C7A43"
  ok-soft: "#E3F4EA"
  photo-shade: "#081410"
  glass: "rgb(255 255 255 / 0.72)"
  glass-strong: "rgb(255 255 255 / 0.86)"
  field-pill: "rgb(255 255 255 / 0.94)"
typography:
  display:
    fontFamily: "Figtree, 'Noto Sans Bengali', system-ui, sans-serif"
    fontSize: "clamp(40px, 5.4vw, 76px)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.035em"
  display-bn:
    fontFamily: "'Baloo Da 2', 'Noto Sans Bengali', Figtree, sans-serif"
    fontSize: "clamp(40px, 5.4vw, 76px)"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "0em"
  headline:
    fontFamily: "Figtree, 'Noto Sans Bengali', system-ui, sans-serif"
    fontSize: "clamp(26px, 3vw, 36px)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  headline-bn:
    fontFamily: "'Baloo Da 2', 'Noto Sans Bengali', Figtree, sans-serif"
    fontSize: "clamp(26px, 3vw, 36px)"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0em"
  title:
    fontFamily: "Figtree, 'Noto Sans Bengali', system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Figtree, 'Noto Sans Bengali', system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  body-bn:
    fontFamily: "'Noto Sans Bengali', Figtree, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Figtree, 'Noto Sans Bengali', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.2
  caption:
    fontFamily: "Figtree, 'Noto Sans Bengali', system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.35
rounded:
  sm: "12px"
  control: "14px"
  button: "16px"
  md: "18px"
  float: "24px"
  lg: "28px"
  xl: "36px"
  pill: "99px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "22px"
  xl: "28px"
  gutter: "24px"
  section: "72px"
  container: "1200px"
components:
  button-primary:
    backgroundColor: "{colors.flag-green}"
    textColor: "{colors.on-brand}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "0 22px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.flag-green-press}"
    textColor: "{colors.on-brand}"
  button-primary-lg:
    backgroundColor: "{colors.flag-green}"
    textColor: "{colors.on-brand}"
    rounded: "20px"
    padding: "0 28px"
    height: "64px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "0 22px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.surface-sunk}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.flag-green}"
    rounded: "{rounded.button}"
    padding: "0 22px"
    height: "48px"
  button-ghost-hover:
    backgroundColor: "{colors.flag-green-soft}"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.button}"
    padding: "0 22px"
    height: "48px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    padding: "0 16px"
    height: "52px"
  card-listing:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "16px 18px 18px"
  card-destination:
    backgroundColor: "{colors.surface-sunk}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.lg}"
  chip-service:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "20px"
    padding: "8px 20px 8px 8px"
    height: "56px"
  chip-service-selected:
    backgroundColor: "{colors.flag-green}"
    textColor: "{colors.on-brand}"
  tag-chip:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "30px"
  status-ok:
    backgroundColor: "{colors.ok-soft}"
    textColor: "{colors.ok}"
    rounded: "{rounded.pill}"
    padding: "0 10px"
    height: "28px"
  status-warn:
    backgroundColor: "{colors.warn-soft}"
    textColor: "{colors.warn}"
    rounded: "{rounded.pill}"
    padding: "0 10px"
    height: "28px"
  status-bad:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger}"
    rounded: "{rounded.pill}"
    padding: "0 10px"
    height: "28px"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  nav-item-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  search-pill:
    backgroundColor: "{colors.field-pill}"
    rounded: "{rounded.float}"
    padding: "8px"
    width: "940px"
  hero-chip:
    backgroundColor: "{colors.field-pill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 18px 0 6px"
    height: "52px"
  rail-button:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "44px"
  tab-active:
    backgroundColor: "{colors.flag-green}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  top-bar:
    backgroundColor: "{colors.glass}"
    rounded: "{rounded.float}"
    height: "68px"
  sheet:
    backgroundColor: "{colors.glass}"
    rounded: "{rounded.lg}"
    width: "560px"
---

# Design System: Coastline

## Overview

**Creative North Star: "Glass Over Real Places"**

Coastline is a light, calm product UI laid over real photographs of Bangladesh. The photograph is always the loudest thing on screen: full-bleed, deeply rounded photo stages carry the first viewport, destination cards are photographs first and labels second, and the UI around them stays quiet, white and rounded. Everything that floats (the top bar, the destination place bar, the mobile bottom bar, sheets, map controls, rail arrows, toasts and the small chips that sit on photographs) is frosted white glass with a one-pixel inner highlight. Everything that holds content (listing cards, panels, the plan band, tickets) is solid white on a cool off-white ground.

Bangladesh is present as subtle touches, never as costume: the flag's green is the single action colour, the flag's red sun appears only as a small dot, Bangla text has its own rounded display face, and the photographs are of real places with credits. The look is in the spirit of Airbnb (booking clarity, generous radii, warm motion), not a themed world: craft patterns, poster art and cartographic ornament were reviewed and rejected.

Every touch answers. A press sinks the element, a hover lifts it and (on a fine pointer) tilts it a few degrees toward the pointer, a pending action swaps its label for a spinner without changing width, navigation runs a green progress line along the bottom of the top bar, and loading content appears as shimmering skeletons. Movement uses springs; fades use an exponential ease-out. Low-power and slow-network devices get a lighter version automatically, and reduced-motion users get short fades in place of every movement.

**Key Characteristics:**
- Light theme only; cool off-white ground, solid white content, frosted white glass only on floating layers; the hero search pill is a near-solid white field pill.
- One action colour (flag green); red sun only as a dot.
- Figtree for English, Baloo Da 2 for Bangla headings, Noto Sans Bengali for Bangla body.
- Generous, nested radii: 36 px stages, 28 px cards and sheets, 24 px floating bars, 14 to 20 px controls.
- Three soft shadow levels from one overhead light, tinted with the ink colour.
- Spring motion, press scale about 0.97, width-stable pending buttons, top-bar progress line, shimmer skeletons, shared-element photo morph between card and hero.

## Colors

A cool, near-neutral light palette with one saturated action green and one tiny red accent, both taken from the Bangladesh flag.

### Primary
- **Flag Green** (#006A4E): the only action colour. Primary buttons, the selected tab pill in the place bar, the selected service chip, the active bottom-bar item, links, the navigation progress line, booking step fills, focus rings (mixed 55% with white), the unread badge.
- **Deep Flag Green** (#00523C): hover and pressed state of green buttons; text on the soft green (selection, avatar initials).
- **Paddy Mist** (#E2F1EB): soft green wash for icon tiles in service chips, the ghost button hover, the active bottom-bar pill, text selection and the outer focus halo on inputs.

### Secondary
- **Red Sun** (#E8303F): an accent, never a surface. Appears only as a small dot or marker: the sun in the logo mark, the dot on the Help button (10 px with a 4 px 16% halo), the you-are-here dot in the hero place tag, and the destination marker on maps.

### Tertiary (status)
- **Alarm Red** (#B8152E) on **Alarm Blush** (#FDE4E7): errors, cancelled state, destructive buttons. This is the red for text; Red Sun is too light for text.
- **Monsoon Amber** (#8A5A00) on **Amber Wash** (#FFF1D6): warnings and "awaiting" states. Safety alerts use a related warm panel (#FFF6E3, 1 px #F1DDAF edge, #5C3D00 text).
- **Tea Green** (#1C7A43) on **Tea Wash** (#E3F4EA): confirmed and paid states, the success toast mark.

### Neutral
- **Morning Haze** (#F7F8F6): page ground and `theme-color`.
- **White** (#FFFFFF): every content card, panel, input and button-secondary surface.
- **Sunk Haze** (#F0F3F1): placeholder fill behind photos and skeleton bars, secondary-button hover.
- **Mangrove Ink** (#14201B): all primary text; also the tint of every shadow, glass hairline and hover wash (at 5 to 18% alpha).
- **Slate Reed** (#56625C): secondary text, inactive nav items, notes and helper text.
- **Hairline** (#E2E7E4): 1 px inset card edges, input strokes, dividers, dashed total rules.
- **Photo Shade** (#081410): the only colour used for photo scrims, as gradients from 0 to 72% alpha so white text reads on any photograph. The home hero adds a radial pool (up to 55%) centred on the headline area.
- **Glass** (white at 72%) and **Glass Strong** (white at 86%): floating-layer fills, always with backdrop blur (saturate 1.7, blur 22 px).
- **Field Pill** (white at 94%): the hero search pill only. It sits over the busiest part of the photograph and carries form fields, so it is near-solid for legibility; it keeps the glass edge highlight and Level 2 shadow but reads as a white surface, not glass. Placeholders inside it are Slate Reed.

### Named Rules
**The Sun Dot Rule.** Red Sun is a dot, a marker or the logo's sun, never a fill, a button, a badge background or text. If it is wider than a map pin, it is wrong.

**The One Green Rule.** Flag Green means "act" or "you are here in the UI". Nothing decorative is green; selected, active, progress and primary action are.

**The Shade-Not-Overlay Rule.** Text on photographs sits on a Photo Shade gradient (bottom-weighted, up to 72%, with a radial pool behind a headline), never on a coloured overlay or a blurred card.

## Typography

**Display Font:** Figtree (with Noto Sans Bengali, system-ui, sans-serif)
**Body Font:** Figtree for English; Noto Sans Bengali for Bangla
**Bangla Display Font:** Baloo Da 2 (with Noto Sans Bengali, Figtree)

All faces are self-hosted variable WOFF2 subsets (Figtree 300 to 900, Baloo Da 2 400 to 800, Noto Sans Bengali 400 to 700) with `font-display: swap`.

**Character:** Figtree is a friendly geometric grotesque at heavy weights for confident, tightly tracked headlines; Baloo Da 2 gives Bangla headings a rounded, warm voice of their own instead of a fallback. Both sit comfortably next to rounded UI.

### Hierarchy
- **Display** (800, clamp(40px, 5.4vw, 76px), 0.98, -0.035em): the hero headline over the photo stage, max 16ch, balanced, with a soft text shadow. The destination hub name goes one step bigger (clamp(44px, 7vw, 96px), 0.95, -0.04em).
- **Display Bangla** (Baloo Da 2 700, same size, 1.12, 0 tracking): replaces Display when the page language is Bangla; max 16ch.
- **Headline** (800, clamp(26px, 3vw, 36px), 1.1, -0.025em): section headings. Bangla: Baloo Da 2, 1.25, 0 tracking.
- **Title** (700, 17px, 1.3): listing card names. Larger titles use the same weight family: destination card name 24px 800, sheet title 22px 800 (-0.02em).
- **Body** (400, 16px, 1.5): running text; section subtitles in Slate Reed, max 60ch. Bangla body uses line height 1.65.
- **Label** (600, 15px): navigation, chip buttons, tabs. Buttons use 700 at 16px (17px for the large button).
- **Caption** (600, 13px; field labels 700, 12px, +0.02em; hero destination chips 700, 15px): tag chips, status chips, small counts, search field labels. Sentence case, never uppercase.

### Named Rules
**The Own Face Rule.** Bangla headings always switch to Baloo Da 2 with zero letter spacing and looser leading (1.12 display, 1.25 headline). Never set Bangla in Figtree's negative tracking.

**The Tabular Money Rule.** Prices, dates, counts and ticket references use tabular figures.

## Layout

Content sits in a centred container of 1200 px with 24 px side gutters (16 px below 600 px). Photo stages break out of the container to sit 12 px from the viewport edges, so the hero reads as a rounded window rather than a full bleed. Sections are separated by 72 px of top padding; section heads put the heading and subtitle on the left and a "See all" link on the right, aligned to the bottom.

The fixed top bar floats 12 px from the top and sides (68 px tall); content clears it rather than sliding under it, except the hero photo. On a destination hub the glass place bar is sticky 20 px below the top bar. Below 900 px the top-bar navigation disappears and a five-item glass bottom bar (Explore, Plan, Trips, Inbox, Account) floats 10 px above the safe area; the body reserves 96 px for it.

Grids: destination cards ride a horizontal snap rail (min 260 px columns, 18 px gap); listing cards fill an auto grid (min 250 px, 22 px gap); service chips wrap with 12 px gaps. The hero search pill is a four-column grid (Where, Spot, When, Search) up to 940 px wide, collapsing to two columns with a full-width Search below 760 px; a horizontally scrolling row of destination photo chips sits under it at the same width. On fine pointers the destination rail's section head adds round previous and next buttons beside "All destinations". The plan band is two columns, stacking below 820 px.

Breakpoints observed: 600, 760, 820 and 900 px. All touch targets are at least 44 px.

## Elevation & Depth

Depth is a hybrid of soft shadows and frosted glass, lit from one overhead source. Shadows are two-layer (a tight contact shadow plus a wide ambient one), both tinted with Mangrove Ink rather than black. Glass layers combine a white fill, backdrop blur, a 1 px white inner top highlight, a 1 px 8% ink hairline and Level 2 shadow. Content cards add a 1 px inset Hairline edge to their shadow so they hold their shape on the light ground.

### Shadow Vocabulary
- **Level 1, resting** (`0 1px 2px rgb(20 32 27 / .06), 0 2px 6px rgb(20 32 27 / .05)`): listing cards, panels, service chips, the sliding nav pill and language knob, the pressed state of anything that lifts.
- **Level 2, raised** (`0 2px 4px rgb(20 32 27 / .06), 0 12px 28px rgb(20 32 27 / .11)`): destination cards at rest, glass layers, the focused search field, service chip hover, tickets.
- **Level 3, lifted** (`0 8px 16px rgb(20 32 27 / .08), 0 28px 56px rgb(20 32 27 / .18)`): hover on cards, the tilted plan map art.
- **Green button glow** (`0 1px 0 rgb(255 255 255 / .25) inset, 0 1px 2px rgb(0 40 28 / .25), 0 8px 20px rgb(0 106 78 / .25)`): primary buttons only, deepening on hover and collapsing to a contact shadow on press. The selected tab pill uses a matching `0 6px 16px rgb(0 106 78 / .28)`.

### Named Rules
**The One Sun Rule.** All shadows fall straight down from the same light and are ink-tinted. Hover moves one level up, press drops to Level 1. No coloured shadows except the green action glow.

**The Glass Floats Rule.** Frosted glass is reserved for layers that float above something: the top bar, place bar, bottom bar, sheets, map controls, rail arrows, the toast, and small chips sitting on photographs. Cards, panels and forms that hold content are solid white; the hero search pill, which holds a form over a photograph, is the near-solid Field Pill.

**The Lite Rule.** When the device asks for less (Save-Data, 2g or 3g connection, 2 GB memory or less), glass becomes near-opaque white with no blur, pointer tilt and photo morphs are off, only the first hero photo loads, and slow transitions shorten to 260 ms. Nothing else about the layout changes.

## Shapes

Corners are generous and nested: the outer element is always rounder than what it contains. Photo stages and large bands use 36 px; cards, panels and sheets 28 px (sheets round only their top corners on mobile); floating bars and the search pill 24 px; service chips, large buttons and search fields 20 px; inputs and buttons 16 px; nav items, tabs and chip buttons 14 px; small inner tiles 12 to 14 px; tags, status chips, hero destination chips, badges and the place tag are full pills. Avatars, rail buttons, chip thumbnails and status dots are circles.

Borders are rare: edges come from 1 px inset hairlines inside the shadow, not CSS borders. Dashed lines have two jobs only: the ticket's tear line (with two half-circle notches cut in the ground colour) and the total rule in price breakdowns. Icons are 20 px stroke line icons (1.9 stroke, round caps and joins) inheriting the text colour.

## Components

### Buttons
Confident, tactile, and never silent.
- **Shape:** gently rounded (16 px); the large hero Search button is 64 px tall with 20 px corners.
- **Primary:** Flag Green with white 700-weight label, 48 px tall, 22 px side padding, the green glow shadow.
- **Hover / Focus:** hover darkens to Deep Flag Green and lifts 1 px with a deeper glow. Focus shows a 3 px ring of green mixed with white, offset 3 px. Press moves down 1 px and scales to 0.97 while the shadow collapses; a soft white ripple spreads from the pointer (green-tinted on secondary and ghost).
- **Pending:** the button keeps its width; the label slides up and fades, a 20 px spinner slides in, the button sets `aria-busy` and ignores further presses.
- **Secondary:** white with a 1 px Hairline inset and Level 1, Sunk Haze on hover. **Ghost:** transparent with a green label, Paddy Mist on hover. **Danger:** Alarm Red. **Disabled:** 45% opacity, no shadow.

### Chips
- **Service chip:** white, 56 px tall, 20 px corners, a 40 px Paddy Mist icon tile with a green line icon, a bold name and a small muted count. Hover lifts 3 px to Level 2; press scales to 0.96. Selected turns the whole chip Flag Green with a translucent white icon tile.
- **Tag chip:** a 30 px glass pill with 13 px semibold ink text, used on photographs (destination facts, "Sample" labels, hub weather and season).
- **Hero destination chip:** a 52 px near-solid white pill (the field-pill surface, white at 94 %) under the search pill holding a 40 px round photo of the destination and its name (15px 700). Hover lifts 3 px, press scales to 0.95; choosing one fills Where and runs the search.
- **Status chip:** a 28 px pill in the status wash with its status text colour, always with an icon and a word (Confirmed, Awaiting bids, Cancelled), never colour alone.

### Cards / Containers
- **Corner Style:** 28 px.
- **Background:** white for listing cards, panels and tickets; destination cards are full photographs with a Photo Shade gradient and white text.
- **Shadow Strategy:** listing cards rest at Level 1 with a hairline and rise to Level 3 and up 4 px on hover; destination cards rest at Level 2 and rise to Level 3.
- **Border:** 1 px inset Hairline only.
- **Internal Padding:** 16 px top, 18 px sides and bottom on listing cards; 22 px on panels; clamp(24px, 4vw, 48px) on the plan band.
- **Photos:** 4:3 in listing cards, 3:4 in destination cards; the photo zooms to 1.05 over 1 s on hover.
- **Entrance:** listing cards rise 14 px and fade in, staggered 70 ms apart.

### Inputs / Fields
- **Style:** white, 52 px tall, 16 px corners, 1.5 px inset Hairline stroke; label 14px 600 above, helper text 13px muted below. Fixed prefixes (such as +880) sit inside the box in muted tabular figures.
- **Focus:** the stroke becomes 2 px Flag Green with a 5 px Paddy Mist halo.
- **Error:** 2 px Alarm Red stroke and a helper line in bold Alarm Red that says what to do next.
- **Search pill fields:** borderless fields inside the near-solid Field Pill (24 px corners, 8 px padding) (min 64 px, 20 px corners) with a small bold label above the value; hover washes them white at 70%, focus turns them solid white at Level 2. Fields are separated by short 1 px hairlines.

### Navigation
- **Top bar:** a floating glass bar (68 px, 24 px corners) holding the logo, Explore, Plan, Trips and Inbox (with an unread count badge), then Help with its sun dot, the EN / বাং language switch and the account avatar. The active item sits on a white Level 1 pill that slides between items on a spring; inactive items are Slate Reed, active ones Mangrove Ink.
- **Progress line:** a 3 px Flag Green line along the bottom of the top bar runs on every navigation and tab change, easing to 72% then 90% and completing when the page lands.
- **Place bar:** a sticky glass bar on destination hubs with a back control and tabs (Overview, Spots, Book, Know, Help); the selected tab sits on a sliding Flag Green pill with white text.
- **Bottom bar (below 900 px):** a five-item glass bar (66 px, 24 px corners) with 20 px icons over 12 px labels; the active item turns green on a sliding Paddy Mist pill; press scales to 0.92.
- **Rail buttons (fine pointers only):** 44 px round glass previous / next buttons that scroll the destination rail by 80% of its width; press scales to 0.92. Touch users swipe instead.
- **Language switch:** a sunk segmented control with a white sliding knob; switching language runs a cross-fade view transition.

### Sheet and Toast
- **Sheet:** a glass bottom sheet (up to 560 px, 28 px top corners, grab handle) that springs up from below on mobile and becomes a centred dialog scaling in from 0.96 on desktop, over a 38% ink scrim. On close it slides back out before it hides (visibility is delayed by the slow duration). Booking sheets show a three-segment step bar that fills in green, a tabular price breakdown with a dashed total rule, and the cancellation rule before the pay button.
- **Toast:** a glass pill that drops in below the top bar on a spring with a Tea Green check circle.

### Ticket (signature)
A white Level 2 card split by a dashed tear line with two notches cut in the ground colour, holding the reference, the booked item, tabular date and time and a paid status chip on the left and the QR code on the right. (The preview shows a labelled dashed placeholder; production renders the signed QR.)

### Photo Stage and Shared-Element Morph (signature)
The home hero is a photo stage inset 12 px from the viewport, 36 px corners, up to 86dvh, cross-fading between real place photos every 7 s with a slow settle from 1.06 scale (one photo only in lite mode and under reduced motion). A glass place tag (with the red sun dot) names the place shown; a glass "Watch flyover" control appears on desktop only. When a destination card is pressed it sinks to 0.965, shows a spinner veil while the progress line runs, and its own photo becomes the destination hub hero through a View Transition (520 ms, exponential ease-out). Back runs the morph in reverse, shrinking the hero into its card and restoring the scroll position. Morphs are off in lite mode and under reduced motion. Destination cards tilt up to about 3.5 degrees toward a fine pointer and lift 6 px, with their labels raised on the Z axis.

### Skeletons
Loading lists show skeleton cards with the same shape as the content (28 px card, 4:3 photo block, three text bars) and a single shimmer sweep that repeats every 1.4 s, with `aria-busy` on the container until content arrives.

### WebGL scenes (planned, not yet shipped)
Production adds real WebGL in exactly three places: the home 3D Bangladesh map (inside the hero photo stage, with the photo as placeholder), the destination spot terrain (lazy-loaded below the hub hero) and the route planner 3D map. They are not in the preview, so no tokens exist for them yet; when built they inherit the photo stage shape, glass map controls, Flag Green routes and the Red Sun marker for the destination or you-are-here, and fall back to the photo in lite mode and under reduced motion.

### Portals
Provider, Desk and Admin use the same tokens and components with calmer motion: press feedback, pending buttons, progress line and skeletons stay; pointer tilt, hero cross-fades, photo morphs and WebGL do not appear.

### Motion tokens
Exponential ease-out (`cubic-bezier(.16,1,.3,1)`) for fades and state changes; a slightly overshooting spring (`linear()` curve) for sliding pills, cards, sheets and tabs. Durations: 160 ms fast, 260 ms standard, 520 ms slow. Under `prefers-reduced-motion` movement becomes a 200 ms ease-out fade: only opacity, colour, background and shadow transition; no transforms (press, lift, tilt, entrance rise); no animations (shimmer, spinner rotation, route dash, ripple); the hero shows one photo; view transitions and morphs are skipped; smooth scrolling is off.

## Do's and Don'ts

### Do:
- **Do** lead every place surface with a real, credited photograph and put text on it only over a Photo Shade gradient.
- **Do** keep content on solid white cards (28 px corners, Level 1 plus a hairline) and reserve frosted glass for floating layers and chips on photographs; forms over photographs use the near-solid Field Pill.
- **Do** give every press a response: scale about 0.97 (0.92 to 0.965 by size), a shadow drop, and a ripple on buttons.
- **Do** keep a pending button the same width, swap its label for a spinner and set `aria-busy`; run the top-bar progress line on every navigation.
- **Do** show skeletons shaped like the content they replace, never a blank area or a lone spinner.
- **Do** switch Bangla headings to Baloo Da 2 with zero tracking and Bangla body to line height 1.65.
- **Do** honour lite mode (no blur, no tilt, no morphs, one hero photo, shorter slow transitions) and reduced motion (200 ms fades in place of every movement).
- **Do** pair every status colour with an icon and a word.

### Don't:
- **Don't** add a dark theme or dark surfaces; Coastline is light only.
- **Don't** use Red Sun (#E8303F) as a fill, a button, a badge or text; errors and destructive actions use Alarm Red (#B8152E).
- **Don't** put glass on content cards, panels or forms, and don't stack glass on glass.
- **Don't** dress surfaces in craft patterns, poster art or cartographic ornament; Bangladesh shows through photographs, Bangla type and the two flag colours. Maps appear only as working maps.
- **Don't** use stock, generated or uncredited photos in place of real place photography.
- **Don't** use emoji or text glyphs as icons; use the 20 px stroke icon set.
- **Don't** enable pointer tilt on touch devices, in lite mode or under reduced motion.
- **Don't** bring WebGL, tilt or showpiece transitions into the Provider, Desk or Admin portals.
- **Don't** use shadows tinted any colour other than Mangrove Ink, except the green action glow.
