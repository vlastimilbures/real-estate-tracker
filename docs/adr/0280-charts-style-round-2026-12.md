# 0280. Charts style round, 2026-12

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-20
- Source: 2026-12 design review, units U7 (issue #768) and U8 (issue #773), tracking
  #744; the owner delegated the decision for the night run
- Related: [0114](0114-a11y-skip-link-charts.md) (the chart frame and its ticks),
  [0133](0133-ltv-yield-zero-value.md) (a percent axis starts at 0),
  [0272](0272-current-rule-likelihood-ui-rounds.md) (a UI round shares one record)
- Topic: Charts: axes and style
- Trigger: n/a (styling round; adds no handling)
- Likelihood: n/a (adds no handling)

## Context

Recharts picked every chart's ticks. On the Y axis it chose gridlines such as 0,55 M,
1,65 M, 8,5 % and 25,5 %, and the axis formatters rounded them for the label, so "Rent —
gross vs effective" read `0,0 · 0,6 · 1,1 · 1,7 · 2,2 M` and "Loan-to-value"
`0 · 9 · 17 · 26 · 34 %`: a label could be off by half a unit and the steps looked uneven.
On the X axis it dropped years by label width (`minTickGap`), so two charts side by side
showed `2030 · 2035 …` and `2026 · 2031 …`, and the years moved with the window width.
The CZK unit came from the largest data value, not the top tick, so an axis topped at one
million counted `1 000 k`, and zero read `0,0 M`, `0 k` or `0 tis.`.

This record is the charts lane's round (ADR 0272): its items are numbered, and later
changes of the same round add items.

## Decision

1. **The card picks both axes' ticks** (`chartAxes`, `src/ui/model/chartTicks.ts`), and
   `ChartBody` hands them to Recharts with the Y domain from the first to the last tick.
   - **Y:** the smallest step of 1, 2, 2,5 or 5 × 10ⁿ that spans the plotted values in at
     most six intervals. The axis always includes 0: it starts at 0 when nothing is
     negative, and the top tick is at least the largest value. A sign-stacked chart's
     extent is each year's positive and negative sums; a signed chart's is its one plotted
     series; overlaid lines (Scenario compare) take every series. An empty or all-zero
     chart counts to one million Kč (or 100 %).
   - **Percent axes** still start at 0 (ADR 0133) and step by 5, 10, 20 or 25 points
     (50 and more only above 150 %).
   - **X:** each year divisible by the step, then the last year. A round year closer than
     0,7 × step to the last is dropped; the first year leads only when it is at least
     0,6 × step before the first round year. The step is 5, and 10 on Scenario compare's
     three narrow cards. For 2026–2056: `2026 · 2030 · 2035 · 2040 · 2045 · 2050 · 2056`,
     and by 10 `2030 · 2040 · 2056`. The issue proposed 0,6 × step at both ends, which
     keeps 2050 beside 2056 by 10; on the narrow cards those two labels then touch, and
     at some widths Recharts dropped 2050 on some cards and not on others. Recharts keeps the first and last year,
     moved inside the plot when a label would overhang its edge (a line chart's first
     point sits on the edge, so Recharts would otherwise drop it). `minTickGap` stays as a
     guard, lowered from 28 to 2 px: it drops a year between them only on a very narrow
     card, where two labels would touch.
2. **The CZK unit and decimals follow the ticks.** The unit (M Kč, thousands, Kč) is
   picked from the top tick, so `1 000 k` reads `1,0 M`, and the card's unit subtitle
   follows. The decimals come from the step, so every label is exact: a step of 0,5 M
   prints one decimal, a step of 5 M none.
3. **Zero reads `0`** on every axis, in every language: no decimals and no unit suffix
   (`fmtCzkAxisTick`, and the percent axis).

Unit U8 (issue #773) adds items 4–7. Loan-to-value was drawn in slate (`--series-3`), the
colour of a secondary series, although it is its chart's only line. Bar charts showed a
line as their legend and tooltip key. In dark, the net-cash-flow bars used `--positive`
`#66c08a`, the most luminous large area on the Dashboard, which pulled the eye from the
KPI band. On Scenario compare every line was 2 px, so Base lay hidden under a scenario
that ran along it (e.g. "Rates +2pp" on net worth).

4. **Bars have their own colours.** Two chart-only tokens in `tokens.css` fill the signed
   bars (net cash flow, green above zero, red below), through `SERIES.positive` and
   `SERIES.negative`: `--chart-pos` light `#2e6f4e`, dark `#4f9e74`, and `--chart-neg`
   light `#a23a2c`, dark `#c9705f`. In light they equal `--positive` and `--negative`; in
   dark they are darker, about 4,8:1 and 4,4:1 on `--surface`. Text, tiles and tables keep
   `--positive` and `--negative`.
5. **Loan-to-value is petrol** (`--series-1`) on the Dashboard; on Scenario compare Base
   keeps petrol. "Rent — gross vs effective" keeps slate for Gross and petrol for
   Effective.
6. **A bar's key is a square.** The legend and the tooltip key a stacked or signed bar
   series with a filled 10 × 10 px square with 2 px corners; a line series keeps its line
   and dash.
7. **Base is drawn on top.** On Scenario compare's three charts Base is 2,5 px wide and
   drawn last; the scenarios are 1,5 px with their dashes. The legend and the tooltip keep
   the compared order, Base first. A line's width is the series' own (2 px when it names
   none), and a thicker line is drawn after the thinner ones.

Items 1–3 leave tooltips unchanged; items 4–7 change only colours, widths and the key's
shape. The Table view and every figure are unchanged. No dictionary text changes.

## Consequences

- The sample portfolio's nominal Rent axis reads
  `0 · 0,5 M · 1,0 M · 1,5 M · 2,0 M · 2,5 M` and its LTV axis
  `0 · 10 % · 20 % · 30 % · 40 %`. At the Dashboard's and Scenario compare's widths from
  1200 px up, charts side by side show the same round years and last year; on a much
  narrower card `minTickGap` may still drop a year. The equity-change chart starts a year
  later (its first bar is year 1), so it leads with that year.
- A chart's top gridline can sit above its largest value by up to one step.
- Tests: `src/ui/model/__tests__/chartTicks.test.ts` (the pinned axes, a signed and a
  stacked extent, an empty chart, the year rule), `src/ui/components/__tests__/ChartAxes.test.tsx`
  (the card hands the ticks to both axes; a Dashboard-width card keeps its first year),
  `src/lib/__tests__/format.test.ts` (zero tick).
- Items 4–7: in dark the net-cash-flow bars recede behind the KPI band, while red and
  green figures in tables and tiles read as before. The bar colours keep 3:1 on the
  surface (WCAG 1.4.11).
- Tests for items 4–7: `src/ui/styles/__tests__/contrast.test.ts` (the two tokens, both
  themes), `src/ui/model/__tests__/dashboardView.test.ts` (LTV petrol, the bar tokens),
  `src/ui/model/__tests__/compare.test.ts` and `src/ui/model/__tests__/chartData.test.ts`
  (line widths, drawing order, tooltip order), `src/ui/components/__tests__/ChartShapes.test.tsx`
  (square and line keys, the widths handed to Recharts).
