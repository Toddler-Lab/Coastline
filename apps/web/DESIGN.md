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
  container: "1440px"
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

<!-- impeccable:design-map -->
Name: Coastline
Colors: primary: flag-green #006A4E; secondary: sun-red #E8303F; tertiary: danger #B8152E; neutral: ground #F7F8F6; primary: flag-green-press #00523C; primary: flag-green-soft #E2F1EB (+15 more in the sidecar)
Fonts: Figtree (display, headline, title, body, label, caption); Baloo Da 2 (display-bn, headline-bn); Noto Sans Bengali (body-bn)
Spacing: xs 4px, sm 8px, md 16px, lg 22px, xl 28px, gutter 24px, section 72px, container 1440px
Radius: sm 12px, control 14px, button 16px, md 18px, float 24px, lg 28px, xl 36px, pill 99px
North Star: "Glass Over Real Places"
Rules:
- The Sun Dot Rule. Red Sun is a dot, a marker or the logo's sun, never a fill, a button, a badge background or text.
- The One Green Rule. Flag Green means "act" or "you are here in the UI".
- The Shade-Not-Overlay Rule. Text on photographs sits on a Photo Shade gradient (bottom-weighted, up to 72%, with a radial pool behind a headline), never on a coloured overlay or a blurred card.
- The Mobile Density & Badge Rule. On `< 640px` viewports, chips (`h-9`), service tiles (`min-h-20`), cards (`rounded-2xl`, `h-40` edge-to-edge photo), and section gaps tighten without shrinking desktop (`sm+`). Service-type chips on listing cards are shown only in mixed feeds (`showTypeBadge`), never on single-category lists.
- (+5 more)
Elevation:
- Level 1, resting: 0 1px 2px rgb(20 32 27 / .06), 0 2px 6px rgb(20 32 27 / .05)
- Level 2, raised: 0 2px 4px rgb(20 32 27 / .06), 0 12px 28px rgb(20 32 27 / .11)
- Level 3, lifted: 0 8px 16px rgb(20 32 27 / .08), 0 28px 56px rgb(20 32 27 / .18)
- Green button glow: 0 1px 0 rgb(255 255 255 / .25) inset, 0 1px 2px rgb(0 40 28 / .25), 0 8px 20px rgb(0 106 78 / .25)
Don't:
- Don't add a dark theme or dark surfaces; Coastline is light only.
- Don't use Red Sun (#E8303F) as a fill, a button, a badge or text; errors and destructive actions use Alarm Red (#B8152E).
- Don't put glass on content cards, panels or forms, and don't stack glass on glass.
- Don't dress surfaces in craft patterns, poster art or cartographic ornament; Bangladesh shows through photographs, Bangla type and the two flag colours.
- Don't use stock, generated or uncredited photos in place of real place photography.
- Don't use emoji or text glyphs as icons; use the 20 px stroke icon set.
- Don't enable pointer tilt on touch devices, in lite mode or under reduced motion.
- Don't bring WebGL, tilt or showpiece transitions into the Provider, Desk or Admin portals.
- Don't use shadows tinted any colour other than Mangrove Ink, except the green action glow.
Full: .impeccable/design-full.md (read a section when you need its detail)
