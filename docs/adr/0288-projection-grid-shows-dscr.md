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
- Trigger: every look at the year-by-year grid on Projections or Property detail, and every
  app launch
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
   Cash to owner keep their sign tone. The grid's flow cells all put a negative in
   parentheses (CLAUDE.md §5); no other flow column is negative in practice.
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
  scrolling in English and Czech. Measured with macOS fonts, DSCR's right edge against the
  panel's: Czech 0 px (an exact fit) on Projections and Property detail; Russian 7 px
  past it on Projections and 37 px on Property detail, so in Russian DSCR is still cut
  off. Fitting Russian would take shorter Russian headers (a wording decision for the
  owner) or smaller type, which this record rules out.
- A portfolio with a prepayment, a purchase or own cash still shows Cash to owner, and
  then DSCR may again need a scroll at 1280 px.
- No computed number, stored data or export changes: the workbook is the same for the same
  data.
- No dictionary text changes.
