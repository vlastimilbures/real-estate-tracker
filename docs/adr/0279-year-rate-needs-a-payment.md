# 0279. A projection year's rate needs a month with a payment

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-20
- Source: issue #731 (found while killing mutation survivors for #728, PR #730; confirmed by
  an independent review). Decided by the orchestrator of the 2026-12-20 night run under the
  owner's delegation: fix the code to match the documented contract.
- Related: [0121](0121-first-positive-cash-flow-strict.md) (the same decimal.js zero trap),
  [0039](0039-golden-master.md) (golden master updated in the same commit)
- Topic: Engine: projection-year rate
- Trigger: a property year with schedule rows but no payment in it, in practice every year
  after a loan is repaid inside the 30-year horizon, or a whole projection year of a
  development loan before its first draw (rare)
- Likelihood: routine (the seed's three loans are all repaid before 2056)

## Context

`ProjectionYear.ratePa` is documented in `src/engine/types.ts` as the rate of the year's last
month with a payment (interest + principal > 0), and null when no month in the year has one.
`yearSlice` (`src/engine/yearGrid.ts`) tested that with `isPositive()`. In decimal.js
`new Decimal(0).isPositive()` is `true`, so the test meant "≥ 0": a zero-payment month after
payoff still set the year's rate, and the null branch never fired for a year with schedule
rows. ADR 0121 met the same trap in the first cash-flow-positive year.

On the seed, javorova is repaid in 2051. Its years 2052 to 2056 have no interest, no principal
and no debt service, yet showed `ratePa = 0.045` (the post-fixation reset rate of the empty
rows) instead of null.

No screen and no export reads `ProjectionYear.ratePa`. The Amortization table and its Excel
export read `AmortizationRow.ratePa`, the schedule row's rate, which does not change. Checked
by searching `src/` for `ratePa` readers: outside the engine, only `AmortizationRow` readers
(`src/ui/model/propertyDetail.ts`, `src/ui/pages/propertyDetail/AmortizationTable.tsx`).

## Decision

1. `yearSlice` takes a month's rate only when its interest plus principal is strictly greater
   than zero (`greaterThan(ZERO)`), as the contract in `types.ts` says. The contract does not
   change.
2. A property year whose months carry no payment (every year after payoff) has
   `ratePa: null`, like the years before a future purchase and year 0 already do.
3. A year with at least one paying month keeps the rate of its last paying month. Zero rows
   after the payoff month in the payoff year no longer set it.

## Consequences

- The golden master changes for `ratePa` only. Measured on the seed, `mixed`,
  `mixedCashOutside`, `mixedWithRefi`, `eventsWithRefi`, the events variant of `mixed` and
  the golden master's edge-loan portfolio, under the base assumptions, a rate shock and an
  inflation shock: every other field of every property year is identical before and after,
  and every changed value goes to null (0.045, or 0 for the zero-rate edge loan, e.g.
  javorova 2030 in `zeroRate`), each in a year after payoff. The portfolio projection, the
  KPIs, the schedules and the snapshots do not change.
- No parity target changes: `ratePa` per year is not a target. The target change log gets a
  "no target changed" row, as for ADR 0235.
- Nothing the owner sees changes, on screen or in an export.
- New tests in `year-grid.test.ts` pin a zero-payment year (null), the last paying month's
  rate winning over later zero months, and the seed's javorova years 2052 to 2056.
