# 0282. Pages style round, 2026-12

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-20
- Source: the 2026-12 design review (night run 2026-12-20, tracking #744), unit U2: issue
  #772 (findings G8, G9, G10, G30); unit U4: issue #780 (G34, G35; items 6 and 7); unit
  U12: issue #775 (G15; item 8). The owner delegated the decision for the night run.
- Amends: [0222](0222-kpi-band.md) §1, §2 and §3 (the cell's three rows; the Net worth
  foot prints its unit once and keeps one row, its cell as wide as that needs),
  [0274](0274-sections-current-rule.md) §1.4, §1.5 and §1.6 (Property detail's section
  links take one row in a narrow window, as the Guide's; the clipping check applies from
  1,100 px),
  [0198](0198-asof-hint-own-row.md) §5 (on Property detail the as-of hint shares the
  picker's row when it fits), [0205](0205-properties-list-fits.md) §3 (the undrawn note
  stays on one line, item 8)
- Amended by: [0292](0292-type-and-spacing-scale.md) (§6: a zero Δ is in `--ink-soft`, the one
  secondary ink, on a hovered row too)
- Related: [0272](0272-current-rule-likelihood-ui-rounds.md) §3 (a style round shares one
  record), [0289](0289-dscr-thin-cover-and-flow-basis-headers.md) (the same issue's DSCR
  word and flow headers), [0215](0215-property-detail-top.md) §3 (Property detail's tiles and as-of
  picker), [0097](0097-compare-delta-view.md) and [0178](0178-display-follows-rounded-value.md)
  (the Δ vs Base view; its zero follows the printed text, item 6),
  [0216](0216-scenario-compare-layout.md) (the key-figures table, item 7),
  [0158](0158-layouts-hold-in-czech-and-russian.md) (section navs wrap; its section-nav
  part is now 0274's), [0225](0225-sweep-round-2.md) §2 (the Guide's one row)
- Topic: Layout: pages style round
- Trigger: n/a (layout and styling; adds no handling)
- Likelihood: n/a (adds no handling)

## Context

The 2026-12 design review captured every screen in en, cs and ru, light and dark, at
1280 × 800 (`main` @ `aace34d6`). On the pages lane it found:

- **G8.** On the Dashboard the Net worth foot ("Assets 29,0 M Kč · debt 9,4 M Kč") wraps
  to two lines. The feet sit at the bottom of their cells, so Net cash flow's, LTV's and
  DSCR's land about 13 px lower than the horizon group's (y ≈ 333 against y ≈ 320).
- **G9.** Property detail's band shows Market value, Debt and Equity as bare numbers
  ("9 699 642") beside "(6 433 Kč)/mo" in the same band.
- **G10.** Property detail spends about 100 px between the top bar (y = 115) and the band
  (y ≈ 243) on the As-of row, which sits alone with 32 px above it and 48 px below.
- **G30.** At 900 × 600 Property detail's eight section links wrap to two rows under the
  title, so the sticky top bar takes about 30 % of the window. The Guide already keeps
  its links in one sideways-scrolling row below 1,100 px (ADR 0225 §2).

These are layout and styling adjustments: no rule, limit, stored data or export changes, so
they share this record (ADR 0272 §3). Later PRs of the round append numbered items.

## Decision

1. **KPI band: three rows, feet on one line.** A cell of the KPI band reads label, figure
   and foot from the top; the foot is no longer pushed to the cell's bottom. Labels and
   figures are one line each, so every foot of a one-row band starts on the same line, in
   both of the Dashboard's groups and in Property detail's band. A foot that needs two
   lines grows downward. Amends ADR 0222 §1.
2. **The Net worth foot prints its unit once.** "Assets 29,0 M · debt 9,4 M Kč": the first
   amount is in M without "Kč" (`fmtM`), the second keeps "M Kč", so the foot stays one
   row at 1280 × 800 in en, cs and ru. The dictionary text `dashboard.stripAssetsDebt` is
   unchanged; only the amount passed in changes. The undrawn note and the real-lens note
   follow as before and may wrap. The Net worth cell may take the width its one-row
   assets · debt needs; the other cells share the rest. Amends ADR 0222 §2 and §3 (cells
   share a group's width equally).
3. **Property detail's stock figures carry their unit.** Market value, Debt and Equity show
   the full amount in crowns followed by a muted "Kč", in the size and colour of Net cash
   flow's "/mo" (the band's `.unit`). The figure itself is unchanged.
4. **Property detail's As-of row is slim.** 16 px above and 16 px below it, so the band
   starts about 60 px higher. The as-of hint ("Future dates show the nearest projection
   year…") sits on the same row, left of the picker, when both fit; otherwise it goes under
   the picker as before, right-aligned, and the picker does not move either way. Amends
   ADR 0198 §5; the Dashboard's hint row is unchanged.
5. **Property detail's section links take one row in a narrow window.** Below a 1,100 px
   window they sit in one row that scrolls sideways, with a fade on the side that has more
   links; the current link is kept in view, clear of the fade, as on the Guide. From 1,100 px
   they wrap as before and every link is in view. Amends ADR 0274 §1.4 ("Property detail
   wraps at every width") and §1.5, which now cover both pages; §1.6's clipping check
   applies at 1,100 px and wider.
6. **Scenario compare: a zero Δ reads faint.** In the Δ vs Base view, a cell whose
   printed text is the formatted zero (`0,0 M Kč`, `0,00x`, `0,0 pp`, `0y`) is set in
   `--ink-faint`; a difference that rounds to zero counts, as its sign does (ADR 0178). The
   text does not change. The model flags the cell beside its text; the page only adds the
   class. On a hovered row the cell takes `--ink-soft`: `--ink-faint` over the hover wash is
   3.81:1 in the dark theme, under 4.5:1 (plain rows: 4.98:1 light, 4.55:1 dark; hovered
   with `--ink-soft`: 4.92:1 light, 5.27:1 dark). A dash (Base's column, a missing value)
   and a non-zero difference keep the ink. No good/bad colour: which direction is good
   differs per row. The Values view, its Δ net worth row included, and the Excel export
   are unchanged. Source: issue #780 (unit U4, finding G34).
7. **Scenario compare: Base alone is compact.** When Base is the only compared column and
   the key figures' panel gives the table at least 720 px, the table is at most 560 px
   wide, left in its panel, so a label and its value no longer sit 960 px apart. In a
   narrower panel (about 600 px in the minimum window) it keeps the full width, as 560 px
   there would leave a ragged strip. With one or more scenarios beside it, or a lone
   scenario without Base, the table is full width as before. The table's wrap is the
   container its width query measures. Source: issue #780 (unit U4, finding G35).
8. **Properties: the undrawn note stays on one line.** The note under a debt figure
   (`common.undrawnDebt`, "+0,5 M Kč to draw") no longer wraps inside its column
   (`white-space: nowrap`); the Debt column grows by the width it needs. In Czech it
   wrapped to three lines ("+0,5 M Kč / k dočerpání"), making those rows 68 px tall
   against 43 px. At 1280 px the table has more than 200 px of slack, so every column
   stays in view; at the 900 px minimum the first four columns stay clear of the pinned
   actions. Amends ADR 0205 §3. Source: issue #775 (unit U12, finding G15).

## Consequences

- No computed number, stored data, export or dictionary text changes.
- `ux-capture` checks the rules: every foot of a one-row band on one line and the Net worth
  foot on one row (`01-dashboard`), the As-of row's 16 px above and below (`20-`,
  `20b-property-detail…`), and below 1,100 px one row of section links with the current
  link clear of the fade (`20-property-detail`, `27-property-section-nav-focus` at `min`).
- Component tests pin the `Kč` unit of the three stock figures, the `one-row` class on
  Property detail's section nav and the one "Kč" at the end of the Net worth foot.
- Item 6: `compare.test.ts` pins the zero flag (a zero, a rounded zero, not a dash or a
  non-zero value); the page test pins the `ct-zero` class and unchanged text;
  `contrast.test.ts` keeps both inks at 4.5:1 on a plain and a hovered row in both themes.
  Item 7: the page test pins the `base-only` and `compare-wrap` classes;
  `compareTable.test.ts` pins the 720 px container query; `ux-capture` checks the table at
  most 560 px at the panel's left with Base alone in a wide panel (`40-scenarios` at
  1280 × 800), full width at the minimum window and with scenarios (`42-`,
  `43-scenarios-compare…`).
- Item 8: `ux-capture` checks every undrawn note on one line at 1280 px and wider
  (`expectPropertiesFit`, `10d-properties-undrawn`), beside the existing checks that every
  column is in view at 1280 px and the first four columns clear the actions at `min`.
