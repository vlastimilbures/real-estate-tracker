# 0292. A type scale, a spacing scale and one secondary ink

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-22
- Source: the 2026-12 design review (night run 2026-12-20, tracking #744), unit U16: issue
  #783 (finding G33). The owner delegated the decision for the night run.
- Amends: [0222](0222-kpi-band.md) (the band's cell: 8 px × 12 px padding and a 24 px
  figure, not 10 px × 12 px and 22 px; the height caps stay),
  [0205](0205-properties-list-fits.md) §4 (8 px above and below a row, not 7),
  [0211](0211-projection-grid-fits.md) §3 (the grid's cells: 4 px each side, figures 8 px
  apart, not 5 and 10),
  [0256](0256-font-sizes-whole-pixels.md) (seven font sizes, not twelve; the near sizes it
  left open are settled),
  [0282](0282-pages-style-round-2026-12.md) §6 (a zero Δ is in the one secondary ink, on a
  hovered row too),
  [0216](0216-scenario-compare-layout.md) §2 (the key figures' header, like every table
  head, is in the one secondary ink)
- Related: [0200](0200-dashboard-kpi-strip.md) §4 (where the tile's old padding, figure size
  and height caps were set, before 0222's band),
  [0114](0114-a11y-skip-link-charts.md) §4 (ticks stay 11 px in `--ink-soft`),
  [0157](0157-accessibility-batch.md) (text contrast on table rows, kept),
  [0272](0272-current-rule-likelihood-ui-rounds.md) §3 (a style round shares one record)
- Topic: Layout: type and spacing scale
- Trigger: n/a (styling; adds no handling)
- Likelihood: n/a (adds no handling)

## Context

- `tokens.css` held twelve font sizes "named by value until a type scale is chosen". Four
  of them carried 116 of 128 uses; the other eight were used one to three times each.
- Six off-scale spacing tokens were "named by value until a snap is decided" (2, 5, 6, 7,
  10 and 14 px, 53 uses) beside the 4 px scale. Both counts are at `aace34d6`.
- `--ink-soft` and `--ink-faint` were `#6b6862` and `#726c62` in light: one colour to the
  eye, two rules to follow (`--ink-faint` failed 4.5:1 on `--paper-2`, and in dark on a
  hovered row).
- No document described the visual system.

## Decision

1. **Seven font sizes, named by role.**

   | Token         | Size  | Replaces                    | Role                                                          |
   | ------------- | ----- | --------------------------- | ------------------------------------------------------------- |
   | `--fs-micro`  | 11 px | `--fs-11`                   | eyebrows, table heads, axis ticks                             |
   | `--fs-small`  | 12 px | `--fs-12`                   | hints, help, legends, the compact grid                        |
   | `--fs-table`  | 13 px | `--fs-13`                   | tables, buttons, chart titles                                 |
   | `--fs-body`   | 14 px | `--fs-14`                   | body text, inputs                                             |
   | `--fs-panel`  | 16 px | `--fs-15`, `-16`, `--fs-h3` | panel, section and modal headings                             |
   | `--fs-title`  | 20 px | `--fs-18`, `-19`, `-20`     | page titles, empty-state and start-up error titles, the brand |
   | `--fs-figure` | 24 px | `--fs-22`, `--fs-29`        | KPI figures                                                   |

   There is no `--fs-hero`: the one 29 px rule was the full-size KPI tile, which no page
   shows (every tile is the band's compact one).

2. **Spacing: the 4 px scale and two half steps.** `--s1`…`--s7` (4, 8, 12, 16, 24, 32 and
   48 px) stay. 2 px and 6 px keep a name, `--s-half` and `--s1h`. The other values snap,
   each to the side that takes less room where a row, a grid or a bar is tight:

   | Was   | Where                                                                                      | Now   |
   | ----- | ------------------------------------------------------------------------------------------ | ----- |
   | 5 px  | badge and health-marker gap, a field's label gap, pill and as-of input height, theme icons | 4 px  |
   | 5 px  | the year-by-year grid's cells, left and right                                              | 4 px  |
   | 7 px  | Properties rows, above and below                                                           | 8 px  |
   | 7 px  | the Guide's formula chip, at the side (8 px wrapped a paragraph onto one more line)        | 6 px  |
   | 10 px | table rows, above and below; the KPI cell, above and below                                 | 8 px  |
   | 10 px | the as-of input, a Data check chip and the theme icons, at the side                        | 8 px  |
   | 14 px | pills and segmented toggles, left and right                                                | 12 px |

3. **One secondary ink.** `--ink-faint` is gone; its uses take `--ink-soft`, the darker of
   the two in light and the lighter in dark, so no text loses contrast. `--ink-soft` keeps
   4.5:1 on the papers, the surface and a hovered, milestone or totals row in both themes
   (lowest: 4.69:1, dark, a milestone row).
4. **The scale is enforced.** stylelint allows only the seven sizes for `font-size`, and
   `uiScale.test.ts` fails on any other `--fs-*` or `--s…` token and on `--ink-faint`. A
   raw pixel padding is not checked.
5. **The visual system is documented** in
   [`docs/design/ui-system.md`](../design/ui-system.md): colours, type, spacing, buttons,
   charts and where the breakpoints are listed.

No text, figure, order or layout rule changes.

## Consequences

- KPI figures are 2 px larger and the band's cells 2 px shorter; ordinary table rows are
  4 px shorter, Properties rows 2 px taller; panel headings are 1 px larger, and
  empty-state titles 2 px.
- Secondary text in dark is a step lighter where it was `--ink-faint`.
- A new size needs a change to this record, not a new token beside it.
- Tests: `src/ui/styles/__tests__/uiScale.test.ts` (the exact tokens, no other in use),
  `src/ui/styles/__tests__/contrast.test.ts` (the ink on every row and paper).
