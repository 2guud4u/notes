---
name: Notes
description: Private sticky-note board — paper stickies on a dark desk, pastel color, pill controls
colors:
  board: "#1c1917"
  surface: "#292524"
  foreground: "#f5f5f4"
  muted: "#a8a29e"
  border: "#44403c"
  paper: "#f5f5f4"
  paper-ink: "#292524"
  paper-ink-soft: "#57534e"
  paper-ink-faint: "#44403c"
  primary: "#2a2118"
  sticky-yellow: "#fdf6b2"
  sticky-pink: "#fbd5e0"
  sticky-green: "#d9f2c4"
  sticky-blue: "#cdeafd"
  sticky-orange: "#ffe3c4"
  sticky-purple: "#e5dcff"
  status-captured: "#2a2118"
  status-researching: "#92400e"
  status-validated: "#065f46"
  status-killed: "#b91c1c"
  status-graduated: "#075985"
  danger: "#dc2626"
typography:
  display:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "13.5px"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "12px"
    lineHeight: 1.45
  label:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "10px"
    fontWeight: 500
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.875rem"
rounded:
  full: "9999px"
  xl: "12px"
  lg: "8px"
  sm: "4px"
spacing:
  xs: "4px"
  sm: "6px"
  md: "12px"
  lg: "16px"
  xl: "20px"
components:
  button-primary:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.board}"
    rounded: "{rounded.full}"
    padding: "6px 16px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.full}"
    padding: "6px 12px"
  tab-active:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.board}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  tab-inactive:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  fab:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.board}"
    rounded: "{rounded.full}"
    size: "48px"
  card-sticky:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.paper-ink}"
    rounded: "16px"
    padding: "12px 13px 12px 18px"
  input-search:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
---

# Design System: Notes

<!-- impeccable:design-map -->
Name: Notes
Colors: primary: sticky-yellow #fdf6b2; neutral: board #1c1917; primary: sticky-pink #fbd5e0; primary: sticky-green #d9f2c4; primary: sticky-blue #cdeafd; primary: sticky-orange #ffe3c4 (+8 more in the sidecar)
Fonts: ui-sans-serif (display, title, body, label); ui-monospace (mono)
Spacing: xs 4px, sm 6px, md 12px, lg 16px, xl 20px
Radius: full 9999px, xl 12px, lg 8px, sm 4px
North Star: "Desk at Night"
Rules:
- The Paper Stays Light Rule. A sticky's paper is light in both themes; the desk darkens, the paper never does.
- The Color Lives in Paper Rule. Hue belongs to the sticky palette only.
- The Small Voice Rule. Card text is 12–13.5px and never grows past the title; hierarchy comes from weight and color, not from size inflation.
- The Shadow Stays Low Rule. No shadow exceeds `shadow-2xl` and none is directional or hard-edged; elevation is ambient light on a desk, never a spotlight.
Elevation:
- Card resting: 0 1px 2px rgba(0,0,0,0.08)
- FAB: shadow-md
- Modal: shadow-2xl
Don't:
- Don't color UI chrome — chips, tabs, modals, the FAB — outside the sticky palette; the one exception is the red destructive button.
- Don't hard-delete: Archive and Killed are the only removals, and both are restorable.
- Don't add shadows stronger than `shadow-2xl`, or directional/hard-edged shadows.
- Don't let card type exceed 13.5px; hierarchy is weight and color, not size.
- Don't introduce a display font or a second sans — the system stack is the voice.
Do:
- Do keep sticky paper light in both themes — the desk darkens, the paper never does.
- Do use the six-pastel palette for stickies and the `darken(color, 0.25)` tone for color dots; nothing else carries hue.
- Do build every control as a pill, and keep the sticky card's 16px radius with its 7px ribbon.
- Do give every card, modal, and FAB an ambient shadow — the board is objects on a desk.
- Do keep the board's single global drag order intact; filters preserve relative order and never reorganize.
Full: .impeccable/design-full.md (read a section when you need its detail)
