# Real Estate Tracker — Specification

Describes the behaviour of the current release; planned work lives in
[`docs/roadmap.md`](docs/roadmap.md).

Each subsection that rests on ADRs ends with a `Decisions:` line naming them (`docs/adr/`);
an ADR stays inline only where it alone explains a rule. Parity targets and the sample
portfolio live in `.claude/rules/engine-parity.md`.

## 1. Overview

A local-first macOS desktop app for tracking a personal portfolio of rental
apartments — their mortgages, leases, valuations and costs — and projecting value,
rent, cash flow and net worth over 30 years in both **nominal** and **real**
(inflation-adjusted) terms, with what-if scenario analysis, dev/phased mortgages, future-dated properties, an as-of snapshot lens, CSV import,
JSON backup/restore, Excel export, dark mode, and a multi-language UI.

- **Single user, fully offline.** All data stays on the Mac (SQLite file). No
  cloud, no auth, no telemetry.
- **Currency:** Czech koruna (CZK), locked. The domain includes Czech specifics —
  annuity ("anuita") mortgages with **fixation periods** and rate **reset** at re-fix, the
  SVJ/fond-oprav building fund, and `daň z nemovitých věcí` (property tax).
- **Source of truth for behaviour:** this specification and the ADRs. The verified parity
  targets for the fictional sample portfolio in `.claude/rules/engine-parity.md` are the
  regression baseline. Where a formula is in doubt, Czech banking practice
  decides, and a target changes only through an ADR and the target change log.

Decisions: ADR 0003, 0058, 0081.

## 2. Goals / non-goals

**Goals**

- Compute the current snapshot, 30-year projections, charts and KPIs to the parity
  targets within ±1 Kč (money) and ±0.0001 (ratios).
- Make data entry pleasant (forms + validation) instead of spreadsheet rows.
- Scenario analysis: named assumption overrides, time-aware shocks, side-by-side
  comparison, one-click stress presets.
- Be correct-by-construction: a pure, unit-tested engine decoupled from UI/storage.
- Support dev/phased mortgages (tranche draws + interest-only period), refinancing by
  successor blocks, and future-dated properties.
- Let the user view the portfolio on any date within the projection window (as-of lens).

**Non-goals (v1)**

- Multi-user, sync, or cloud. Multiple portfolios/entities. Bank/API integrations.
  Tax filing. Mobile. These may come later but are out of scope now.

## 3. Users & top tasks

Primary user: the portfolio owner (finance-literate, not a developer).

- See "where do I stand today" (net worth, LTV, cash flow, DSCR) at a glance.
- Add / edit a property, its mortgage(s), leases, valuations and costs.
- Read the 30-year projection per property and for the whole portfolio.
- Flip Nominal/Real; adjust assumptions and watch results update.
- Create and compare what-if scenarios; run stress tests.
- View the portfolio as it will stand on a future date.

## 4. The financial engine (the heart — pure, no UI, no IO)

All logic below lives in a standalone module (`src/engine`) with **no** imports from
React, Tauri, or the database (enforced by dependency-cruiser and ESLint). Inputs are plain
typed objects; outputs are plain typed objects. **Deterministic**: the base date is an
explicit input — never read the system clock inside the engine. **Money is never a float**
(see §8). Engine inputs are branded: dates are `IsoDate` (a `Date` at UTC midnight), rates
are `Rate` and Kč amounts are `Money` (both `Decimal`). Values get a brand only through the
constructors `isoDate`/`utc`, `rate` and `money`; outputs are plain
`Decimal`.

Decisions: ADR 0025, 0074.

### 4.1 Inputs (domain model)

```
Assumptions {
  baseDate: IsoDate                // the owner-set "Projection start"
  appreciationPa: Rate             // default 0.04
  rentIndexationPa: Rate           // default 0.03
  vacancyAllowance: Rate           // default 0.05
  postFixationResetRatePa: Rate    // default 0.045
  horizonYears: int                // default 30
  inflationPa: Rate                // default 0.025  (CPI; drives real terms)
  sellingCostPct: Rate             // 0–1 of the horizon value; selling costs taken off the
                                   // levered IRR's terminal value only (stored,
                                   // default 0)
  defaults: { propertyTaxYr, insuranceYr, mgmtPctRent, maintPctRent, svjMonthly, otherYr }
  // scenario-only shock overrides (not stored in the base assumptions table):
  inflationShock?: { deltaPa, durationYears }  // temporary CPI spike from baseDate, then revert
  rateShock?:      { deltaPa, durationYears }  // temporary reset-rate spike; the window starts
                                               // at each loan's own fixation end,
                                               // a floating block's at baseDate
  valueShock?:     { pct, atYear }             // permanent value haircut from year N
}

Property { id, name, type?, sizeM2?, purchaseDate, purchasePrice,
           appreciationOverridePa?, rentIndexOverridePa?,
           active?: boolean,         // false ⇒ excluded from totals, projections, KPIs
           funding?: AcquisitionFunding }
           // address and garage are stored in the DB / CSV but not used by the engine

AcquisitionFunding { ownCash?, transactionCosts?, initialWorks?: Money, note? }
           // each part unknown when blank (never 0); own cash = all own money
           // paid in at acquisition, costs and works included. Set, changed and cleared
           // in the property form; a CSV sets amounts but never clears one

MortgageDraw { date: IsoDate, amount: Money }     // additional principal tranche (> 0)
MortgagePrepayment { date, amount: Money, effect: "lowerInstalment" | "shortenTerm",
                     fee?: Money }               // extra principal repaid (> 0), ADR 0273 §1
LoanRecast { date, maturity } | { date, instalment: Money }  // new maturity, ADR 0273 §4

MortgageBlock = PlainLoan | DevelopmentLoan
  common: { id, propertyId, startDate, initialPrincipal, fixationYears,
            interestRatePa, monthlyInstalment,
            contractMaturityDate?,    // consistency check only
            prepayments?: MortgagePrepayment[],  // plain and development loans
            recasts?: LoanRecast[] }
  PlainLoan:       loanTermYears?      // optional; blank ⇒ term derived from the instalment
  DevelopmentLoan: loanTermYears       // required
                   draws?: MortgageDraw[]
                   completionDate?     // interest-only until this date
  // A block is a development loan when it has draws or a completionDate
  // (prepayments and recasts never make it one).

Valuation { id, propertyId, validFrom, validTo?, marketValue }   // effective-dated
Lease     { id, propertyId, startDate, endDate?,  monthlyRent }  // effective-dated
HoldingCost { id, propertyId, propertyTaxYr?, insuranceYr?, mgmtPctRent?,
              maintPctRent?, svjMonthly?, otherYr? }  // blank ⇒ Assumptions default

Portfolio { properties, mortgages, valuations, leases, holdingCosts }
           // dynamic 1..N properties; no fixed slots; no code change needed to add a property
```

Holding-cost fallback is **per field**, not per record: each `HoldingCost` field that is
blank/undefined falls back to the matching `Assumptions.defaults` value; non-blank fields
override. (The seed sets an explicit `svjMonthly` per property to exercise this.)

**Input validation.** Every engine entry point runs `validateInputs` and raises a typed
`EngineValidationError` instead of producing NaN, Infinity or an unbounded loop.
The codes: `INVALID_DATE`, `NON_FINITE_NUMBER`, `NEGATIVE_AMOUNT`,
`NEGATIVE_PRINCIPAL`, `RATE_OUT_OF_RANGE`, `INSTALMENT_BELOW_INTEREST`,
`ZERO_RATE_ZERO_INSTALMENT`, `MISSING_TERM_FOR_DEV_LOAN`, `NON_POSITIVE_DRAW`,
`DRAW_BEFORE_START`, `DRAW_AFTER_SCHEDULE_END`, `DRAW_IN_LAST_TWO_PAYMENTS`,
`COMPLETION_BEFORE_START`, `DUPLICATE_BLOCK_START`, `REFINANCE_WITHIN_A_MONTH`,
`END_BEFORE_START`,
`DUPLICATE_HOLDING_COST`, `ORPHAN_ROW`, `HORIZON_NOT_POSITIVE`, `INVALID_TERM`,
`SHOCK_OUT_OF_RANGE`, `GROWTH_OUT_OF_RANGE`, `SHOCKED_RATE_OUT_OF_RANGE`,
`SHOCKED_INFLATION_OUT_OF_RANGE`, `ASOF_BEFORE_BASEDATE`, `NON_POSITIVE_PREPAYMENT`,
`EVENT_BEFORE_START`, `EVENT_AFTER_SCHEDULE_END`, `INVALID_RECAST`, `INVALID_RECAST_MATURITY`,
`RECAST_INSTALMENT_BEFORE_COMPLETION`. Loan events (ADR 0273 §7): a prepayment
amount above 0; a prepayment or recast after its block's start and before its schedule end; a
recast that sets exactly one of a maturity and an instalment; a recast maturity that leaves the next payment, stays within the term cap and, on a development
loan, falls after the completion's payment; a recast instalment above 0 and dated after the
completion. A block whose start date is invalid reports `INVALID_DATE` on it and skips the
checks that count from the start (event and draw dates against the start or the schedule
end, the recast maturity); the payment-grid walk raises a `RangeError` on an invalid date
instead of looping. `LEASE_OVERLAP` (two leases of one property overlap) is a write-time
rule outside `validateInputs`, and so is the instalment rule for a plain loan with an explicit term
(`INSTALMENT_BELOW_INTEREST`, or `ZERO_RATE_ZERO_INSTALMENT` at 0 %: the instalment must exceed the
first month's interest); a stored loan like that still loads and projects. Ranges:
interest 0–100 %, the post-fixation reset rate included; vacancy, cost shares and value
haircut 0–1; shock durations whole years ≥ 0; horizon a whole number ≥ 1; growth,
indexation, inflation and a property's growth overrides may be negative but must be
above −100 % (`GROWTH_OUT_OF_RANGE`); the reset rate plus a rate shock
stays within 0–100 % (`SHOCKED_RATE_OUT_OF_RANGE` on `rateShock`) and inflation plus an
inflation shock above −100 % (`SHOCKED_INFLATION_OUT_OF_RANGE` on `inflationShock`), checked
only when the level itself is valid; a value crash percentage must be finite. The funding
record's amounts must not be negative. The form, the CSV importer and backup restore reject
the same rows with a translated message. A scenario is checked the same way when
it is saved: its overrides applied to the saved assumptions, counting only the fields it
sets. Saving the assumptions refuses an edit that newly breaks a saved scenario's shocked
level and names the scenario. Restore only needs a scenario to be readable
(§7).

**Whole-number bounds.** On top of the engine rules, every user-data entry point — the
forms, the CSV importer and backup restore — bounds the whole-number fields it takes
(`src/lib/rules.ts`): projection horizon 1–100, fixation
0–50 years, loan term 1–50 years, property size 1–10 000 m². The size is the one bounded field
that is not whole: it takes at most one decimal place, e.g. 54.5. Restore reports a value outside
its range as `OUT_OF_RANGE` with the allowed range (a restore-only rule). It is a warning, not
a refusal: the confirm step lists it and asks "Restore anyway", so a backup the app
wrote does not fail on a bound alone. Above ten times the maximum a value stays a refusal
(`BEYOND_LIMIT`). The engine (`HORIZON_NOT_POSITIVE`, `INVALID_TERM`) and the database
CHECK constraints have no upper bound, so a database that already holds an out-of-range value
still loads; the Data check lists it. The store's pre-write check applies the same ranges after
the engine rules: it refuses a write that adds an out-of-range value or changes a stored one to
another, with the form's own range text on the field; a stored one blocks no other write, and
a fix saves.

**Date floor.** The forms and CSV import refuse a date before 01.01.1900; a stored one loads
and restores with no warning.

Decisions: ADR 0017, 0019, 0028, 0029, 0036, 0037, 0038, 0075, 0076, 0086, 0119, 0123, 0128,
0148, 0162, 0163, 0183, 0232, 0236, 0245, 0247, 0264.

### 4.2 Derived per-mortgage-block values

- `fixationEnd = startDate + fixationYears*12 months` (EDATE). A 0-year (floating) block
  has no fixation end: it pays its entered rate on every payment due on or before baseDate
  and the reset rate after it (`rateFixedUntil`; a floating block that starts after
  baseDate pays the reset rate from its first payment). It never counts as an ended
  fixation, so it gets no fixation-ended warning.
- `termMonths` — for plain loans without `loanTermYears`:
  `ceil(NPER(rate/12, -instalment, initialPrincipal))`. The **entered instalment is
  authoritative**; the term follows from it. With `loanTermYears` set,
  `termMonths = loanTermYears * 12`. Development loans require `loanTermYears` and derive
  their instalment from it; the entered instalment is not used and is read-only in the form.
- **Contract maturity check** (plain loans only): when `contractMaturityDate` is entered and
  the instalment-implied maturity differs from it by more than 1 month, the UI shows a
  warning. The term is not changed.
- **One active block per property**: the active block is the one whose
  `startDate` is the latest `≤ asOf`. A later block is a **successor** that replaces its
  predecessor from its start date (a refinance). Two blocks of one property with the same
  start date are rejected (`DUPLICATE_BLOCK_START`). A block must start after
  `EDATE(start of the property's next-earlier block, 1)`: one starting on or before it is
  rejected, as is that earlier block (`REFINANCE_WITHIN_A_MONTH`; two refinancings
  within one month are not modelled). A successor that starts before its
  predecessor's fixation end is allowed with a non-blocking warning (it may be a top-up).
- **Opening balance** of the active block at baseDate: its payments due by baseDate (due
  dates `EDATE(startDate, k)`) **replayed** month by month with the rules below, for every
  running loan, plain or development. For an ordinary plain loan this equals the
  closed form (FV at the original rate and instalment, kept in the reference model as
  `closedFormBalance`). A plain loan whose instalment cannot repay it by its explicit term
  follows its payments as scheduled: at or below the month's interest (a loan stored before
  ADR 0264) it opens at the principal; viewed on or after maturity it opens at 0 (the payment at maturity cleared
  it). Blocks with `startDate > asOf` are _future_; `balance ≤ 0` ⇒ _closed_.

Decisions: ADR 0008, 0027, 0029, 0031, 0162, 0226, 0235.

### 4.3 Snapshot (the as-of lens)

`propertySnapshot(property, portfolio, assumptions, asOf?)` and `portfolioSnapshot` accept
an explicit `asOf` date; it defaults to `assumptions.baseDate`. An `asOf` before `baseDate`
raises `ASOF_BEFORE_BASEDATE`: earlier dates are reached by moving the Projection
start in Settings → Assumptions. The UI's **As-of** picker is bounded to
`[baseDate, baseDate + horizonYears]` and defaults to today moved into that window. One resolver
(`resolveAsOf`) moves the picked date, or today, into that window on every read, so
a stale value after a baseDate or horizon change never shows: the engine call, the picker
text, the Today pill and the page subtitles all use the resolved date. Today counts as today
only when the resolved date is today (a future baseDate shows the baseDate, dated). A date
less than six months after baseDate shows the effective-dated snapshot; a later one shows a
projection-year row on Dashboard, Property detail and, at Today, Properties,
so the tiles agree with the charts. The row is the **nearest whole year** on the baseDate
grid: `n = round(gridMonths(baseDate, asOf) / 12)`, counting months on the ADR 0021 month-end
grid (`lastGridMonthOnOrBefore`), as value growth and the CPI index do. With baseDate 1 Jan
2026, an as-of of 1 Aug 2026 (7 months) shows year 1 and 1 Jul 2028 (30 months) shows year
3; with baseDate 31 Aug 2026, 28 Feb 2027 is 6 grid months and shows year 1. When `n` is 0
the tiles show the effective-dated snapshot at `asOf` (deflated by the CPI index under the
Real lens) (`src/ui/model/dashboard.ts` `asOfView`, `tilesForAsOf`). In a projection year a
property counts as owned when its purchase date is on or before that year's end.

Labels name that basis (`asOfView`): a projection year reads "projection year
Y5 · 2031" with the Projections table's period, and the monthly block becomes "Monthly
equivalent … (annual projection ÷ 12)"; Today keeps "current" with the hint "annualised run
rate ÷ 12, leases in force on {date}"; any other date says "records in force on {date}". The
As-of picker shows the mapping under the date (none at Today). The KPI band's horizon group
names the last projection year in its caption ("In 2056 · 30-yr horizon · nominal")
and does not follow the as-of date.

Selectors follow a consistent rule: "record in force at `asOf`" = latest `startDate/validFrom
≤ asOf` whose optional `endDate/validTo` is blank or `≥ asOf`. **Valuations** differ: the
governing valuation is the latest one with `validFrom ≤ asOf`, and its `validTo` is not read
(a value does not expire; the next valuation replaces it). Adding an open-ended
valuation ends the open-ended one before it on the day before the new start, without asking,
and a new valuation with its own `validTo` changes no other row. Before the first
valuation date, the nearest upcoming record is used (so year 0 lines up with the projection).
**Leases** have no such fallback: snapshot rent is the contractual monthly rent of the lease in force at
`asOf` × 12, unindexed, and 0 when no lease is in force — before the first lease, in a gap
between leases (a one-day gap is rent-free) and after the last lease's end date. The
projection treats rent differently (§4.5). **Leases of one property never overlap**:
adding a lease ends the open-ended lease before it on the day before the new
start, and a lease write or CSV import that would put two leases in force on one day is
refused (`LEASE_OVERLAP`). A database from before the rule may still hold an overlap; it
loads, and the Data check lists it.

Derived per-property values:

- **Current value** — governing valuation's `marketValue`, grown from its anchor by **whole
  completed months ÷ 12** at the appreciation rate. The anchor is the baseDate,
  a later valuation's `validFrom`, or the purchase date of a property bought after baseDate.
  Months are counted with the month-end rule, so a 29 Feb baseDate still counts a full year.
  A valuation that started on or before baseDate is anchored at baseDate, not at its
  `validFrom`, so its value is not grown for the months before baseDate.
  Falls back to `purchasePrice` only when the property has no valuation; the
  price then grows by whole months from the purchase date to the anchor, at the property's
  own appreciation rate, else the base rate (not a scenario's), so today's value is the
  same in every scenario. A development property counts at its completed value
  throughout construction.
- **Outstanding debt** — the property's schedule balance at `asOf` (refinance chain,
  fixation resets, prepayments and recasts included); the instalment and rate are the
  schedule's at that month.
- **Committed debt** — outstanding debt + the development loan's principal not drawn yet at
  `asOf`: its initial principal while it has not started, plus its tranches still ahead, on
  the schedule's grid (`undrawnPrincipal`). It equals outstanding debt except
  while a development loan is drawing, and only for a property owned at `asOf`. Interest,
  debt service and the weighted rate stay on outstanding debt.
- **Undrawn debt** = committed debt − outstanding debt; **reported value** = value −
  undrawn debt, so reported value − outstanding debt = equity. The screens show the
  outstanding (drawn) debt beside the reported value, and the undrawn debt next to them.
- **Monthly rent** — lease in force at `asOf`; **gross annual** = ×12.
- **Effective gross** = gross × (1 − vacancy).
- **Holding costs** = `fixed + variable`, where
  `fixed = tax + insurance + svjMonthly*12 + other` (each blank ⇒ default) and
  `variable = mgmtPct * effectiveGross + maintPct * grossAnnualRent`: management is paid
  on the rent collected, maintenance on the rent contracted.
- **NOI** = effective gross − holding.
- **Debt service (annual)** = 12 × active monthly instalment.
- **Net cash flow** = NOI − debt service.
- **Equity** = value − committed debt. **LTV** = committed debt ÷ value (null, shown "n/a",
  when the value is 0 and debt is owed; 0 when both are 0).
- **Gross yield** = grossAnnual ÷ value. **Net yield (cap rate)** = NOI ÷ value. Both are
  null ("n/a") when the value is 0.
- **DSCR** = NOI ÷ debt service (null when debt service = 0; displayed as ">99×" above 99).
- Portfolio = sums across **active** properties owned at `asOf`; portfolio **LTV** =
  Σcommitted debt ÷ Σvalue; **DSCR** = ΣNOI ÷ Σdebt service; **weighted-avg rate** =
  Σ(balance×rate) ÷ Σbalance. A property bought after `asOf` whose loan is already drawn
  (an off-plan loan drawn at contract) adds its **debt** to Σdebt (so equity, LTV and the
  weighted rate) but not its value, income or debt service. Equity and LTV read
  Σcommitted debt (`totalCommittedDebt`); `totalDebt` stays the drawn sum.
- **Real terms** of a snapshot divide money by the cumulative CPI index at `asOf`
  (`cpiAt`); ratios are lens-invariant.

Decisions: ADR 0019, 0023, 0032, 0035, 0080, 0088, 0122, 0133, 0150, 0163, 0165, 0166, 0169,
0181, 0182, 0222, 0227.

### 4.4 Monthly amortization (the engine within the engine)

Produce a month-by-month schedule per property from `baseDate` for `horizonYears*12`
months. Standard Czech **annuity**: constant instalment split into declining interest
and rising principal.

**Calendar**. Schedule rows sit on the baseDate month grid
(`EDATE(baseDate, m)`); interest per row = balance × annual rate ÷ 12 (the 30E/360 day
count; the loan's payment day is not modelled, see §10). The **rate in effect and
the count of elapsed payments are keyed on each loan's own due dates** `EDATE(startDate, k)`:
the payment due on the fixation-end date is still at the fixed rate; the reset applies from
the next payment. Each row carries both dates: `date` (the grid date the projection buckets
by) and `dueDate`, the due date `EDATE(startDate, p)` of the payment it holds on the paying
block. `dueDate` is null when no payment is due: an undrawn month, the draw row,
a repaid loan, or a refinance handover row the successor's draw replaces (unless it pays a handover prepayment: then the owner's due date). A payment of 0 Kč is still due: an interest-only row at a 0 % rate keeps its due date. The amortization
table and its export show `dueDate`.

**Plain loans** — for each row with previous balance `B`:

- **Rate in effect**: the block's `interestRatePa` until its fixation end (a floating
  block: until baseDate or its later start), then
  `postFixationResetRatePa`. (Monthly rate = annual/12.) A `rateShock` raises the reset
  rate by `deltaPa` for `durationYears` from each loan's own fixation end, then reverts;
  a floating block's window starts at baseDate or its later start. Only
  payments due after baseDate are shocked, so a window that began before baseDate is
  shortened, or gone.
- **Instalment**: the entered instalment until the reset; at the reset re-amortize
  `instalment = PMT(reset/12, remainingPayments, -B)` and hold it thereafter
  (constant maturity). The instalment is **not rounded**.
- `interest = B * rateMonthly` (0 if `B ≤ 0`).
- `principal = min(B, instalment − interest)` (floored at 0).
- `newBalance = max(0, B − principal)`.
- **Maturity**: the payment whose number equals the term pays the whole outstanding
  balance — no post-payoff "dust", and a loan whose instalment cannot retire it pays the
  residual as a final balloon.
- **Expired fixation without a successor** (fixation ended before baseDate and no later
  block): the opening balance is replayed on the loan's own due dates with the reset applied
  from the true fixation end, and the UI warns the owner to enter the new fixation's terms as a new
  block. The warning also shows, "from … until …", when the next block starts
  on or after the due date of the first payment following the fixation end, so at least
  one payment runs at the reset rate.
- **Loan starting after baseDate**: opening balance 0; the loan appears as new debt in the
  grid month it is drawn.
- **Refinance handover** (successor block): the successor draws in the
  first grid month on/after its start. Predecessor payments due on or before that start are
  still paid (one falling in the draw month is carried by the draw row); later ones are
  dropped. Net refinance cash (successor's initial principal − predecessor balance paid off)
  counts in the handover year's cash to owner and levered IRR, like an acquisition outflow;
  a tranche the successor draws, also in the handover month, is new debt, not refinance
  cash.
  The handover row holds the successor's principal less the balance it pays off as
  `refinanced`, apart from `drawn`; a tranche the successor draws in that month
  stays in `drawn`.

**Prepayments and recasts**, on plain and development loans:

- Each event follows the **first payment due on or after its date**, counted on the loan's
  own due dates, so moving baseDate does not move it. The one exception is an
  event dated after the last payment due on or before baseDate and on or before baseDate
  itself: it settles right after that payment, so its placement depends on baseDate by less
  than one period. Its balance checks (prepayment clamp, the bank's `NPER`, recast checks)
  count the development-loan tranches of that window dated on or before it; the tranche
  itself still joins grid month 1. Within one payment period the order is:
  scheduled payment, then prepayments (date order), then recast. A prepayment dated
  between two due dates waits for the next one (interest is overstated by under a month).
- The schedule carries the loan's **maturity in force**: the contract term until an event
  moves it. Every re-amortization (a reset, a shock revert, a tranche, completion) runs
  over the payments left to it.
- **Prepayment**: `applied = min(amount, B)` is subtracted after the payment (row column
  `prepaid`; the fee is in `prepaymentFee`). Effect of the period's last prepayment, once:
  `lowerInstalment` re-amortizes from the next payment to the same maturity;
  `shortenTerm` keeps the instalment already set for the next payment (an agreed one still
  to pay; else, when that payment owes a re-amortization, the annuity of the balance before
  the prepayments over the payments left; else this payment's instalment, a rate change or
  tranche on the next payment not anticipated) and sets the maturity to the payment plus
  `ceil(NPER)` at the next payment's rate (ADR 0273 §3).
  The maturity never moves later: when that instalment does not repay the loan by it, the
  term stays and the outcome reports `PREPAYMENT_TERM_NOT_SHORTENED`. During interest-only
  both effects are the same.
- **Recast**: to a `maturity`, the last payment becomes the last one due on or before it
  and the next payment re-amortizes; to an `instalment`, the next payment pays exactly that
  and the maturity follows from `ceil(NPER)` at that payment's rate. The maturity is capped
  at the later of loan start + 50 years and the contract term; an instalment past the cap
  re-amortizes to the cap. An instalment that does not cover the next interest is ignored.
  An instalment recast before a development loan's completion is rejected, and so is a
  maturity on or before the payment the completion lands on.
- A tranche landing on or after the maturity in force's payment restores the contract term.
- Events dated on/before baseDate are **replayed** into the opening balance (the loan is
  simulated on its own due dates) and are not in the projection's cash flows.
- An event that meets a smaller balance (or a repaid loan) is clamped and **reported** as an
  event outcome, never raised. Events dated after a successor block's start are dropped and
  reported; a prepayment the handover drops is paid at the handover, before the successor
  pays off the rest.
- Row identity: `endBalance = previous − principal − prepaid + drawn + refinanced`
  (`refinanced` is non-zero only on a refinance handover row).

**Dev/phased loans** — additional rules applied before the plain path:

- While the payment's due date `EDATE(start, p)` ≤ `completionDate`: **interest-only** —
  no principal, instalment = interest. Like the rate, it is read on the due date, not the
  grid date.
- Each `MortgageDraw` tranche adds its `amount` to the balance **in the grid month it
  lands**, and the instalment re-amortizes in that month over the term remaining to
  `startDate + loanTermYears`. After `completionDate` the fully drawn balance
  re-amortizes the same way. The trigger fires only on a real draw or completion.
- A tranche must be dated strictly after the loan start (`DRAW_BEFORE_START`; money drawn on
  the start date belongs in the initial principal; the mortgage form shows it as the
  drawdown schedule's first row, "Drawn at start"), and on or before the last-but-two
  payment `EDATE(start, term·12 − 2)`: a tranche after the last-but-one payment
  `EDATE(start, term·12 − 1)` is `DRAW_AFTER_SCHEDULE_END`, one in the last two
  payment months before it `DRAW_IN_LAST_TWO_PAYMENTS`. So every tranche lands before the final
  payment on the baseDate grid, month-end clamps included. A tranche
  between the last payment due by baseDate and baseDate joins grid month 1 and is part of
  the baseDate debt; one dated after baseDate within grid month 1 is new debt in that
  month. A tranche landing in a future loan's first draw month joins that draw.
- During construction the property counts at its completed value and its tranches not drawn
  yet are committed debt (§4.3); interest and payments run on the drawn balance
  only. The projection year carries `committedDebt` (balance + undrawn) and
  `committedDraws` (draws less tranches already committed, plus the undrawn part of a
  loan that comes in), so `committedDebt[t] = committedDebt[t−1] − principal − prepaid +
committedDraws + refinanced`. It also carries `undrawnDebt` (committedDebt − balance)
  and `reportedValue` (value − undrawnDebt), the figures the charts and the grid show
  beside the drawn balance.

Aggregate monthly interest / principal / debt-service / draws / prepaid / prepayment fees /
year-end balance for the annual projection. Prepaid principal and its fees are owner cash
outside debt service, net cash flow and DSCR (ADR 0273 §10).

Decisions: ADR 0020, 0021, 0024, 0027, 0028, 0030, 0033, 0079, 0116, 0129, 0130, 0162, 0164,
0166, 0167, 0169, 0176, 0226, 0273.

### 4.5 Annual projection (Year 0 … horizon)

Year 0 is the **opening position** at baseDate: stocks only (value, debt, equity, LTV);
flows zero. Each row carries `year` (0…horizon), `calendarYear` and its period
`(periodStart, periodEnd]`; the UI labels years with both, e.g. "Y5 · 2031".

**Future-dated properties** (`purchaseDate > baseDate`): the property is not yet owned
(`owned = false`) and does not appear in year-0 totals. It turns on in the year it is
acquired, with partial-year pro-rating (`activeMonthsInYear`). Rent gates separately on the
effective lease date, so a unit can be owned-but-not-yet-let. In the acquisition year, a
**down-payment outflow** is subtracted from net cash flow for levered IRR / cash-to-owner
purposes:

- the recorded **own cash**, when the funding record has it;
- otherwise purchase price − acquisition loan + costs + works. Costs are the recorded
  transaction costs, else 0; works are the recorded initial works, else 0. The
  price is used, not the valuation: a valuation above the price shows as equity the owner
  did not pay for.

The **acquisition loan** is the property's earliest block when it starts no later than 90
days after the purchase date (an earlier start counts: an off-plan loan drawn before
handover), or when it is a development loan, whatever its start: the bank pays the
developer, never the owner. It counts its initial principal and every tranche dated on or before the start
of the block that replaces it (the schedule's cut). A later block is a successor,
never the acquisition loan. A future buy's first plain loan that starts after the window is not
the acquisition loan: its initial principal is **cash in** in the projection year it is
drawn, like refinance cash. The same holds for a property owned at baseDate whose first plain
loan is drawn after baseDate: its equity at baseDate holds the whole value, so the
loan's initial principal is cash in, in its draw year. A development loan there pays the
developer instead: it is committed debt from baseDate and brings no cash in. **Sources
and uses** (the Property detail Acquisition section, §9; never a blocker): uses = price +
recorded costs + recorded works; sources = own cash + acquisition loan; gap = uses −
sources, only while own cash is known. A gap of 1 Kč or more either way is shown as a
warning; a smaller one is rounding. A funding record on a property bought on or before
baseDate changes no figure.

**Debt service before the purchase**: a future buy's loan can start before its
purchase date (an off-plan loan drawn at contract). Its schedule runs from its own start, while
the property's rows before the turn-on year stay empty. In years 1 … min(tStart − 1, N) the
schedule's interest, principal, prepaid and prepayment fees are **owner cash out**, booked in
the year paid, beside the down payment (for cumulative cash flow and levered IRR). Tranches
drawn in those years are the bank's money, not cash; the balance arrives as the turn-on year's
draw. The turn-on year's row already holds all twelve schedule months. A property
bought after the horizon pays every in-window instalment but never enters equity. The
principal the acquisition loan repaid before baseDate (drawn by baseDate − its balance at
baseDate) is charged with the down payment in the turn-on year, when that loan is still the
block in force at baseDate; a successor already in force at baseDate is not traced.

**Deactivated properties** (`active = false`) are excluded from all projection rows and KPIs.

For each year _t ≥ 1_ and active property (growth rate `g` = override or default
appreciation; rent index `idx` likewise):

- `value_t` = value grown from its anchor by whole months ÷ 12 (the same function as the
  snapshot); for a baseDate anchor this is `V0 * (1+g)^t`. A
  `valueShock { pct, atYear }` permanently reduces the value from year `atYear` onward
  (growth resumes off the lower base).
- `gross_t` = Σ of the year's monthly rents, lease by lease (see **Projected rent** below);
  `effective_t = gross_t × (1−vacancy)`
- `holding_t = fixed0 * CPI_t + mgmtPct * effective_t + maintPct * gross_t` (management
  on collected rent, maintenance on contracted rent), where `CPI_t` is the
  cumulative per-year index (honours any `inflationShock`: spike, then revert). `fixed0`
  is at base-date prices for every property: a future purchase's fixed costs inflate from
  the base date, not from its purchase year, pro-rated by the months owned in its turn-on
  year.
- `NOI_t = effective_t − holding_t`
- `interest_t / principal_t / debtService_t / draws_t / balance_t` from the monthly schedule;
  `balance_t = balance_{t−1} − principal_t − prepaid_t + draws_t + refinanced_t`. `draws_t` is
  new debt drawn (tranches, a future purchase's loan); `refinanced_t` is a refinance
  handover's difference (successor principal − balance paid off), negative when the refinance
  pays debt down.
- `acquiredValue_t` = a future purchase's value at its purchase date in its turn-on year,
  else 0. The Dashboard's equity-change chart shows it as **Purchases**, apart
  from appreciation (shown only when some year has one). The projection grid and its export
  show the chart's Purchases figure (with construction) in a column after Value,
  under the chosen lens, blank in year 0 and only when some year has one.
- `netCashFlow_t = NOI_t − debtService_t`
- `equity_t = value_t − balance_t`; `LTV_t = balance_t / value_t` (null when
  `value_t = 0 < balance_t`, 0 when both are 0);
  `DSCR_t = NOI_t / debtService_t` (null when debtService_t = 0; display cap ">99×")
- **Mortgage rate in effect** for the year (steps to reset after fixation end)
- Portfolio = Σ across active properties; ratios from totals.
- **Real terms**: `real_t = nominal_t / CPI_t` (deflate to base-date money with the same
  cumulative index). LTV and DSCR are ratios — identical nominal and real.

**Projected rent** follows the leases month by month (`src/engine/projections.ts`
`buildRentPlan`, `computeRentAndCosts`). Projection year _t_ covers grid months
`12(t−1)+1 … 12t`; grid month _m_ is dated `EDATE(baseDate, m)`.

- Each grid month from the basis date on (baseDate, or the purchase date of a property bought
  later) takes the rent of the lease in force on its grid date (§4.3 rule). No lease in force
  ⇒ no rent that month: months before the first lease and gaps between leases earn nothing.
- The **last lease** (latest start date) keeps renting past its end date — it is treated as
  renewed — unless it ended before the basis date. Only a gap between two leases is empty.
- Each lease is indexed from its own turn-on year:
  `monthly_t = monthlyRent × (1+idx)^(t − t₀)`, where `t₀` = the projection year of the
  lease's first grid month on or after the later of its start date and the basis date (0 when
  that is baseDate itself; for a future purchase, its turn-on year).
- `gross_t` = Σ over the year's 12 grid months of that month's `monthly_t`.

_Example_ (baseDate 1 Jan 2026, `idx` = 3 %, vacancy ignored): lease A 20 000 Kč/month,
started 2025, ends 30 Jun 2026; lease B 22 000 Kč/month runs 1 Aug 2026 – 31 Jul 2027 and
is the last lease. Year 1's grid dates are 1 Feb 2026 … 1 Jan 2027.

| Grid dates (year 1)     | Lease in force | Months | `t₀` | Rent                            |
| ----------------------- | -------------- | -----: | ---: | ------------------------------- |
| 1 Feb – 1 Jun 2026      | A              |      5 |    0 | 5 × 20 000 × 1.03¹ = 103 000 Kč |
| 1 Jul 2026              | — (gap)        |      1 |    — | 0 Kč                            |
| 1 Aug 2026 – 1 Jan 2027 | B              |      6 |    1 | 6 × 22 000 × 1.03⁰ = 132 000 Kč |
| **Year 1 gross**        |                |     12 |      | **235 000 Kč**                  |

In year 2 (1 Feb 2027 … 1 Jan 2028) lease B is renewed past 31 Jul 2027 for all 12 months:
12 × 22 000 × 1.03¹ = 271 920 Kč.

The snapshot (§4.3) and the projection differ: the snapshot reads the lease in force on the
exact `asOf` date, unindexed, and gives 0 after the last lease's end; the projection reads
the lease on each grid date, indexes it, and renews the last lease. Both give no rent in a
gap between leases and neither falls back to an upcoming lease.

**Invariants:** `propertySnapshot(asOf = baseDate + N years)` == projection year N (value,
debt, committed debt) for every property; when every loan retires within the horizon (as in the seed),
Σ principal repaid equals the starting debt plus later draws.

Decisions: ADR 0022, 0023, 0027, 0032, 0080, 0119, 0124, 0130, 0133, 0134, 0165, 0166, 0168,
0170, 0182, 0194, 0234.

### 4.6 Portfolio KPIs

- Equity is value − committed debt (§4.3), so a development flat under construction starts
  from its completed value less its whole loan, and later tranche draws add no equity.
- Net worth at horizon (nominal & real); net-worth **multiple** = equityₙ/equity₀;
  **CAGR** nominal = (equityₙ/equity₀)^(1/horizon) − 1; **CAGR real** from the CPI-deflated
  net worth (equal to (1+CAGRₙ)/(1+infl) − 1 under constant inflation). CAGR is **null**
  when equity₀ ≤ 0 or its end net worth ≤ 0, and the tile shows "—".
  **Real multiple** = net worth realₙ / equity₀ (CPI₀ = 1, so equity₀ is already in
  base-date Kč). Both multiples are **null** when equity₀ ≤ 0 (no growth base,
  shown "—"); with equity₀ > 0 a multiple keeps its sign. Net worth leaves out
  cash taken out or paid in over the horizon; cumulative cash to owner shows it.
- **Cumulative cash to owner** (Years 1…N; ADR 0161) — net cash flow net of acquisition
  outflows, refinance cash, prepayments with their fees (ADR 0273 §10) and debt service paid
  before a future purchase (ADR 0124): Σ_{t=1..N} cashToOwner_t, where cashToOwner_t =
  netCF_t − cashOutside_t and cashOutside_t = acquisition outflow_t − net refinance
  cash_t + prepaid_t + prepayment fees_t + pre-purchase debt service_t
  (`cashOutsideNetCf` in `src/engine/ownerCash.ts`). The acquisition outflow is the
  down payment plus the principal repaid before baseDate (ADR 0134), less a later first
  loan's initial principal, which is cash in (§4.5). Each projection year carries
  `cashToOwner` (year 0 = 0); a property's row carries its own share, and the portfolio
  row is Σ netCF_t − the portfolio's cashOutside_t. The projection grid and its Excel
  export (Projections page and property page) show it as "Cash to owner". The Excel export
  always shows it after Net CF; the grid shows it there only when some year prints
  differently from Net CF (ADR 0288). Σ of the portfolio column is the tile.
  **Real** cumulative cash to owner = Σ_{t=1..N} cashToOwner_t / CPI_t:
  each year is deflated by its own index, as in the real IRR (ADR 0087). The Dashboard and
  Scenario compare show the multiple and the cumulative cash to owner of the lens; Σ principal
  repaid stays nominal and is labelled "(nominal)" in the Real lens.
- First calendar year net cash flow turns positive; first year from which portfolio debt
  stays 0 through year N (null while debt is owed at N) — each reported with its
  projection year.
- **Levered IRR** (nominal & real): IRR of the vector `[−equity₀, netCF₁, …, netCF_{N−1},
netCF_N + equity_N − value_N · sellingCostPct]` — acquisition outflows, refinance cash, prepayments with their
  fees and debt service paid before a future purchase adjust the relevant year's entry; terminal = projected equity at horizon less the
  selling costs, `equity_N − value_N · sellingCostPct` on the market value (an
  absent column (the v11 migration) or an absent backup key (restore) stores 0; a stored
  NULL is refused as ROW_INVALID). Net worth, the multiple and CAGR stay value minus debt. Real IRR deflates each entry by `CPI_t`.
  Computed by bisection on the decimal NPV (tolerance |NPV| < 1e-9 Kč, at most 200
  iterations) over the domain **−90 % … +1000 %** a year (`src/engine/kpis.ts`
  `irrResult`, `src/engine/irrConstants.ts`). The search starts with −90 % … +100 % and, when
  that brackets no sign change, widens the upper bound to +200 %, +400 %, +800 % and
  +1000 %. A bracket end with |NPV| < 1e-9 Kč is the IRR (#185).
  Uniqueness: with at most one sign change in the cash flows the NPV has at most
  one root (Descartes' rule of signs), so no check is needed; with more than one, the NPV's
  sign is scanned over a rate grid across the domain (`IRR_SCAN_GRID`) and more than one
  root on the grid (a sign change between points, or a run of points with |NPV| < 1e-9 Kč)
  gives no IRR with reason **`NOT_UNIQUE`**. When no bracket holds a root the reason is
  **`NO_ROOT`**. In either case the IRR is null and the UI shows "n/a" with
  the reason: "No unique IRR: the cash flows break even at more than one rate" or "No IRR
  between −90 % and +1 000 %", the range taken from `IRR_BRACKET_LOW` / `IRR_BRACKET_MAX`
  and formatted by `fmtPct` (`src/ui/model/irr.ts`).
- `totalPrincipalRepaid` (sanity invariant): Σ principal repaid over the horizon, prepaid
  principal included, read from the schedules of the active properties (so it includes the
  years before a future purchase); for the seed it equals the starting debt
  (tripwire for the classic zero-principal spreadsheet bug).
- **Total interest**: Σ projection interest of Years 1…N plus the interest paid
  before a future purchase; the **real** figure is Σ interest_t / CPI_t, deflated
  like the real cumulative cash to owner.

Decisions: ADR 0022, 0034, 0079, 0087, 0103, 0121, 0124, 0126, 0166, 0183, 0186, 0250.

### 4.7 Financing exposure and upcoming events (ADR 0103)

`financingExposure(portfolio, assumptions, schedules, asOf)` reads the same schedules as the
projection (`src/engine/financing.ts`). A loan is one active property's block chain.

- **Fixation end** = `blockEndDate`. Its payment is still fixed, so the **balance at
  fixation end** is the end balance of grid month `fixationYears·12 − paymentOffset`, and the
  reset row is the next one. A 0-year (floating) block has no fixation end.
- Status at as-of, first match wins: **replaced** (a successor starts on or before
  it, or in the same schedule month), **repaid** (no balance left by then), **passed** (on or
  before as-of, incl. ADR 0030), else **upcoming**. A loan's **next fixation** is its earliest
  upcoming one.
- **Debt resetting within N years** (`debtResettingWithin`) = Σ upcoming balances with the
  fixation end in (as-of, as-of + N years].
- **Payoff** = due date of the schedule's last payment (modelled, not the contract maturity);
  **remaining term** = the schedule's payments due after as-of.
- **One property's loan** (`propertyLoanExposure`) is the same view for the property
  page, active or not: its exposure, its chain blocks' resets and the ids of the chain blocks.
- **Upcoming events** (`upcomingEvents`) in (as-of, as-of + M months], sorted by date: fixation
  ends (with the balance), modelled payoffs, development completions, and the in-force
  lease's end when no later lease is entered. Same-day events sort by kind in that order,
  then by the portfolio's property order (by name).
- **Interest saved** (`prepaymentInterestSaved`, ADR 0116 §9) = the interest of the
  property's chain with every prepayment removed minus its interest as entered, from the
  first projection month to payoff. Recasts stay on both sides; past prepayments count
  through the lower opening balance. It is nominal, uses the base-case assumptions, is not
  net of fees and is never a KPI. It is null unless a prepayment repaid some principal. The
  UI hides 0 and shows a negative figure with the note "n/a: a maturity change depends on the prepayment".

Decisions: ADR 0021, 0117, 0130, 0162, 0176.

## 5. Data layer

- **SQLite** on disk (one file in the app's data dir, see `docs/data-safety.md`). Tables mirror
  §4.1 — one per entity, effective-dated where noted — plus a single-row `assumptions`
  table, a `scenarios` table (§7, overrides as versioned JSON + a name), `app_meta` and
  `schema_migrations` (the applied migration steps).
- CHECK constraints and unique natural keys back the §4.1 validation rules.
- Repositories (`src/data`) expose typed CRUD; the engine never imports the DB — the app
  loads rows, maps them to engine inputs through hand-rolled runtime guards,
  calls the engine, renders outputs.
- Every write runs in one of the app's own Rust commands: one statement through
  `db_execute`, several in one transaction through `db_transaction`.
  Snapshot reads (`db_select_snapshot`) and SQLite backup copies (`db_backup`) are Rust
  commands too. The app calls the SQL plugin only to open the database and for single
  reads.
- Migrations are versioned; before upgrading an existing database the app writes a verified
  `pre-migration-v<from>-to-v<to>-<stamp>.sqlite` copy to the `backups/` folder next to it.
  Each step commits on its own; a failed step is rolled back. The schema starts at version
  8: a new database gets the version 8 tables in one step, then the later steps;
  a database below version 8 is refused at startup (`DB_TOO_OLD`) and not modified.
- The sample portfolio is seeded **only on first run**, recorded by a flag in `app_meta`;
  an empty portfolio later stays empty. It can be cleared in one step, after a
  safety backup, and loaded again into an empty portfolio from Settings → Backup.
- The assumptions row is written on that first run only. A database that later lacks it is
  not repaired from the sample values: startup stops with `ROW_INVALID` on the error screen,
  which offers Restore a backup….
- Errors are typed (`DataError` codes) and logged to a rotating local `app.log`. An app
  command that fails in Rust rejects with a stable code (`CommandError`). The log
  line for such a failure records that code before the masked text (ADR 0270 point 7, which
  amends ADR 0147); a failure logged as a `DataError` keeps only the `DataError` code.
- A write that commits but whose read-back fails stops on the startup error screen ("Your
  last change was saved, but the data could not be read back."); nothing is undone, later
  queued writes are refused, and Try again only reads.

Decisions: ADR 0014, 0016, 0048, 0094, 0112, 0228, 0230, 0252, 0270.

## 6. CSV importer

Per-entity CSV import (`src/import/csv.ts` + `src/import/csvImport.ts`). CSV is the only
importer; the app has no dependency on any specific spreadsheet file. The user-facing guide,
[docs/csv-import.md](docs/csv-import.md), states the columns, value formats, header rules and
matching rules; tests check its column tables and examples against the importer.

**Architecture:** `csv.ts` is a pure parse/validate module (no DB, no React, no Tauri).
`csvImport.ts` handles FK resolution and the DB write. Unit-tested in `src/import/__tests__/`.

**Limits and rules** (details in the guide):

- **Four files**, one per entity type: `properties.csv`, `valuations.csv`, `rents.csv` and
  `mortgages.csv` ([columns](docs/csv-import.md#the-files)). Assumptions and holding costs
  are never imported; a new property gets a default holding-costs row. Development-loan draws
  and completion date, prepayments, recasts and the funding note are set in the UI, and a
  re-import keeps them ([guide](docs/csv-import.md#what-csv-does-not-import)).
- **Format:** UTF-8, comma-delimited. A `;` delimiter, a decimal comma or Windows-1250 bytes
  (Czech Excel exports) are rejected with a precise message
  ([guide](docs/csv-import.md#file-format)). Values follow the form bounds (§4.1).
- **Size:** at most 2 MB and 5,000 data rows per file, checked before parsing.
- **Validation:** each row also passes the engine's `validateInputs` rules (§4.1) and the
  lease overlap rule (§4.3).
- **All or nothing across the batch** ([guide](docs/csv-import.md#all-or-nothing)): every
  file chosen for one import is parsed, its property names resolved and the merged portfolio
  validated before anything is written. If any row in any file has an error, nothing is
  imported; errors name file, row and column. The write is one transaction of the plan built
  at the click; if that plan has problems, nothing is written and they are shown as the
  preview shows them.
- **Upsert by natural key** ([guide](docs/csv-import.md#matching-and-updates)): re-importing
  updates rather than duplicating. Properties by name; children by
  `(property_name, start_date/valid_from)`. A name matches in one Unicode form (NFC), after
  trimming, case-insensitively, and the stored spelling is kept; an unknown name or a
  duplicate key in one file is fatal. A CSV sets or changes a funding amount but never
  clears one.
- Each file type's row has a template button that produces the header and one example row,
  and a file dropped on a row is read as that row's type.

Decisions: ADR 0014, 0049, 0053, 0076, 0119, 0163, 0185, 0212, 0229, 0236, 0237.

## 7. What-if / scenario analysis

A **Scenario** = a name + a set of overrides applied on top of `Assumptions`. The portfolio
data (properties/mortgages/etc.) is shared; only assumptions differ. The engine's
`applyScenario` function is pure and never mutates the underlying portfolio.

**Override types supported:**

- **Level overrides**: appreciation, rent indexation, inflation, vacancy, reset rate. A
  property's own appreciation / rent-indexation override (Properties form) takes precedence
  over a scenario's level, so the scenario does not change that property's rate.
- **Temporary inflation shock** (`inflationShock`): raises inflation by `deltaPa` for
  `durationYears` years from baseDate, then reverts.
- **Temporary rate shock** (`rateShock`): raises the reset rate by `deltaPa` for
  `durationYears` years starting at **each loan's own fixation end**; for a
  floating block, at baseDate or its later start. Only payments due after
  baseDate are shocked, so a window that began before baseDate is shortened, or gone
  (the reach note says so).
- **Permanent value shock** (`valueShock`): haircut property values by `pct` starting from
  year `atYear`; appreciation resumes off the lower base thereafter.

The scenario form groups these as **Permanent levels**, **Temporary shocks** and **One-off
price crash**, each with a legend and one line of help.

**Workflow:**

- The "Base" scenario = the saved assumptions. Users create, edit, duplicate, and delete
  named scenarios (persisted in the `scenarios` table).
- **Rules:** adding, saving and duplicating a scenario run the engine's
  assumption rules on its overrides applied to the saved assumptions, counting only the
  fields the scenario sets (vacancy and the value crash 0–100 %, shock years whole and
  ≥ 0, levels finite, growth levels above −100 %, the reset rate 0–100 %, and with a shock
  the shocked reset rate 0–100 % and shocked inflation above −100 %). A refused
  save writes nothing and shows the rule on its field (a level, the value crash, a shock's
  delta) or above the buttons. On top of those rules, an add or save is refused when it
  adds a shock lasting under 1 or over 100 years, or a crash year before 0 or after 100,
  the scenario form's ranges; a stored value it leaves as it is still saves.
  Saving the assumptions refuses an edit that newly breaks a
  saved scenario's shocked level, naming the scenario on the level field; a scenario that
  broke the rule before the edit does not block it. A scenario that still breaks a rule (saved
  before this check, or restored) is left out of the compare and named in a notice above
  it. Restore only needs a scenario row to be readable, so every backup exported in Settings
  restores (not the startup screen's safety copy of an unreadable row). A stored scenario row the app cannot read stops startup like an unreadable row
  in any other table: the startup screen names it and offers Restore a backup….
  The app never reads `created_at`; it only orders the list.
- **Compare view**: pick 2–3 scenarios; show their KPIs and key charts side by side
  (net worth, net cash flow, LTV) on one screen, honouring the Nominal/Real lens. The
  Scenarios page shows the lens toggle once there is a portfolio to compare.
  The key figures start with **starting equity** (projection year 0) and **Δ net worth vs
  Base** (horizon net worth minus Base's, in the lens; only when Base is compared). A
  scenario whose starting equity differs from Base's (a price crash at Today) has its
  multiple, CAGR and IRR marked with a footnote: those returns are measured from its lower
  starting equity, and Δ net worth and cumulative cash to owner together show the loss.
  The Δ net worth row says it leaves out cash: a stress that costs only
  cash, such as a rate shock on loans repaid before the horizon, reads 0 there.
  The ticked scenarios, the Base toggle and the price-crash timing last for the app session
  (in memory, like the lens): leaving the page and coming back keeps them. A deleted
  scenario leaves the selection.
  An **Excel export** in the Key figures header saves the compare as
  `scenario-compare-<lens>.xlsx`: a Key figures sheet (one column per scenario, always the
  values, whatever the Values / Δ toggle shows) and one sheet each for net worth, net cash
  flow and LTV (year rows, one column per scenario), all in the lens. Money is whole Kč;
  the lens, the rebased-returns footnote and each n/a IRR's reason are note lines under the
  key figures.
- **Stress presets** (one-click; each creates a named scenario,
  `src/ui/pages/ScenariosPanels.tsx`). Temporary shocks last `DEFAULT_SHOCK_YEARS` = 3
  years (`src/ui/model/scenarios.ts`), then revert to trend:
  - **Rate shock at fixation end**: +2 / +4 / +6 pp for 3 years (`rateShock`).
  - **Inflation shock**: +3 / +6 / +9 pp for 3 years (`inflationShock`).
  - **Price crash**: −10 % / −20 % / −35 % of property value at Today / +5 years / +10 years
    (projection year 0, 5 or 10; `valueShock`, permanent). The timing is a "When" toggle
    (Start · +5y · +10y); each level button shows the timing it uses ("−20,0 % @ +5y") and
    the preset name keeps that form. The level label is the fall formatted by
    `fmtPct`.
  - **Combined**: **Mild** = rates +2 pp for 3 years + price crash −10 %; **Severe** =
    rates +4 pp + inflation +3 pp, both for 3 years, + price crash −20 %. One click saves
    all parts in one scenario; the crash uses the "When" timing ("Mild @ +5y"), and the
    name lists the parts ("Mild: Rates +2pp for 3y · Price crash −10,0 %").
  - A preset whose settings equal a saved scenario's, under any name, saves no second
    row: that scenario is ticked for compare and the toast names it.
  - The presets sit in an **Add from preset** disclosure in the head of the Scenarios panel,
    whose region is above the scenario list. When the page opens it is closed if
    at least one scenario is saved, open otherwise; a manual open or close holds for the app
    session (in memory).

Decisions: ADR 0028, 0079, 0080, 0089, 0093, 0100, 0101, 0102, 0104, 0106, 0108, 0123, 0128,
0155, 0162, 0186, 0191, 0220, 0231, 0250, 0257.

## 8. Non-functional requirements

- **Money precision:** compute money with `decimal.js` (the locked choice), persisted as
  TEXT decimal strings in SQLite. **No float arithmetic for currency.** Round only at display.
- **Display formats** (Czech accounting conventions; round only here, see `src/lib/format.ts`):
  money `#,##0 "Kč"`; millions `M Kč` on the KPI band / chart axes; percentages `0.0%`;
  multiples `0.00x`; dates `dd.mm.yyyy`; negatives shown red and in parentheses. Excel
  export writes the rounded values the app displays.
- **Determinism:** engine is pure; base date is an input. Same inputs ⇒ same outputs.
- **Performance:** the engine's budgets (20 properties: one recompute, a 3-scenario compare,
  a schedule build with loan events) are listed under "Performance budgets" in
  [CONTRIBUTING.md](CONTRIBUTING.md#checks) and benchmarked locally (`pnpm bench`). The
  release build measures cold start to dashboard and edit to dashboard only when it is
  started with `RTRACKER_PERF=1`. The app recomputes on input change (memoized via
  `useEngine`).
- **Correctness:** engine checked against independent, engine-free reference models of the
  mortgage maths and of the sample portfolio's projection and KPIs, pinned by parity tests
  against the targets in `.claude/rules/engine-parity.md` and a golden master that detects
  any change, plus invariant and property-based tests and weekly mutation
  testing.
- **Privacy & security:** offline; no network calls, enforced by a strict Content Security
  Policy, least-privilege Tauri capabilities and a navigation guard. File dialogs and writes
  run in Rust; the webview never passes a file path. Of the SQL plugin, the
  webview is granted `load` and `select` only, not `execute`. That is not a
  read-only guarantee: `select` and the app's database commands run any SQL the webview
  sends, an accepted risk because no remote content can run in it. The security
  model is in [`SECURITY.md`](SECURITY.md#security-model); data, backup and log locations
  are in [`docs/data-safety.md`](docs/data-safety.md#where-your-data-lives).
- **Platform:** Apple Silicon, macOS 13 or later; ad-hoc signed with the hardened runtime, no
  App Sandbox.
- **Internationalization:** UI strings in three languages — English (default), Czech, Russian
  (`src/i18n`). Number/date/currency formatting stays Czech-style regardless of language.
  Language is persisted and switchable at any time from the sidebar.
- **Theming:** light, dark, and system (follows OS) themes (`src/ui/theme.ts`); persisted to
  localStorage; applied before first paint to avoid a light-mode flash. Switchable from the
  sidebar.
- **Accessibility & UX:** keyboard-navigable forms, translated validation messages, WCAG 2.2
  AA basics checked by an axe scan per screen (`pnpm ux:capture`), the accounting
  colour conventions (negatives red, etc.), macOS menu shortcuts (⌘N, ⌘1–⌘5, ⌘, for
  Settings, ⇧⌘E export backup, ⌃⌘S sidebar, ⇧⌘R Nominal/Real, ⌘W hides the window) and
  File ▸ Import CSV…, Help ▸ Guide menu items (ADR 0291).

Decisions: ADR 0009, 0010, 0026, 0039, 0057, 0063, 0064, 0066, 0174, 0233, 0249, 0270, 0291.

## 9. Screens (UI)

Each screen below is a content contract: what it shows and what the user can do there.
Placement, order and sizes are set by the ADRs in each Decisions line (the current section
rule is ADR 0274, the Data check's ADR 0275) and are visible in `ux-capture`.

The app has a sidebar (`AppLayout.tsx`) with the nav items **Dashboard, Properties,
Projections, Scenarios, Import, Settings** and **Guide**, the engine base date, an offline
badge, and controls for language and theme. Pages that expose projections have the
Nominal/Real lens toggle.

Decisions: ADR 0219, 0265.

1. **Dashboard**
   - **KPI band:** **As of** (net worth, net cash flow per month, LTV, DSCR) and **Horizon**
     (net worth at the horizon with its multiple, levered IRR); the nominal/real toggle.
   - **Charts:** six projection charts: value vs debt vs equity, net cash flow, equity change,
     NOI vs debt service, rent, and LTV. The value chart marks each year holding an upcoming
     fixation end (a "Rate reset" legend entry); the year's tooltip lists property, date and
     nominal debt at reset. Property detail's value chart does the same for its loan.
   - **Controls:** a property filter, and an **AsOfPicker** (Today / +1y / +5y presets, or any
     typed date within the projection window) that sets the snapshot date (§4.3).
   - **Sample banner:** while the sample portfolio is active, a dismissable banner here and on
     Properties says so and offers **Clear sample and start my own**.
   - **Financing & upcoming** (§4.7): the next rate reset, the debt resetting within 1/3/5
     years, total interest, the interest prepayments save (the total of the figures shown,
     with a per-property disclosure) and a fixation timeline: one row per loan with its next
     fixation end, time left and debt at reset, and the loan, completion and lease dates of
     the same 1/3/5-year window on their property's row, each linking to its property. A Table
     toggle shows the same dates as a table.
   - **KPI list:** only what the band does not show, in three groups: **Returns** (net-worth
     CAGR, net and gross yield, Cash invested), **Cash flow** (monthly inflow and outflow,
     cumulative cash to owner, first cash-flow-positive year) and **Debt** (weighted-average
     rate, Σ principal repaid, debt fully repaid); a note names the basis of the yields and
     monthly figures. The horizon net worth and IRR cells carry their exact value as a
     tooltip. **Cash invested** (ADR 0119 §9) is the recorded own cash of the active
     properties in the filter, future buys included, shown only when every one of them has
     it; the real lens labels it nominal.
   - **Data check** (ADR 0275 §6): lists, at the snapshot date, the inputs the engine falls
     back on: under "Needs attention" a valuation more than 12 months old (used as entered,
     not grown to the projection start), no valuation (purchase price grown since the
     purchase), a last lease that ended (no rent in the snapshot, renewed in the projection),
     no lease in force (rent 0), a lease ending within 3 months with no next lease, a
     fixation that ended with no follow-on block, and two stored leases that overlap (any
     date); under "Using portfolio defaults" the portfolio growth, blank holding-cost fields
     and own cash at purchase not recorded (Cash invested unknown; for a property bought
     after the base date the down payment is derived). It shows the two counts and the
     findings grouped by problem, each stated once with the affected properties (their age,
     date or price), each linking to the property section (or form) that fixes it; the
     own-cash link opens the form with its Acquisition section open. When something needs
     attention the panel starts open, and the page title shows a review count (named "N to
     review in the Data check") that opens the panel and moves focus to its heading. A
     property not yet purchased has no findings except the own-cash one.

   Decisions: ADR 0094, 0103, 0119, 0163, 0181, 0200, 0204, 0208, 0210, 0218, 0222, 0268, 0275.

2. **Properties**
   - **Shows:** a list with a per-property summary and LTV/DSCR health bands, sorted by name
     in Czech order with numbers by value (every property list follows it). A deactivated
     property shows an "Inactive" badge, and one not yet purchased a "Pending" badge with its
     purchase date and "—" in every figure column. With two or more active properties a
     totals row shows net cash flow, LTV, DSCR, value, debt, equity and NOI from the
     portfolio snapshot at the page's as-of basis, in nominal Kč; its label says what it
     counts ("Total, active properties", "Total, owned active properties").
   - **Can:** add a property ("+ Add property" opens a form: name, address, type, size_m2,
     garage, purchase_date, purchase_price, optional per-property growth overrides, and an
     optional collapsed **Acquisition** section (ADR 0119 §9): own cash, transaction costs,
     initial works and a funding note, where a blank amount is unknown and clearing every
     field clears the record). Each row has Edit and Delete actions; Delete, after
     confirmation, cascades to all linked mortgages, valuations, leases and holding costs.
     Activate/deactivate is on Property detail.

   Decisions: ADR 0119, 0127, 0156, 0205.

3. **Property detail**
   - **Shows:** a "Properties ›" breadcrumb before the name; a snapshot band of six cells;
     valuations, leases, mortgage blocks (including dev-loan tranche draws, completion date
     and the optional contract maturity date); holding costs (a read view of the six costs,
     a blank one showing the portfolio default it uses); the 30-year projection table and
     mini charts; the amortization schedule (dated by each payment's due date); and a health
     check (`amortizationHealth`, including the maturity and fixation-ended warnings). A
     section nav lists Overview, Records, Financing, Acquisition, Holding costs, Projection,
     Amortization and Data check (the property's own findings, ADR 0275 §5).
   - **Can:** set the snapshot date with the **AsOfPicker**; edit holding costs in place; save
     the projection and the amortization schedule as `.xlsx` files (two **Excel export**
     buttons); **Deactivate / Activate** the property, which takes it out of (or back into)
     all projections and KPIs (§4.5), after confirmation when deactivating.
   - **States:** while the stored data is invalid the Nominal/Real switch is hidden, and the
     chosen lens is kept. A deactivated property's page still shows its own figures as a
     preview and says so; it raises no loan warnings and has no Data check section. A
     property not owned under the as-of basis (by the as-of date, or in a projection year by
     that year's end) shows a "Not owned yet" panel (purchase date, price, acquisition loan)
     in place of the snapshot band; the projection charts stay. When every property is
     deactivated, the Dashboard and Projections say so with a link to Properties, and
     Scenarios shows that note in place of the comparison.
   - **Loan outlook:** a figure row (next rate reset, debt at reset, modelled payoff,
     remaining term and the interest prepayments save), then every loan block, oldest first,
     with its fixation end, the nominal balance at reset and a status: next rate reset,
     upcoming, passed, replaced by a later loan, repaid before the reset, or floating rate.
   - **Acquisition** (ADR 0119 §9): the purchase price, transaction costs, initial works,
     uses, cash invested (own cash), the acquisition loan and sources, then the funding note;
     an unknown part reads "—" and no acquisition loan reads "None". A sources & uses gap of
     1 Kč or more shows as a warning (short or over), never a blocker. While no cost, works,
     own cash or note is recorded, the section is one line instead (the price and the
     acquisition loan, if any, then "costs, works and own cash are not recorded") with
     **Record funding**, which opens the form at its Acquisition section.
   - **Loan events:** the mortgage form edits each block's prepayments (date, amount, effect,
     optional fee) and maturity changes (date, then a new maturity or a new instalment) as
     rows; saving replaces the stored events (ADR 0116 §11). An event the schedule clamps,
     ignores or drops (for example at a handover, or a term it cannot shorten,
     `PREPAYMENT_TERM_NOT_SHORTENED`) is a loan warning on the page, never a rejection
     (ADR 0116 §10). The amortization table shows Drawn, Refinance difference, Prepaid and
     Prepayment fee only when some row has a non-zero value, on screen and in the export
     (ADR 0116 §12).

   Decisions: ADR 0116, 0117, 0119, 0130, 0150, 0155, 0156, 0164, 0207, 0209, 0215, 0222, 0224,
   0265, 0274, 0275.

4. **Projections** — full year-by-year grid (per property + portfolio), nominal/real toggle,
   with New debt, Refinance difference, Prepaid and Prepayment fees shown only when some
   year has a non-zero value (ADR 0116 §12), and an **Excel export** of the projection table.

   Decisions: ADR 0116, 0130.

5. **Scenarios** — create, edit, duplicate, delete named scenarios; one-click stress presets
   in an "Add from preset" disclosure; 2–3-way compare view showing KPIs and charts side by
   side.

   Decisions: ADR 0220.

6. **Import** — a row per CSV file type (properties, valuations, rents, mortgages), each with
   its file picker, drop target and template button. Parse errors shown per row; import
   blocked on any error. Upserts on re-import.

   Decisions: ADR 0212.

7. **Settings** (tabbed, reached via the sidebar or the native macOS menu; the Assumptions
   tab has Save and Discard):
   - **Assumptions** tab — editable global drivers (the dials), including the Projection
     start (`baseDate`).
   - **Backup / Restore** tab — Export writes the whole database to a versioned JSON file
     (`{ schemaVersion, exportedAt, tables: {...} }`) through a native save dialog; the file
     is written to a temporary name and moved into place. Restore opens a JSON backup (at
     most 20 MB), validates the schema version and every row (unknown columns, invalid
     values and scenario rows the app cannot read are refused before anything changes; a
     value outside the form bounds, up to ten times the maximum, is listed in the confirm
     step, which asks "Restore anyway", §4.1), writes and verifies a safety backup first,
     then replaces all tables in one transaction and reloads app state. The same transaction
     removes the sample markers, so restored data never shows as the sample. A **Sample
     portfolio** panel offers **Clear sample and start my own** while the sample is active
     and **Load sample portfolio** while the portfolio is empty. The tab shows the date of
     the last successful export (or "No backup exported yet") and says to keep a copy off
     this Mac. A sidebar reminder appears when the data changed since then and there is no
     backup or it is over 30 days old.

   Decisions: ADR 0052, 0110, 0112, 0123, 0127, 0148, 0221.

8. **Guide** — a static glossary / help screen (NOI, DSCR, LTV, fixation, annuity, etc.)
   with section links, as on Property detail; no data entry.

   Decisions: ADR 0274.

## 10. Out of scope / future

Multiple portfolios, sharing, cloud sync, FX/multi-currency, transaction-level cash ledger,
tax modelling, mobile. Keep the engine and data model clean enough to add these later without
rewrites.

Czech mortgage features flagged but **not modelled** have design notes and a
build order in `docs/design/czech-mortgage-extensions.md`. One-off prepayments and recasts
are modelled. The backlog of planned and considered work is in
[`docs/roadmap.md`](docs/roadmap.md).

Decisions: ADR 0004, 0273.
