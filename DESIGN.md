# Lab design system

The lab routes (`/lab/*`: Back Issues, Will Swap For, the `/lab/ds` specimen) share one quiet system: white paper, one typeface (Allo) for every word, label and number, four type sizes, no accent colour. The content (magazine covers, spine colours, classified photos) is the only colour on the page, and it should be big. The main site (`app/globals.css`, Craftwork, Instrument Serif) is a different system; nothing here applies to it.

- Tokens: [lib/lab/tokens.css](lib/lab/tokens.css) (CSS custom properties, every one `--ds-*`) and [lib/lab/tokens.ts](lib/lab/tokens.ts) (the same values for canvas, three.js and Motion).
- Fonts: [lib/lab/fonts.ts](lib/lab/fonts.ts).
- Specimen: `/lab/ds` ([app/lab/ds](app/lab/ds)). Look at it before inventing anything.
- Paper: [Lab Design System](https://app.paper.design/file/01M8YJBMJATDATEQK35ZSDN01M/p-1-0) (file `01M8YJBMJATDATEQK35ZSDN01M`, page `p-1-0`) holds the same tokens under the same names and specimen artboards. Code wins when they disagree; change tokens.css first, then Paper. Paper has no token type for shadows, durations or easings, and holds the desktop end of the fluid display and title sizes.
- Moving a lab onto the tokens: [lib/lab/MIGRATION.md](lib/lab/MIGRATION.md).

## Setup and the token layer

A lab's layout imports `lib/lab/tokens.css` and puts `ds-root`, `ds-shell` (the fixed full-screen layer that hides site chrome) and `labFonts` on its outermost element.

```tsx
import { labFonts } from 'lib/lab/fonts';
import 'lib/lab/tokens.css';

<div className={'ds-root ds-shell ' + labFonts}>{children}</div>;
```

Components use semantic tokens (`--ds-ink`, `--ds-muted`, `--ds-surface`), never the `--ds-gray-*` primitives and never raw values. In Tailwind that is `text-(--ds-muted)`, `bg-(--ds-surface)`, `rounded-(--ds-radius-card)`. Code that cannot read CSS (canvas, three.js, troika, Motion transitions, OG images) imports `lib/lab/tokens.ts`; use `hex.*` only where an API cannot parse `oklch()`.

`tests/lab-tokens.test.ts` fails when tokens.css and tokens.ts disagree, and fails on any raw hex/rgb/oklch colour, arbitrary font size, raw duration or `cubic-bezier` inside a migrated lab directory (its `migrated` list). Content colours from data (cover inks, `issue.c`) are values, not literals, so they pass.

## Typography

Four sizes, one face. There is no fifth size and no second family; a new role picks one of these steps and changes weight or colour. Three weights: `--ds-regular` (400) for sentences, `--ds-medium` (500) only at the label step, `--ds-strong` (700) for display and title.

| Class         | Size                                                  | Leading | Tracking | Weight  | Use                                                              |
| ------------- | ----------------------------------------------------- | ------- | -------- | ------- | ---------------------------------------------------------------- |
| `.ds-display` | 32 → 40px (`clamp(2rem, 1.5rem + 1.2vw, 2.5rem)`)     | 1       | -0.03em  | strong  | One moment per lab, on its landing only: the wordmark or the ask |
| `.ds-title`   | 18 → 20px (`clamp(1.125rem, 1rem + 0.35vw, 1.25rem)`) | 1.2     | -0.01em  | strong  | Section heads, an item's name, a results sentence                |
| `.ds-body`    | 14px (16px on touch)                                  | 1.5     | 0        | regular | Everything read as sentences                                     |
| `.ds-label`   | 11px caps, tabular, `case`                            | 16px    | 0.06em   | medium  | Labels, nav, captions, metadata                                  |
| `.ds-num`     | label step, no caps                                   | 16px    | 0        | medium  | Prices, years, counts; tabular figures                           |

```
Is it a number that changes or lines up in a column? → .ds-num
Is it a label, nav item, caption or metadata (1–6 words)? → .ds-label
Is it the single biggest line on the screen? → .ds-display (one per screen)
Does it name a section or an item? → .ds-title
Otherwise → .ds-body
```

- Body copy is capped at `.ds-measure` (65ch). Display and title wrap with `balance`, body with `pretty` (both set by the classes).
- Write strings in sentence case; `.ds-label` uppercases them. Never type caps into copy.
- Display leading is 1: a lab display line is one to three words at 32–40px, so it needs no extra air.
- No exceptions. Wordmarks fitted to the page width (the old Back Issues hero and footer) are gone; a wordmark is `.ds-display` at most.
- **The scale is small on purpose: 11 / 14 / 20 / 40, and the content is what is big.** Why: Mislav, reviewing Back Issues v2 at 48→128 display and 28→48 titles: "why is everything so hugeeeee... lock in. do it more are.na style BUT DO NOT COPY it fully, take note from it". The page should read calm and dense: small type with almost no size jumps, many small covers, quiet labels, little chrome. A heading that reads like a sentence ("27 issues you can read here") is a title at most, never display. Display is for one moment on a lab's landing; everywhere else the biggest text is a title. Body is 14px with a pointer and 16px on touch (same step, so inputs never trigger iOS zoom).
  <!-- Mislav, Dec 8 2026: "why is everything so hugeeeee... lock in. do it more are.na style BUT DO NOT COPY it fully, take note from it" (replaces: display 48→128, title 28→48, body 16, label 12) -->
- **Never add a font size outside the four steps.** Why: Mislav rejected the labs for it: “too many font variants sizes, unify”. A role that seems to need a new size takes the nearest step and changes weight or colour instead.
  <!-- Mislav, Dec 2026: "too many font variants sizes, unify" -->
- **Allo is the only typeface: display, title, body, labels and numbers. No Geist, no mono.** Why: Mislav picked it after comparing Geist and three Allo variants on a live picker, and asked for "only aloe and nothing else". Text stays dark on white so the covers and photos carry the colour.
  <!-- Mislav, Dec 2026: "only aloe and nothing else" (replaces: white background, Geist and Geist Mono, mono labels) -->
- **Allo is set as its Display variant everywhere.** Roundness is pinned at 20 in the font file. `ss01` (single-story a) and `ss03` (open figures) come from `--ds-font-features` on `.ds-root`. Optical size is left to `font-optical-sizing: auto`; opsz runs 9–32, so 48px+ display reaches the display cut by itself. Never hand-set `"opsz"` or `"ROND"`. Why: high-level properties keep working when the fallback renders, and pinning the axis is what keeps the file at 237 KB.
- **Labels have no mono face to lean on, so they are 11px uppercase, `--ds-medium` (500), `+0.06em`, `tabular-nums` and `'case' 1`.** Why, rule by rule (emil-typography):
  - Mono used to separate labels from words by texture. In one family, case, size and weight do that job. Caps at 11px read a size larger than they are, so they sit under the 14px body without looking tiny.
  - Medium, not regular: Allo at 400, in caps, at 11px goes thin and grey next to 14px body, and medium gives back the colour the mono had. Not strong (700), which would compete with titles. Medium never appears outside `.ds-label` and `.ds-num`.
  - `+0.06em`, because capitals need daylight at caption size. Body stays at 0 and display goes negative.
  - `tabular-nums` replaces the alignment the mono gave for free: years, counts and prices line up in columns and don't jitter.
  - `'case' 1` lifts brackets, dashes and the middle dot to cap height, so "1923 [1924]" and "Run shelf · Back Issues" sit centred in caps. It has no high-level property, so this is the one place a raw feature tag is right. It is written together with `--ds-font-features` because `font-feature-settings` replaces rather than merges.
  - `.ds-num` keeps medium and tabular figures but drops caps and tracking (0), because tracked lowercase reads as a mistake.

## Colour

One neutral ramp at chroma 0, in OKLCH. No accent hue exists. Emphasis is `--ds-ink`, size or position, never colour.

| Token                           | Value                                            | Contrast                               | Use                                                  |
| ------------------------------- | ------------------------------------------------ | -------------------------------------- | ---------------------------------------------------- |
| `--ds-paper`                    | `oklch(1 0 0)`                                   |                                        | Every page background                                |
| `--ds-ink`                      | `oklch(0.145 0 0)`                               | 19.8:1, Lc 106                         | Text, ink rules, focus ring, solid fills             |
| `--ds-muted`                    | `oklch(0.48 0 0)`                                | 6.5:1, Lc 82 (on surface 5.9:1, Lc 75) | Secondary text, labels, captions                     |
| `--ds-faint`                    | `oklch(0.62 0 0)`                                | 3.6:1, Lc 64                           | Title and display steps only                         |
| `--ds-surface`                  | `oklch(0.965 0 0)`                               |                                        | Panels, image wells, motion tracks                   |
| `--ds-rule`                     | `oklch(0.922 0 0)`                               |                                        | Hairline rules only                                  |
| `--ds-muted-on-ink`             | `oklch(0.8 0 0)`                                 | 10.6:1 on ink, Lc -67                  | Labels and secondary text on an ink band             |
| `--ds-stock`, `--ds-stock-edge` | `oklch(0.959 0.01 87.5)`, `oklch(0.91 0.017 88)` |                                        | Printed paper inside the reader, 2D and 3D. Never UI |

```
What text colour?
 ├── On an ink band? → --ds-paper, secondary → --ds-muted-on-ink
 ├── Primary content or an active nav item? → --ds-ink
 ├── Title or display that should recede (an item name before the ask)? → --ds-faint
 └── Anything secondary → --ds-muted. Never --ds-faint below the title step: it fails contrast.

What background?
 ├── The page → --ds-paper
 ├── Behind an image, or a panel that groups content → --ds-surface
 └── A full-width band for a dark section → --ds-ink
```

- Content colours (cover inks, spine edges sampled into data, photos) render as they are, and UI never borrows them for text, buttons or focus.
- New colours are written in `oklch()` and added to tokens.css and tokens.ts together, with their contrast checked (WCAG 4.5:1 and APCA Lc 75 for 16px text).

## Surfaces

Flat by default. Rules separate, wells hold images, and only physical objects (a cover, a spine, a page) cast a shadow.

- **Radius by what the thing is**, three values only: `--ds-radius-object` (2px) for covers, spines and pages, because they are printed objects; `--ds-radius-card` (12px) for photo tiles, swatches and wells; `--ds-radius-panel` (24px) for the hero photo and big panels. A rounded child inside a rounded parent with less than 24px between them takes the parent radius minus the padding.
- **Rules**: `--ds-rule-line` (1px `--ds-rule`, 0.5px on 2x screens) between sections and rows. `--ds-rule-ink` (1px ink) only frames printed matter, like the classified card.
- **Images** get `.ds-img`: a 1px black 10% outline inset by 1px, so a white cover still has an edge. Images sit on `--ds-surface` while they load.
- **Elevation** is two shadows: `--ds-shadow-lift` for a cover lifted on hover, `--ds-shadow-float` for an object in flight or a page in the reader. Spines get `--ds-edge-spine`. Cards, panels, nav bars and buttons get no shadow and no border.
- **Never use pill or circle buttons with an outline, and never draw an edge tick ruler.** Why: they are OpenPurpose's signatures, and Mislav calls them that. Actions are text: `.ds-label` plus `.ds-link`, with padding for a 44px hit area.
  <!-- Mislav, Dec 2026: "No round outlined buttons and no edge tick ruler." -->
- **No glass, blur, gradients or glows.** Why: Mislav asked to avoid generic AI-looking UI, and these are its first tells. Run emil-unslop-design when a screen drifts that way.
  <!-- Mislav, Dec 2026: avoid generic AI-looking UI -->

```tsx
// Correct: an action is text
<button type="button" className="ds-label ds-link -my-3 py-3">Play</button>

// Incorrect: a rounded outlined button
<button className="rounded-full border px-4 py-2">Play</button>
```

## Space and layout

- Spacing is the 4px grid with ten steps: 4 8 12 16 24 32 48 64 96 128 (`--ds-space-1` … `--ds-space-32`, which are Tailwind's `1 2 3 4 6 8 12 16 24 32`). Tailwind steps outside that list (5, 7, 10, 20…) are not used.
- Page gutter is `--ds-gutter`: 24px, 48px from 768px. Use `px-(--ds-gutter)`.
- Gaps grow with distance in meaning: label to value 4, eyebrow to heading 8, heading to body 16, between groups 32, between sections 96 to 128.
- **Make the content big.** Covers, spines and photos take the full content width or close to it; the run shelf is at least 56vh tall, the hero photo up to 72dvh, cover tiles at least a quarter of the width on desktop. Why: Mislav asked for it repeatedly: “make the img bigger”, “make pages bigger”, and the two layouts he loves (the run shelf of spines, the letterbox cover wall) are the big ones.
  <!-- Mislav, Dec 2026: "make the img bigger", "make pages bigger"; loves the run shelf and the letterbox wall -->

## Motion

Only `transform` and `opacity` animate. Hover colour changes may transition `color`. Every animation has a `prefers-reduced-motion` path that drops the movement and keeps a fade of at most `--ds-duration-fade`.

| Token                                       | Value           | Use                                                           |
| ------------------------------------------- | --------------- | ------------------------------------------------------------- |
| `--ds-duration-press` + `ease` / `ease-out` | 150ms           | Hover, press (`.ds-press` scales to 0.97), colour             |
| `--ds-duration-fade` + `ease-out`           | 200ms           | Fades; the reduced-motion fallback                            |
| `--ds-duration-move` + `--ds-ease-move`     | 300ms           | Something already on screen moving: nav bar, sorting, a strip |
| `--ds-duration-page` + `--ds-ease-enter`    | 400ms           | Page-level entrances, wipes                                   |
| `--ds-duration-reveal` + `--ds-ease-enter`  | 480ms           | Masked headline rise, per glyph, total stagger under 120ms    |
| `spring.snap`                               | 0.25s, bounce 0 | A value following the pointer: scrubbers, year counters       |
| `spring.move`                               | 0.45s, bounce 0 | Deck swipe, zoom, shared-element photo                        |
| `spring.slab`                               | 0.6s, bounce 0  | Heavy things: the wall, the magazine, inertia                 |

```
Does it follow a finger or need to stop and reverse mid-way? → a spring from tokens.ts
 ├── Pointer-bound value → spring.snap
 ├── Large, heavy object → spring.slab
 └── Otherwise → spring.move
Entering? → --ds-ease-enter (exits use the same curve, about 30% shorter)
Moving on screen? → --ds-ease-move
Hover or colour? → ease, --ds-duration-press
Triggered by a key? → no animation (data-instant)
```

- **Motion is smooth and heavy: animate only transform and opacity, use bounce 0, and never let a frame drop.** Why: Mislav's words for the rejected motion were “janky” and “like a concrete slab not paper”: things should land with weight, not flutter. Measure in his browser (Safari), not only in traces.
  <!-- Mislav, Dec 2026: "janky", "like a concrete slab not paper" -->
- Exempt: the Back Issues fly-from-shelf and page-turn choreography (0.7–1.1s, own curves in `reader/choreography.ts`, `reader/flight.ts`). It is a 3D scene with its own timing. It still reads durations from `duration` where it can and respects reduced motion.

## Patterns

Specimens of each live in [app/lab/ds/patterns.tsx](app/lab/ds/patterns.tsx). The originals are on the lab branches.

- **Run shelf** (Back Issues): every issue of a run as a packed spine, `issue.c` as the colour, full width, at least 56vh. Use it to show a whole run at once. For individual covers use the letterbox wall.
- **Letterbox wall** (Back Issues): one cover per well, 2 columns on phones, 4 from 768px, cover with `.ds-img`, `--ds-radius-object` and `--ds-shadow-lift` on hover, caption as `.ds-label` with the year in `.ds-num`.
- **Punch card** (Will Swap For, default): photo in a `--ds-radius-panel` well, item name as `.ds-title` in `--ds-faint`, price as `.ds-num`, the ask as `.ds-display`. The ask is always the biggest thing on screen.
- **Classified** (Will Swap For, `?v=paper`): framed by `--ds-rule-ink`, max 760px, display set in caps. Only for the printed-matter direction.
- **Text navigation**: `.ds-label` links; the current item gets `aria-current` and an underline from `.ds-link`, others are `--ds-muted`. Never pills, tabs with borders, or icons standing in for words.

## Copy and references

- **When Mislav says “X style”, take the idea and build our own version; never reproduce X's layout, type or chrome.** Why: he rejected an Are.na build with “this is arena 1:1 I said just take inspo”. Name what is borrowed (an interaction, a density) and change everything else.
  <!-- Mislav, Dec 2026: "this is arena 1:1 I said just take inspo" -->
- Labels and captions are deadpan and literal: “The ad is gone. So is the photo.” No marketing adjectives, no emoji.
