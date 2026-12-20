# 0285. The Real lens names its price base year

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-21
- Source: issue #778 (unit U6 of the 2026-12 design review, finding G27; tracking #744).
  Decided by the orchestrator of the 2026-12-20 night run under the owner's delegation.
- Related: [0023](0023-cpi-deflator.md) (real money is in baseDate prices,
  deflated by the CPI index), [0215](0215-property-detail-top.md) (§2, the top bar's
  `.narrow-hide` labels), [0157](0157-accessibility-batch.md) (text contrast on layered
  backgrounds)
- Topic: Shell: Nominal / Real lens
- Trigger: every page with the Nominal / Real toggle in its top bar while Real is selected
- Likelihood: routine

## Context

Switching the lens to Real changes every money figure in the app, but the only lasting
sign was which half of a small top-bar toggle was filled; the panels say "Real Kč" in
11–12 px hints. Nothing said which year's prices "real" means. Real money is in the prices
of the projection start, Assumptions' base date: the engine's price index `cpiAt` is 1
there and grows from it (ADR 0023).

## Decision

1. **The selected Real segment names its price base year.** With Real selected the
   segment reads `common.real`, a space and the new entry `common.realPriceBase(year)`;
   that text is the button's accessible name:
   - en "Real · 2026 prices"
   - cs "Reálné · ceny 2026"
   - ru "Реальные · цены 2026"

   With Nominal selected the segment reads `common.real` ("Real") as before. The Czech
   text keeps today's segment word "Reálné" (the issue's draft had "Reálně") so the
   segment says the same word with and without the year, matching "Nominální".

2. **The year is the engine's.** `priceBaseYear(assumptions)` (`src/engine/real.ts`) is
   the calendar year of `baseDate`, the date where `cpiAt` is 1; `usePriceBaseYear`
   (`src/state/priceBaseYear.ts`) reads it from the stored Assumptions. The year is printed
   plainly (no digit grouping). Before the data has loaded the segment reads "Real".
3. **The selected Real segment takes the brass wash:** background `var(--chip-bg)`, text
   `var(--brass-text)` (`.segmented button.on.lens-real`, `controls.css`). The pair
   keeps WCAG AA (4.5:1) in both themes (`contrast.test.ts`). The selected Nominal
   segment keeps today's style.
4. **Narrow windows:** below 1100 px the "· 2026 prices" part is visually hidden like the
   other narrow top-bar labels (`.topbar .narrow-hide`), so the top bar does not grow; the
   brass wash stays and the full text stays the accessible name.
5. **No figure changes:** no computed number, stored data or export changes.
6. **Checked:** the capture screen `20f-property-detail-real-asof-5y` (a layout screen,
   so CI also runs it in Czech and Russian) checks that Property detail's top bar keeps
   the title and actions on one line with Real selected at 1280 px; `pickReal` checks the selected
   segment's full name and wash.

## Consequences

- A user in Real sees which year's prices every figure is in, and the wash marks the
  lens on every page.
- A base date late in a year (for example 31.12.2025) names that year, as the index is
  anchored there.
- The wider segment takes room from the subtitle beside it: at 1280 × 800 in English,
  Projections' subtitle wraps to a third line in Real and its top bar is about 17 px
  taller. The figures, the grid's columns and the Property detail top bar's single row
  are unchanged.
- `SegmentedToggle` options take an optional `suffix` (a `.narrow-hide` span) and
  `onClass` (a class while pressed); other toggles are unchanged.
