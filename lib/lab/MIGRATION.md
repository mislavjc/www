# Moving a lab onto the shared tokens

Each lab migrates in its own PR on its own branch, after WWW-27 lands for Back Issues. The steps are the same for both:

1. In the lab's `layout.tsx`, import `lib/lab/tokens.css` and put `'ds-root ds-shell ' + labFonts` on the root element. Delete the lab's own `next/font` calls, its `tokens.css`/`tokens.ts`, and the shell rules (`position: fixed`, `body:has(...)`).
2. Replace values with the tokens in the table for that lab. Where a value moves (a darker grey, a different radius), the new value wins; that is the point of unifying.
3. Add the lab directory to `migrated` in `tests/lab-tokens.test.ts` and run `vp test`. It lists every raw colour, font size, duration and easing still left.
4. Screenshot the lab before and after at 1440 and 390 wide and compare.

## Back Issues (`lab/back-issues`, PR #12)

Bug to fix during the move: `layout.tsx` loads Geist Mono into `--bi-label`, but `.bi-label` reads `--bi-mono`, which is never defined, so on the current branch every label falls back to Geist sans. `labFonts` fixes it.

| Now                                                                                              | Token                                                                       | Change                                                   |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------- |
| `.bi-root`, `--bi-sans`, `--bi-label` (font var)                                                 | `.ds-root`, `labFonts`                                                      |                                                          |
| `--bi-ink` `#0a0a0a`, `INK`                                                                      | `--ds-ink`, `color.ink` / `hex.ink`                                         | same                                                     |
| `--bi-paper` `#fff`, `PAPER`                                                                     | `--ds-paper`, `color.paper`                                                 | same                                                     |
| `--bi-surface` `#f3f3f3`, `SURFACE`                                                              | `--ds-surface`                                                              | same                                                     |
| `--bi-rule` `#e5e5e5`                                                                            | `--ds-rule` / `--ds-rule-line`                                              | same colour, 0.5px on 2x                                 |
| `--bi-muted` `#737373`, `MUTED`                                                                  | `--ds-muted`                                                                | darker, `#5d5d5d`: 4.7:1 → 6.5:1, APCA Lc 73 → 82        |
| `--bi-muted-dark` `#8a8a8a`, `MUTED_DARK`                                                        | `--ds-muted-on-ink`                                                         | lighter, `#bebebe`: Lc -40 → -67 on ink                  |
| `#f4f1ea` (`PAPER` in reader), `#e6e1d5` (`EDGE`)                                                | `hex.stock`, `hex.stockEdge`                                                | same                                                     |
| `--bi-display-*`, `.bi-display`                                                                  | `.ds-display`                                                               | leading 0.9 → 0.92, tracking -0.05 → -0.045em, size same |
| `--bi-title-*`, `.bi-title`                                                                      | `.ds-title`                                                                 | leading 1 → 1.1, tracking -0.04 → -0.025em, size same    |
| `--bi-body-*` 15px / 20px / -0.01em                                                              | `.ds-body`                                                                  | 16px / 1.5 / 0                                           |
| `--bi-label-*` 12px / 16px / 0.04em                                                              | `.ds-label`                                                                 | tracking 0.04 → 0.06em                                   |
| `--bi-strong` 600, `--bi-regular` 400                                                            | `--ds-strong`, `--ds-regular`                                               | same                                                     |
| `--bi-wordmark`, `.bi-wordmark`                                                                  | keep, local                                                                 | the fitted-wordmark exception in DESIGN.md               |
| `displaySize()`, `titleSize()`, `DISPLAY_*` in tokens.ts                                         | `type.display.size()`, `type.title.size()`, `type.display.leading/tracking` |                                                          |
| `fontSize={10}` (reader/gl.tsx), `fontSize={232}` (footer/wordmark.tsx)                          | `type.label.size`; wordmark stays fitted                                    |                                                          |
| `--bi-radius` 16px, `rounded-[6px]`, `rounded-[8px]`                                             | `--ds-radius-card`                                                          | 16 → 12px                                                |
| `rounded-[2px]`, `rounded-[3px]`                                                                 | `--ds-radius-object`                                                        | 3 → 2px                                                  |
| `0 18px 40px -18px rgba(0,0,0,.45)`, `0 16px 30px -16px …`, `0 10px 30px -8px …`, `0 6px 20px …` | `--ds-shadow-lift`                                                          |                                                          |
| `0 24px 50px -28px rgba(0,0,0,.45)`, `LIFT` `0 24px 60px rgba(0,0,0,.28)`                        | `--ds-shadow-float`                                                         |                                                          |
| `inset -1px 0 rgba(0,0,0,0.18)`                                                                  | `--ds-edge-spine`                                                           |                                                          |
| `textShadow: 0 2px 40px rgba(0,0,0,.45)` (hero b)                                                | remove                                                                      | glow; DESIGN.md › Surfaces                               |
| `--bi-enter`, `POP`, `cubic-bezier(0.32,0.72,0,1)` inline, `cubic-bezier(0.215,0.61,0.355,1)`    | `--ds-ease-enter`, `ease.enter`                                             |                                                          |
| `--bi-move`, `cubic-bezier(0.645,0.045,0.355,1)` inline                                          | `--ds-ease-move`, `ease.move`                                               |                                                          |
| 120, 140, 150, 160ms; `duration: 0.12/0.14/0.15`                                                 | `--ds-duration-press`                                                       |                                                          |
| 200ms; `duration-200`                                                                            | `--ds-duration-fade`                                                        |                                                          |
| 220, 240, 250, 300ms; `duration: 0.24/0.25`                                                      | `--ds-duration-move`                                                        |                                                          |
| 400ms (wipe)                                                                                     | `--ds-duration-page`                                                        |                                                          |
| 480ms (letters)                                                                                  | `--ds-duration-reveal`                                                      |                                                          |
| 600ms background fade (shelf-logo)                                                               | `--ds-duration-page`                                                        | 600 → 400ms                                              |
| spring `visualDuration: 0.25` (run/strip)                                                        | `spring.snap`                                                               |                                                          |
| spring `0.35` (reader/flat, scene zoom)                                                          | `spring.move`                                                               | 0.35 → 0.45s                                             |
| spring `0.6` (browse/infinite)                                                                   | `spring.slab`                                                               |                                                          |
| `choreography.ts`, `flight.ts` (0.7–1.1s, `EASE_LIFT`, `SPRING` curve)                           | keep                                                                        | exempt; DESIGN.md › Motion                               |
| `.bi-link` (1px underline, 3px offset)                                                           | `.ds-link`                                                                  | 0.09em thick, 0.2em offset                               |
| `ring-*`/`outline-*` focus styles                                                                | `--ds-focus` (global in tokens.css)                                         | 2px ink, 3px offset                                      |

## Will Swap For (`lab/swaps`, PR #13)

| Now                                                                  | Token                                                      | Change                                        |
| -------------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------- |
| `.sw-root`, `--sw-sans`, `--sw-mono`, `--font-words`, `--font-marks` | `.ds-root`, `labFonts`, `--ds-font-sans`, `--ds-font-mono` |                                               |
| `--ink`                                                              | `--ds-ink`                                                 | same                                          |
| `--paper`                                                            | `--ds-paper`                                               | same                                          |
| `--mid` `#6b6b6b`, `.sw-mid`                                         | `--ds-muted`                                               | darker, `#5d5d5d`: 5.3:1 → 6.5:1              |
| `--faint` `#a6a6a6` at title/display                                 | `--ds-faint`                                               | darker, `#868686`: 2.4:1 → 3.6:1              |
| `.sw-faint` on `.sw-t2` (`askOrig`, Photo caption item line)         | `--ds-muted`                                               | faint fails at 16px                           |
| `--surface` `#f0f0f0`                                                | `--ds-surface`                                             | `#f3f3f3`                                     |
| `--rule` (1px `--surface`)                                           | `--ds-rule-line`                                           | rule colour `#e5e5e5`, visible now            |
| `--rule-ink`                                                         | `--ds-rule-ink`                                            | same                                          |
| `--t-1`, `.sw-t1`, `.sw-label`                                       | `.ds-label`                                                | leading 1.45 → 16px                           |
| `.sw-num`                                                            | `.ds-num`                                                  | adds tabular figures                          |
| `--t-2`, `.sw-t2`, `--lh-body` 1.45                                  | `.ds-body`                                                 | leading 1.45 → 1.5                            |
| `--t-3` 24 → 40px, `--lh-heading` 1.08, `--track-heading`            | `.ds-title`                                                | 28 → 48px, leading 1.1                        |
| `--t-4`, `--lh-display`, `--track-display` -0.05em                   | `.ds-display`                                              | tracking -0.045em, size same                  |
| `--w-medium` 500, `.sw-medium`                                       | `--ds-strong`                                              | 500 → 600                                     |
| `--w-regular`                                                        | `--ds-regular`                                             | same                                          |
| `--sp-N`                                                             | `--ds-space-N`                                             | same steps                                    |
| `--gutter` 16px, 48px from 1024px                                    | `--ds-gutter`                                              | 24px, 48px from 768px                         |
| `--r-1` 12px                                                         | `--ds-radius-card`                                         | same                                          |
| `--r-2` 24px                                                         | `--ds-radius-panel`                                        | same                                          |
| `--ease-out` `cubic-bezier(0.23,1,0.32,1)`                           | `--ds-ease-enter`                                          |                                               |
| `--dur-press`                                                        | `--ds-duration-press`                                      | same                                          |
| `--dur-fade`, the 240ms stage fade                                   | `--ds-duration-fade`                                       | 240 → 200ms                                   |
| 650ms reveal beat, 120ms stage delay                                 | keep, local                                                | content timing, not a token                   |
| spring 0.42 (deck), 0.45 (photo), 0.5 (reveal)                       | `spring.move`                                              | 0.45s                                         |
| `.sw-press`                                                          | `.ds-press`                                                | same                                          |
| `.sw-link` (1px, 4px offset)                                         | `.ds-link`                                                 | 0.09em, 0.2em                                 |
| `:focus-visible` 1px ink                                             | `--ds-focus`                                               | 2px                                           |
| share card `fontSize` 15/18/19/26, radii 22/36 (OG images)           | `type.*.size`, `radius.*`, `hex.*`                         | OG images are 1200×630; use the nearest steps |
