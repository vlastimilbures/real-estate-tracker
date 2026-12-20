# 0288. The year-by-year grid shows DSCR at 1280 px; the app opens at 1280 × 800

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-20
- Source: issue #770 (unit U11 of the 2026-12 design review, findings G13 and G14;
  tracking #744). Decided by the orchestrator of the 2026-12-20 night run under the
  owner's delegation.
- Amends: [0211](0211-projection-grid-fits.md) (twelve figure columns in view becomes every
  column up to and including DSCR; the app opens at 1280 × 800, not 1200 × 800)
- Related: [0161](0161-cash-to-owner.md) (the Cash to owner column),
  [0116](0116-prepayments-ui-and-review-fixes.md) (§12, optional columns shown only
  when they hold something), [0178](0178-display-follows-rounded-value.md) (decisions follow the
  value as printed)
- Topic: Projections: year-by-year grid
- Trigger: every look at the year-by-year grid on Projections or Property detail; the
  window size on a first launch
- Likelihood: routine

## Context

ADR 0211 made twelve figure columns fit the year-by-year grid at 1280 × 800. The thirteenth,
Cash to owner, is then cut in half and the fourteenth, DSCR, is behind a horizontal scroll.
DSCR is one of the four headline risk figures and the only one the grid never shows
without scrolling. Cash to owner (ADR 0161) equals Net CF in every year unless a
prepayment, a purchase or own cash makes them differ; in the sample portfolio it repeats
its neighbour on all 31 rows.

NOI was a signed flow, green when positive. It is positive in every year of a let flat, so
the column was green on all 30 rows and the colour said nothing.

The app opened at 1200 × 800, while every capture and every "fits at 1280" criterion uses
1280 × 800.

## Decision

1. **Cash to owner is an optional grid column.** The grid shows it only when, in at least
   one of the rows on screen (after the Nominal/Real lens), it prints differently from Net
   CF in whole Kč. Shaping: `projectionScreenColumns` (`src/ui/model/projection.ts`)
   filters `projectionGridColumns`; the Excel export keeps using `projectionGridColumns`
   and so always has the column. Where it shows, it stays right after Net CF.
2. **NOI is a plain flow:** ink when positive, red in parentheses when negative. Net CF and
   Cash to owner keep their sign tone. Every flow cell of the grid puts a negative in
   parentheses (CLAUDE.md §5); besides NOI, the one flow column that goes negative is
   Refinanced, when a refinance pays debt down (ADR 0130), which now reads "(123 456)" in
   red instead of "−123 456".
3. **The app opens at 1280 × 800** (`src-tauri/tauri.conf.json`). The minimum window stays
   900 × 600.
4. **Unchanged:** column order, the pinned Year column, the opening and final rows'
   emphasis, the compact rows and type of ADR 0211, the other optional columns.
5. The layout check (`expectProjectionGrid`, `ux-capture/layout/pages.ts`) now requires
   every column up to and including DSCR in view at 1280 px wide in English and Czech, in
   place of twelve figure columns. Russian does not fit (below) and keeps the floor of
   twelve; the type is not shrunk to make it fit.

## Consequences

- At 1280 × 800 with the sample portfolio the grid shows Value through DSCR without
  scrolling in English and Czech. Headroom measured with macOS fonts (the 982 px table
  wrap less the table's `min-content` width; negative = DSCR cut off):

  |     | Projections, nominal | Projections, real | Property detail |
  | --- | -------------------- | ----------------- | --------------- |
  | en  | +43 px               | +5 px             | +43 px          |
  | cs  | +52 px               | +13 px            | +52 px          |
  | ru  | −7 px                | −37 px            | −7 px           |

  In Russian DSCR is still cut off. Fitting it would take shorter Russian headers (a
  wording decision for the owner) or smaller type, which this record rules out. The real
  lens has little headroom in English.

- A saved window size (ADR 0064, `.window-state.json`) wins over the default: an existing
  install keeps its size until the window is resized; a new install opens at 1280 × 800.
- A portfolio with a prepayment, a purchase or own cash still shows Cash to owner, and
  then DSCR may again need a scroll at 1280 px.
- No computed number, stored data or export changes: the workbook is the same for the same
  data.
- No dictionary text changes.
