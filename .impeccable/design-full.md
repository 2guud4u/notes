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

## Overview

**Creative North Star: "Desk at Night"**

Real paper stickies on a dark walnut desk, lit by a lamp. The board is a workspace, not a website: the surface recedes into a near-black stone ground so the notes themselves — light paper in six pastel tints — carry every bit of color on screen. The paper never darkens, even when the desk does; that is the system's one invariant.

Density is generous but not sparse: cards pack into a masonry column flow at a 190px column width with a 14px rhythm, and every control is a soft pill. The feel is tactile and physical — you grab a sticky, you click a chip — with ambient shadow everywhere, so the whole board reads as objects resting on a surface rather than pixels on a screen.

**Key Characteristics:**

- Dark board, light paper: sticky cards stay light in both themes.
- One global order: the board is one manual drag order; nothing reorganizes it.
- Color comes from paper only: the six-pastel sticky palette is the sole source of hue.
- Pill grammar: every chip, tab, button, input, and FAB is a pill.
- Quiet chrome: the header, search, and tabs never compete with the notes.

## Colors

The palette is a stone-dark desk ground with one exception: the paper stickies. Everything else is neutral; the stickies carry the color.

### Primary

- **Paper (Unstacked)** (#f5f5f4): the neutral fill of a note that belongs to no Stack — the one paper color that is not a Stack tint.
- **Sticky Yellow** (#fdf6b2): the first palette tint; the default sticky color of the board.
- **Sticky Pink** (#fbd5e0): second palette tint, assigned round-robin at Stack creation.
- **Sticky Green** (#d9f2c4): third palette tint.
- **Sticky Blue** (#cdeafd): fourth palette tint.
- **Sticky Orange** (#ffe3c4): fifth palette tint.
- **Sticky Purple** (#e5dcff): sixth palette tint.

### Neutral

- **Board** (#1c1917): the desk. Page background in dark mode — warm near-black stone, the ground every sticky rests on.
- **Surface** (#292524): modals, search field, and secondary FAB fill in dark mode.
- **Foreground** (#f5f5f4): the ink color on the desk — titles, labels, primary-button text.
- **Muted** (#a8a29e): secondary text, inactive chips and tabs, placeholders, icon buttons.
- **Border** (#44403c): hairlines around chips, tabs, inputs, and cards on the desk.
- **Ink** (#2a2118): the dark-ink variant of the text color, used on light surfaces.

### Named Rules

**The Paper Stays Light Rule.** A sticky's paper is light in both themes; the desk darkens, the paper never does. Never tint a card's paper by theme.

**The Color Lives in Paper Rule.** Hue belongs to the sticky palette only. UI chrome — chips, tabs, modals, the FAB — stays neutral; a colored control outside the sticky palette is a lapse.

## Typography

**Display Font:** ui-sans-serif, system-ui (-apple-system fallback)
**Body Font:** ui-sans-serif, system-ui
**Label/Mono Font:** ui-monospace, SFMono-Regular, Menlo (Markdown bodies and code only)

**Character:** A plain, workhorse sans — the system stack — because the type never competes with the stickies. Hierarchy is carried by weight and size, not by a display face; the only personality is in the Markdown body's mono.

### Hierarchy

- **Display** (700, 1.125rem, 1.2, -0.025em tracking): the "Notes" wordmark in the header. One use only.
- **Title** (600, 13.5px, 1.25): the sticky card title — every note and idea card leads with it.
- **Body** (400, 12px, 1.45): card body preview, clamped to four lines.
- **Label** (500, 10px): chips, tags, status pills, timestamps. The smallest voice in the system.
- **Mono** (0.875rem): Markdown editor and preview bodies only.

### Named Rules

**The Small Voice Rule.** Card text is 12–13.5px and never grows past the title; hierarchy comes from weight and color, not from size inflation.

## Layout

One column flow, not a grid: the board is a masonry (CSS columns) at a 190px column width with a 14px gap, each card `break-inside-avoid` with 14px bottom margin. The flow reflows with viewport width; nothing reorganizes the order.

Content sits in a max-w-6xl (72rem) centered container with px-4 gutters. The header is sticky with a 90%-opacity background and backdrop blur, carrying the wordmark, tabs, and search; the filter chips row sits below it. Main content gets pt-6 and a bottom padding that clears the fixed FAB stack (8.5rem plus safe-area inset).

The FAB cluster is fixed bottom-right at `max(1rem, env(safe-area-inset-*))`, stacked vertically with 12px gap: theme toggle above, create above nothing.

Density is card-driven: every surface is one sticky. Empty states are a single centered muted line with generous vertical padding (py-16).

## Elevation & Depth

Ambient shadow always. Every card, modal, and FAB carries a soft resting shadow — the board reads as objects on a desk, not pixels on a screen. Shadows are low and diffuse; nothing casts a hard directional shadow, and the depth stays quiet.

### Shadow Vocabulary

- **Card resting** (`box-shadow: 0 1px 2px rgba(0,0,0,0.08)`): the sticky card's ambient lift — a hair of separation from the desk.
- **FAB** (`shadow-md`): the 48px circle buttons; the same ambient lift, slightly stronger because they float.
- **Modal** (`shadow-2xl`): the editor dialogs, lifted furthest from the desk above a black/50 backdrop-blur scrim.

### Named Rules

**The Shadow Stays Low Rule.** No shadow exceeds `shadow-2xl` and none is directional or hard-edged; elevation is ambient light on a desk, never a spotlight.

## Shapes

One form language: the pill. Every chip, tab, button, input, FAB, and status pill is fully rounded (`rounded-full`). The sticky card is the one exception — a 16px-radius rectangle with a 7px neutral dark ribbon (`rgba(0,0,0,0.16)`) along its left edge, the only straight-sided form in the system.

Inner elements round at 12px (`rounded-xl`) for editor bodies and preview panes, 8px (`rounded-lg`) for nested panels and the load-error banner, and 4px (`rounded-sm`) for inline code. Tags and stack chips inside cards use small pill chips on `bg-black/8%`.

The unstacked sticky is the only outlined card: a 1px dashed stone border (`#d6d3d1`) over the neutral paper, marking a note that belongs to no Stack.

## Components

### Buttons

- **Shape:** pill (fully rounded)
- **Primary:** foreground fill, board text (`bg-[var(--foreground)] text-[var(--background)]`), `px-4 py-1.5` text-sm font-semibold — Save, and the modal's primary action.
- **Destructive:** red-600 fill, white text (`bg-red-600 text-white`) — Kill idea, the one colored button in the system.
- **Secondary / Ghost:** transparent, border hairline, muted text (`rounded-full border border-[var(--border)] text-[var(--muted)]`) — Archive, Cancel, Graduate → Board.
- **Disabled:** `disabled:opacity-50`, no color change.

### Chips

- **Style:** pill with hairline border; stack chips carry a 2px color dot (darkened 25%) at left.
- **State:** active = foreground border + font-semibold; inactive = border hairline + muted text, hover lifts to foreground.
- **Card chips:** stack/tag chips inside a sticky are 10px pills on `bg-black/8%` with `#44403c` text — no border.

### Cards / Containers

- **Corner Style:** 16px radius with a 7px dark ribbon at the left edge (`.sticky-card`).
- **Background:** the Primary Stack's color tint, or the neutral unstacked paper with a dashed border.
- **Shadow Strategy:** ambient card resting shadow (see Elevation).
- **Internal Padding:** `py-3 pl-[18px] pr-[13px]` — the ribbon eats the left gutter.
- **Markdown preview:** clamped to `max-h-44`, overflow hidden, last child's margin removed.

### Inputs / Fields

- **Style:** pill for search and tag inputs (border hairline, transparent or surface fill, `px-3 py-1`); rectangular 12px radius for the Markdown editor and textarea bodies.
- **Focus:** border shifts to muted; the search input grows on focus (`focus:w-56` → `focus:w-72` on wide screens).
- **Search:** the header's search is a pill that widens from w-40 to w-56 (sm: w-72 on focus).

### Navigation

- **Style:** the header is a sticky bar, 90% opacity with backdrop blur, holding the wordmark (Display), three tabs, and search.
- **Tabs:** pill buttons, capitalize, 13px; active = foreground fill + board text, inactive = muted text with hover lift.
- **Mobile:** the FAB cluster is safe-area aware; the header search shrinks to w-40 on small screens.

### Sticky Card (signature)

The board's atomic object. Light paper tinted by its Primary Stack, 16px radius, 7px neutral dark ribbon at left, 13.5px semibold title over a 12px clamped Markdown body, stack chips at the bottom. Draggable on the Board (`cursor-grab` / `active:cursor-grabbing`), faded to 55% opacity in the Archive. Ideas reuse the same card with a status pill at top-right and tags at bottom.

### Modals

A black/50 backdrop with backdrop-blur-sm, dialog at `max-w-2xl`, 8vh from the top, 16px radius, surface fill, shadow-2xl, internal 20px padding. Title input is borderless and bold; the editor bodies are 12px-radius rectangular panes.

## Do's and Don'ts

### Do:

- **Do** keep sticky paper light in both themes — the desk darkens, the paper never does.
- **Do** use the six-pastel palette for stickies and the `darken(color, 0.25)` tone for color dots; nothing else carries hue.
- **Do** build every control as a pill, and keep the sticky card's 16px radius with its 7px ribbon.
- **Do** give every card, modal, and FAB an ambient shadow — the board is objects on a desk.
- **Do** keep the board's single global drag order intact; filters preserve relative order and never reorganize.

### Don't:

- **Don't** color UI chrome — chips, tabs, modals, the FAB — outside the sticky palette; the one exception is the red destructive button.
- **Don't** hard-delete: Archive and Killed are the only removals, and both are restorable.
- **Don't** add shadows stronger than `shadow-2xl`, or directional/hard-edged shadows.
- **Don't** let card type exceed 13.5px; hierarchy is weight and color, not size.
- **Don't** introduce a display font or a second sans — the system stack is the voice.