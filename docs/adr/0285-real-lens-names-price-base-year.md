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
   The more idiomatic "v cenách 2026" / "в ценах 2026" (two characters longer each)
   is the owner's call; this record keeps "ceny 2026" / "цены 2026".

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
- The wider segment takes room from the subtitle beside it. At 1280 × 800 Projections'
  subtitle wraps to more lines in Real in every language (in English a third line, the
  top bar about 17 px taller; in Russian four lines). The figures and the grid's columns
  are unchanged.
- Property detail's top bar keeps the title and the actions on one row in every language.
  In English and Czech nothing else moves; in Russian at +5y the meta line under the
  title ("… · на 01.10.2031") wraps in Real and the top bar is about 18 px taller.
- The toggle grows leftward when Real is selected: the Nominal segment and the actions
  beside it move left by the suffix's width, about 85 px in English and 95 px in Russian.
- Open for the owner: the layout check measures the title row and the actions row, not
  the subtitle (`.page-sub`), so a wrapping subtitle is not guarded.
- `SegmentedToggle` options take an optional `suffix` (a `.narrow-hide` span) and
  `onClass` (a class while pressed); other toggles are unchanged.
