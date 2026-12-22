# UI system

What the app looks like and which token or rule to use. The values live in
[`src/ui/styles/tokens.css`](../../src/ui/styles/tokens.css); this page says what each is
for. The decisions are in the ADRs named per section.

Rules that a check enforces (`pnpm lint:css` and the tests in
`src/ui/styles/__tests__/`):

- A colour is a token: no hex value in a stylesheet but `tokens.css`. (The brand mark's SVG
  carries its own colours, `BrandMark.tsx`.)
- A `font-size` is one of the seven sizes below, a `z-index` one of the `--z-*` tokens.
- A spacing token is one of the scale's; every class and custom property is in use.
- Text keeps 4.5:1 and a graphic that carries meaning 3:1 on the backgrounds tested in
  `contrast.test.ts`.

## Colours

Both themes define the same names. `<html data-theme="dark">` switches the values.

| Token                                | Light                                                 | Dark                                                  | For                                                                                                   |
| ------------------------------------ | ----------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `--paper`                            | `#f5f3ee`                                             | `#16181a`                                             | the page                                                                                              |
| `--paper-2`                          | `#efece4`                                             | `#1b1e20`                                             | the sidebar, the year-by-year grid's first and last rows, pills, segmented capsules, a button's hover |
| `--surface`                          | `#fbfaf7`                                             | `#202427`                                             | panels, tiles, tables, chart cards, inputs                                                            |
| `--surface-raised`                   | `#efece4`                                             | `#262b2e`                                             | inset confirm rows, the date popover, an import row a file is dragged over                            |
| `--ink`                              | `#1c1b19`                                             | `#e9e6df`                                             | text and figures                                                                                      |
| `--ink-soft`                         | `#6b6862`                                             | `#a8a49b`                                             | all secondary text, axis ticks, chart markers                                                         |
| `--hairline`, `--hairline-strong`    | `#e2ddd3`, `#d2ccbf`                                  | `#2c3033`, `#3a3f43`                                  | row and panel rules, pills and capsules; the borders of buttons and inputs                            |
| `--accent`, `--accent-soft`          | `#16484c`, `#2c6a6e`                                  | `#5fb6ba`, `#7fc9cd`                                  | the primary button, links, the focus ring, whatever is selected; its hover                            |
| `--accent-wash`                      | `#e7eeed`                                             | petrol at 16 %                                        | a milestone or edited row, the current page, the info banner                                          |
| `--on-accent`                        | `#f4f1ea`                                             | `#16181a`                                             | text on a filled button                                                                               |
| `--brass`, `--brass-text`            | `#9a7b3f`, `#7a602c`                                  | `#c2a368` (both)                                      | the timeline's completion marker; brass as text: the brand, the Real lens                             |
| `--positive`, `--negative`           | `#2e6f4e`, `#a23a2c`                                  | `#66c08a`, `#ea8c7e`                                  | good and bad figures, errors                                                                          |
| `--positive-wash`, `--negative-wash` | `#e6efe8`, `#f3e6e2`                                  | green, red at 14, 10 %                                | the backgrounds of badges; red also behind errors and a danger button's hover                         |
| `--negative-strong`                  | `#862e22`                                             | `#f2aa9f`                                             | the hover of a filled danger button                                                                   |
| `--warn`                             | `#7d6532`                                             | `#d9b873`                                             | warnings                                                                                              |
| `--chip-bg`                          | `#f1ead9`                                             | `#2a2f33`                                             | warning badges and banners, the selected Real lens                                                    |
| `--series-1` … `--series-5`          | `#16484c`, `#9a7b3f`, `#5a6b72`, `#9c5b47`, `#857b63` | `#5fb6ba`, `#d9b873`, `#8fa4ac`, `#d18a72`, `#c9c0ad` | chart series, in order ([Charts](#charts))                                                            |
| `--series-2-text`                    | `#7a602c`                                             | `#d9b873`                                             | the second series' colour as text                                                                     |
| `--chart-pos`, `--chart-neg`         | `#2e6f4e`, `#a23a2c`                                  | `#4f9e74`, `#c9705f`                                  | the bars above and below zero                                                                         |
| `--hover-wash`, `--scrim`            | ink at 4 %, 45 %                                      | white at 6 %, black at 60 %                           | a hovered row or control; behind a modal                                                              |
| `--topbar-bg`, `--grain`             | paper at 85 %, ink at 1.8 %                           | paper at 85 %, white at 1.5 %                         | the sticky top bar; the page's paper grain                                                            |

There is one secondary ink (ADR 0292). Text is `--ink` or `--ink-soft`; a third grey would
not be told apart.

## Type

Two families: `--font-display` (Fraunces) for headings (panel, section, modal, empty
state), the brand and KPI figures; `--font-text` (Public Sans) for the page title in the
top bar and everything else. Figures use tabular, lining numerals
(`--num`). Seven sizes, named by role (ADR 0292):

| Token         | Size  | For                                                           |
| ------------- | ----- | ------------------------------------------------------------- |
| `--fs-micro`  | 11 px | eyebrows, tile labels, table heads, badges, axis ticks        |
| `--fs-small`  | 12 px | hints, help, legends, small buttons, pills, the compact grid  |
| `--fs-table`  | 13 px | tables, buttons, banners, chart titles                        |
| `--fs-body`   | 14 px | body text, inputs, the navigation                             |
| `--fs-panel`  | 16 px | panel, section and modal headings                             |
| `--fs-title`  | 20 px | page titles, empty-state and start-up error titles, the brand |
| `--fs-figure` | 24 px | KPI figures                                                   |

## Spacing

A 4 px scale with two half steps (ADR 0292):

| Token      | Size  | Token  | Size  |
| ---------- | ----- | ------ | ----- |
| `--s-half` | 2 px  | `--s4` | 16 px |
| `--s1`     | 4 px  | `--s5` | 24 px |
| `--s1h`    | 6 px  | `--s6` | 32 px |
| `--s2`     | 8 px  | `--s7` | 48 px |
| `--s3`     | 12 px |        |       |

- The half steps are for the inside of a small control and for a dense row; between blocks
  use the 4 px steps.
- A table's body cells are padded 8 px above and below, its head cells 12 px. The
  year-by-year grid's body cells are tighter: 6 px, with 4 px at each side (ADR 0211).
- Corners: `--r-sm` (6 px) for controls, `--r-md` (10 px) for panels, `--r-pill` for pills
  and badges.

## Buttons

One rule per role (ADR 0201), also written beside `Button` in
[`src/ui/components/Button.tsx`](../../src/ui/components/Button.tsx):

| Slot                                                             | Look                                     | Size   |
| ---------------------------------------------------------------- | ---------------------------------------- | ------ |
| The page's one main action (top bar)                             | primary, with an icon                    | normal |
| Add in a panel head or a row list                                | default, plus icon, "Add …"              | `sm`   |
| Submit in a form or modal                                        | primary, right-most                      | normal |
| Cancel or Discard in a form or modal                             | ghost, left of submit                    | normal |
| Other actions in the top bar or a form                           | default                                  | normal |
| Other actions in a panel head, a chart card or the sample banner | default or ghost                         | `sm`   |
| Destructive confirm in a row                                     | `ConfirmRow`                             | `sm`   |
| Destructive confirm in a modal                                   | danger, right-most                       | normal |
| A confirm that replaces data                                     | danger, filled (ADR 0290)                | normal |
| A row's actions                                                  | `RowAction`, icon only, 28 px (ADR 0199) | —      |

At most one primary is visible per region: the top bar, an open form, a modal. An icon-only
target is at least 24 × 24 px. A one-of-several choice is a segmented control, a radio group
with one Tab stop (ADR 0291).

## Charts

- **Series colours** are `SERIES` in
  [`src/ui/model/chartSeries.ts`](../../src/ui/model/chartSeries.ts), which point at
  tokens: petrol `--series-1`, brass `--series-2`, slate `--series-3`, clay `--series-4`,
  sand `--series-5`. A chart's only line is petrol. Signed bars use `--chart-pos` and
  `--chart-neg`, which are for bars only (ADR 0280).
- **Not by colour alone:** on Scenario compare each line also has a dash pattern, and Base
  is solid, thicker and drawn on top (ADR 0114, ADR 0280).
- **Axis ticks** are `--fs-micro` in `--ink-soft` and never wrap (ADR 0114). They sit on
  round values and round years, and zero reads `0` (ADR 0280).
- **Swatches** in the legend and the tooltip: a short line with its dash for a line, a
  10 px square for a bar (ADR 0280).
- **Markers** are vertical lines in `--ink-soft`: a fixation end is dashed with a diamond
  (ADR 0210), the as-of year is solid with its year as a label (ADR 0286).

## Breakpoints

The table at the top of
[`src/ui/components/layout.css`](../../src/ui/components/layout.css) lists every width
query. Keep it in step. The smallest window is 900 × 600, and the app opens at 1280 × 800.
