# 0286. The As-of year is marked on the projection charts

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-21
- Source: issue #779 (unit U9 of the 2026-12 design review, finding G4; tracking #744).
  Decided by the orchestrator of the 2026-12-20 night run under the owner's delegation.
- Related: [0210](0210-chart-reset-markers.md) (the dashed fixation-end markers this line
  must not be confused with), [0150](0150-one-asof-resolver.md) (the one as-of resolver
  the marked year comes from), [0114](0114-a11y-skip-link-charts.md) (the charts' accessible
  names, legend swatches and tables, which stay as they are),
  [0280](0280-charts-style-round-2026-12.md) (the X axis and swatch system the line uses)
- Topic: Charts: as-of marker
- Trigger: every time the owner moves the As-of picker past the first projection year on
  the Dashboard or on Property detail
- Likelihood: routine (the +1y / +5y presets and the calendar beside the picker)

## Context

With As of set to, say, +5 years, the KPI band is headed "Projection year Y5 · 2031" and
every tile changes, but the charts under it look the same as today's (apart from losing
the rate-reset markers that are now in the past). The owner moves a time control and the
time-based visuals do not answer.

## Decision

1. **The line.** When the resolved as-of date (ADR 0150) rounds to a projection year after
   year 0, every projection chart on the Dashboard (all six) and on Property detail (both)
   draws a vertical reference line at that year's calendar year: solid, 1 px,
   `var(--ink-soft)`, with the calendar year as a small label (the tick labels' size) at
   the top of the plot, right of the line in the first half of the years and left of it
   after, so it stays inside the plot, with a 3 px halo in the card's `--surface` so it
   stays legible over a bar or a line. Bar charts draw it too.
2. **No line in year 0.** No line while the as-of date, today included, is in year 0
   (records in force on that date). Today follows the KPI band (ADR 0150 §2): once today is
   six months or more past the base date it rounds to Y1, and Today draws the line at the
   base year + 1.
3. **Distinct from the reset markers.** The fixation-end markers stay dashed with a diamond
   (ADR 0210). An as-of year that is also a reset year draws both; the label sits 7 px off
   the line, clear of the diamond.
4. **Legend.** While the line is drawn the legend gains one entry, named with the As-of
   picker's own label (`common.asOfLabel`), after the series and the reset marker. Its key
   is a vertical solid-line swatch in `--ink-soft` (16 × 10 px, 1.5 px, like the reset
   marker's key without the dash and the diamond), so it reads neither as a series'
   horizontal key nor as a reset marker. Charts with no legend today gain one while the
   line is drawn, because the legend is the only place that names it:
   - the one-series net cash flow bars (Dashboard and Property detail) show the As-of entry
     alone: their bars are green and red, so a one-colour series key would misname them;
   - the one-series LTV line chart shows its series key, then the As-of entry, as a
     line chart's legend does.

   No new dictionary text, so no `wording.md` entry.

5. **Pure mapping.** The year comes from the as-of basis the page already computes:
   `asOfChartYear` (`src/ui/model/dashboard.ts`) returns the basis' calendar year in a
   projection year, else none; the views carry it as `asOfYear`, and `ChartCard` takes it
   as a prop. The label side is `asOfLabelSide` (`src/ui/model/chartData.ts`).
6. **Unchanged.** The tooltips, the chart tables, the charts' accessible names
   (ADR 0114) and Scenarios (no as-of, no prop) do not change.
7. **Contrast and motion.** `--ink-soft` on the chart card's `--surface` is 5.32:1 in
   light (`#6b6862` on `#fbfaf7`) and 6.29:1 in dark (`#a8a49b` on `#202427`), above the
   3:1 a meaningful graphic needs (WCAG 1.4.11). Recharts draws a reference line without
   an entry animation, so it appears at once with or without reduced motion.

## Consequences

- Owner review point: the base date is usually some months old, so Today will often be in
  Y1 or later and the default Dashboard and Property detail views will often show the line.
- Tests: `src/ui/model/__tests__/asOfChartYear.test.ts` (none in year 0, the KPI band's
  year at +1y and +5y and for Today in Y1), `src/ui/model/__tests__/chartData.test.ts`
  (the label side),
  `src/ui/components/__tests__/ChartAsOfMarker.test.tsx` (the line, its label's side and
  halo and the vertical legend key with a year and not without, on line and bar charts,
  which charts gain a legend, both markers on a shared year, the name and table unchanged),
  `src/ui/components/__tests__/ChartShapes.test.tsx` (the tooltip unchanged), `src/ui/model/__tests__/dashboardView.test.ts`,
  `src/ui/model/__tests__/propertyDetailView.test.ts`,
  `src/ui/pages/__tests__/DashboardCharts.test.tsx` (six lines at +5y, none today),
  `src/ui/pages/__tests__/PropertyAsOfMarker.test.tsx` (two lines at +5y, none today) and
  `src/ui/styles/__tests__/contrast.test.ts` (3:1 in both themes).
- No engine, parity, golden, stored-data or export change.
