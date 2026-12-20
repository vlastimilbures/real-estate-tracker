# Real Estate Tracker — Specification

Describes the behaviour of the current release; planned work lives in
[`docs/roadmap.md`](docs/roadmap.md).

Decisions that shaped a rule are cited as `ADR nnnn` (see `docs/adr/`). Parity targets and the
sample portfolio live in `.claude/rules/engine-parity.md`.

## 1. Overview

A local-first macOS desktop app for tracking a personal portfolio of rental
apartments — their mortgages, leases, valuations and costs — and projecting value,
rent, cash flow and net worth over 30 years in both **nominal** and **real**
(inflation-adjusted) terms, with what-if scenario analysis, dev/phased mortgages, future-dated properties, an as-of snapshot lens, CSV import,
JSON backup/restore, Excel export, dark mode, and a multi-language UI.

- **Single user, fully offline.** All data stays on the Mac (SQLite file). No
  cloud, no auth, no telemetry.
- **Currency:** Czech koruna (CZK), locked (ADR 0058). The domain includes Czech specifics —
  annuity ("anuita") mortgages with **fixation periods** and rate **reset** at re-fix, the
  SVJ/fond-oprav building fund, and `daň z nemovitých věcí` (property tax).
- **Source of truth for behaviour:** this specification and the ADRs. The verified parity
  targets for the fictional sample portfolio in `.claude/rules/engine-parity.md` are the
  regression baseline (ADR 0081). Where a formula is in doubt, Czech banking practice
  decides, and a target changes only through an ADR and the target change log (ADR 0003).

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
constructors `isoDate`/`utc`, `rate` and `money` (ADR 0025, ADR 0074); outputs are plain
`Decimal`.

### 4.1 Inputs (domain model)

```
Assumptions {
  baseDate: IsoDate                // the owner-set "Projection start" (ADR 0019)
  appreciationPa: Rate             // default 0.04
  rentIndexationPa: Rate           // default 0.03
  vacancyAllowance: Rate           // default 0.05
  postFixationResetRatePa: Rate    // default 0.045
  horizonYears: int                // default 30
  inflationPa: Rate                // default 0.025  (CPI; drives real terms)
  sellingCostPct: Rate             // 0–1 of the horizon value; selling costs taken off the
                                   // levered IRR's terminal value only (ADR 0183; stored,
                                   // default 0)
  defaults: { propertyTaxYr, insuranceYr, mgmtPctRent, maintPctRent, svjMonthly, otherYr }
  // scenario-only shock overrides (not stored in the base assumptions table):
  inflationShock?: { deltaPa, durationYears }  // temporary CPI spike from baseDate, then revert
  rateShock?:      { deltaPa, durationYears }  // temporary reset-rate spike; the window starts
                                               // at each loan's own fixation end (ADR 0028),
                                               // a floating block's at baseDate (ADR 0162)
  valueShock?:     { pct, atYear }             // permanent value haircut from year N
}

Property { id, name, type?, sizeM2?, purchaseDate, purchasePrice,
           appreciationOverridePa?, rentIndexOverridePa?,
           active?: boolean,         // false ⇒ excluded from totals, projections, KPIs
           funding?: AcquisitionFunding }
           // address and garage are stored in the DB / CSV but not used by the engine

AcquisitionFunding { ownCash?, transactionCosts?, initialWorks?: Money, note? }
           // ADR 0119: each part unknown when blank (never 0); own cash = all own money
           // paid in at acquisition, costs and works included. Set, changed and cleared
           // in the property form; a CSV sets amounts but never clears one

MortgageDraw { date: IsoDate, amount: Money }     // additional principal tranche (> 0)
MortgagePrepayment { date, amount: Money, effect: "lowerInstalment" | "shortenTerm",
                     fee?: Money }               // extra principal repaid (> 0), ADR 0273 §1
LoanRecast { date, maturity } | { date, instalment: Money }  // new maturity, ADR 0273 §4

MortgageBlock = PlainLoan | DevelopmentLoan
  common: { id, propertyId, startDate, initialPrincipal, fixationYears,
            interestRatePa, monthlyInstalment,
            contractMaturityDate?,    // consistency check only (ADR 0029)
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
`EngineValidationError` instead of producing NaN, Infinity or an unbounded loop (ADR 0017,
ADR 0036). The codes: `INVALID_DATE`, `NON_FINITE_NUMBER`, `NEGATIVE_AMOUNT`,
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
instead of looping (ADR 0247). `LEASE_OVERLAP` (two leases of one property overlap, ADR 0163) is a write-time
rule outside `validateInputs`, and so is the instalment rule for a plain loan with an explicit term
(`INSTALMENT_BELOW_INTEREST`, or `ZERO_RATE_ZERO_INSTALMENT` at 0 %: the instalment must exceed the
first month's interest, ADR 0264); a stored loan like that still loads and projects. Ranges (ADR 0038, ADR 0128):
interest 0–100 %, the post-fixation reset rate included; vacancy, cost shares and value
haircut 0–1; shock durations whole years ≥ 0; horizon a whole number ≥ 1; growth,
indexation, inflation and a property's growth overrides may be negative but must be
above −100 % (`GROWTH_OUT_OF_RANGE`); the reset rate plus a rate shock
stays within 0–100 % (`SHOCKED_RATE_OUT_OF_RANGE` on `rateShock`) and inflation plus an
inflation shock above −100 % (`SHOCKED_INFLATION_OUT_OF_RANGE` on `inflationShock`), checked
only when the level itself is valid; a value crash percentage must be finite. The funding
record's amounts must not be negative. The form, the CSV importer and backup restore reject
the same rows with a translated message (ADR 0037). A scenario is checked the same way when
it is saved: its overrides applied to the saved assumptions, counting only the fields it
sets. Saving the assumptions refuses an edit that newly breaks a saved scenario's shocked
level and names the scenario (ADR 0128). Restore only needs a scenario to be readable
(ADR 0123, §7).

**Whole-number bounds.** On top of the engine rules, every user-data entry point — the
forms, the CSV importer and backup restore — bounds the whole-number fields it takes
(ADR 0075, ADR 0076, ADR 0086; `src/lib/rules.ts`): projection horizon 1–100, fixation
0–50 years, loan term 1–50 years, property size 1–10 000 m². The size is the one bounded field
that is not whole: it takes at most one decimal place, e.g. 54.5 (ADR 0236). Restore reports a value outside
its range as `OUT_OF_RANGE` with the allowed range (a restore-only rule). It is a warning, not
a refusal: the confirm step lists it and asks "Restore anyway" (ADR 0148), so a backup the app
wrote does not fail on a bound alone. Above ten times the maximum a value stays a refusal
(`BEYOND_LIMIT`, ADR 0148). The engine (`HORIZON_NOT_POSITIVE`, `INVALID_TERM`) and the database
CHECK constraints have no upper bound, so a database that already holds an out-of-range value
still loads; the Data check lists it. The store's pre-write check applies the same ranges after
the engine rules: it refuses a write that adds an out-of-range value or changes a stored one to
another, with the form's own range text on the field; a stored one blocks no other write, and
a fix saves (ADR 0245).

**Date floor.** The forms and CSV import refuse a date before 01.01.1900; a stored one loads
and restores with no warning (ADR 0232).

### 4.2 Derived per-mortgage-block values

- `fixationEnd = startDate + fixationYears*12 months` (EDATE). A 0-year (floating) block
  has no fixation end: it pays its entered rate on every payment due on or before baseDate
  and the reset rate after it (`rateFixedUntil`; a floating block that starts after
  baseDate pays the reset rate from its first payment). It never counts as an ended
  fixation, so it gets no fixation-ended warning (ADR 0162).
- `termMonths` — for plain loans without `loanTermYears`:
  `ceil(NPER(rate/12, -instalment, initialPrincipal))`. The **entered instalment is
  authoritative**; the term follows from it (ADR 0008). With `loanTermYears` set,
  `termMonths = loanTermYears * 12`. Development loans require `loanTermYears` and derive
  their instalment from it; the entered instalment is not used and is read-only in the form
  (ADR 0031).
- **Contract maturity check** (plain loans only): when `contractMaturityDate` is entered and
  the instalment-implied maturity differs from it by more than 1 month, the UI shows a
  warning. The term is not changed (ADR 0029).
- **One active block per property** (ADR 0027): the active block is the one whose
  `startDate` is the latest `≤ asOf`. A later block is a **successor** that replaces its
  predecessor from its start date (a refinance). Two blocks of one property with the same
  start date are rejected (`DUPLICATE_BLOCK_START`). A block must start after
  `EDATE(start of the property's next-earlier block, 1)`: one starting on or before it is
  rejected, as is that earlier block (`REFINANCE_WITHIN_A_MONTH`, ADR 0226; two refinancings
  within one month are not modelled). A successor that starts before its
  predecessor's fixation end is allowed with a non-blocking warning (it may be a top-up).
- **Opening balance** of the active block at baseDate: its payments due by baseDate (due
  dates `EDATE(startDate, k)`) **replayed** month by month with the rules below, for every
  running loan, plain or development (ADR 0235). For an ordinary plain loan this equals the
  closed form (FV at the original rate and instalment, kept in the reference model as
  `closedFormBalance`). A plain loan whose instalment cannot repay it by its explicit term
  follows its payments as scheduled: at or below the month's interest (a loan stored before
  ADR 0264) it opens at the principal; viewed on or after maturity it opens at 0 (the payment at maturity cleared
  it). Blocks with `startDate > asOf` are _future_; `balance ≤ 0` ⇒ _closed_.

### 4.3 Snapshot (the as-of lens)

`propertySnapshot(property, portfolio, assumptions, asOf?)` and `portfolioSnapshot` accept
an explicit `asOf` date; it defaults to `assumptions.baseDate`. An `asOf` before `baseDate`
raises `ASOF_BEFORE_BASEDATE` (ADR 0019): earlier dates are reached by moving the Projection
start in Settings → Assumptions. The UI's **As-of** picker is bounded to
`[baseDate, baseDate + horizonYears]` and defaults to today moved into that window. One resolver
(`resolveAsOf`, ADR 0150) moves the picked date, or today, into that window on every read, so
a stale value after a baseDate or horizon change never shows: the engine call, the picker
text, the Today pill and the page subtitles all use the resolved date. Today counts as today
only when the resolved date is today (a future baseDate shows the baseDate, dated). A date
less than six months after baseDate shows the effective-dated snapshot; a later one shows a
projection-year row on Dashboard, Property detail and, at Today, Properties (ADR 0019, ADR 0150),
so the tiles agree with the charts. The row is the **nearest whole year** on the baseDate
grid: `n = round(gridMonths(baseDate, asOf) / 12)`, counting months on the ADR 0021 month-end
grid (`lastGridMonthOnOrBefore`), as value growth and the CPI index do. With baseDate 1 Jan
2026, an as-of of 1 Aug 2026 (7 months) shows year 1 and 1 Jul 2028 (30 months) shows year
3; with baseDate 31 Aug 2026, 28 Feb 2027 is 6 grid months and shows year 1. When `n` is 0
the tiles show the effective-dated snapshot at `asOf` (deflated by the CPI index under the
Real lens) (`src/ui/model/dashboard.ts` `asOfView`, `tilesForAsOf`). In a projection year a
property counts as owned when its purchase date is on or before that year's end.

Labels name that basis (ADR 0088, `asOfView`): a projection year reads "projection year
Y5 · 2031" with the Projections table's period, and the monthly block becomes "Monthly
equivalent … (annual projection ÷ 12)"; Today keeps "current" with the hint "annualised run
rate ÷ 12, leases in force on {date}"; any other date says "records in force on {date}". The
As-of picker shows the mapping under the date (none at Today). The KPI band's horizon group
names the last projection year in its caption ("In 2056 · 30-yr horizon · nominal", ADR 0222)
and does not follow the as-of date.

Selectors follow a consistent rule: "record in force at `asOf`" = latest `startDate/validFrom
≤ asOf` whose optional `endDate/validTo` is blank or `≥ asOf`. **Valuations** differ: the
governing valuation is the latest one with `validFrom ≤ asOf`, and its `validTo` is not read
(a value does not expire; the next valuation replaces it, ADR 0122). Adding an open-ended
valuation ends the open-ended one before it on the day before the new start, without asking,
and a new valuation with its own `validTo` changes no other row (ADR 0227). Before the first
valuation date, the nearest upcoming record is used (so year 0 lines up with the projection).
**Leases** have no such fallback (ADR 0080): snapshot rent is the contractual monthly rent of the lease in force at
`asOf` × 12, unindexed, and 0 when no lease is in force — before the first lease, in a gap
between leases (a one-day gap is rent-free) and after the last lease's end date. The
projection treats rent differently (§4.5). **Leases of one property never overlap**
(ADR 0163): adding a lease ends the open-ended lease before it on the day before the new
start, and a lease write or CSV import that would put two leases in force on one day is
refused (`LEASE_OVERLAP`). A database from before the rule may still hold an overlap; it
loads, and the Data check lists it.

Derived per-property values:

- **Current value** — governing valuation's `marketValue`, grown from its anchor by **whole
  completed months ÷ 12** at the appreciation rate (ADR 0032). The anchor is the baseDate,
  a later valuation's `validFrom`, or the purchase date of a property bought after baseDate.
  Months are counted with the month-end rule, so a 29 Feb baseDate still counts a full year
  (ADR 0032). A valuation that started on or before baseDate is anchored at baseDate, not at its
  `validFrom`, so its value is not grown for the months before baseDate.
  Falls back to `purchasePrice` only when the property has no valuation (ADR 0122); the
  price then grows by whole months from the purchase date to the anchor, at the property's
  own appreciation rate, else the base rate (not a scenario's), so today's value is the
  same in every scenario (ADR 0181). A development property counts at its completed value
  throughout construction (ADR 0166).
- **Outstanding debt** — the property's schedule balance at `asOf` (refinance chain,
  fixation resets, prepayments and recasts included); the instalment and rate are the
  schedule's at that month.
- **Committed debt** — outstanding debt + the development loan's principal not drawn yet at
  `asOf`: its initial principal while it has not started, plus its tranches still ahead, on
  the schedule's grid (`undrawnPrincipal`, ADR 0166). It equals outstanding debt except
  while a development loan is drawing, and only for a property owned at `asOf`. Interest,
  debt service and the weighted rate stay on outstanding debt.
- **Undrawn debt** = committed debt − outstanding debt; **reported value** = value −
  undrawn debt, so reported value − outstanding debt = equity. The screens show the
  outstanding (drawn) debt beside the reported value, and the undrawn debt next to them
  (ADR 0169).
- **Monthly rent** — lease in force at `asOf`; **gross annual** = ×12.
- **Effective gross** = gross × (1 − vacancy).
- **Holding costs** = `fixed + variable`, where
  `fixed = tax + insurance + svjMonthly*12 + other` (each blank ⇒ default) and
  `variable = mgmtPct * effectiveGross + maintPct * grossAnnualRent`: management is paid
  on the rent collected, maintenance on the rent contracted (ADR 0182).
- **NOI** = effective gross − holding.
- **Debt service (annual)** = 12 × active monthly instalment.
- **Net cash flow** = NOI − debt service.
- **Equity** = value − committed debt. **LTV** = committed debt ÷ value (null, shown "n/a",
  when the value is 0 and debt is owed; 0 when both are 0; ADR 0133).
- **Gross yield** = grossAnnual ÷ value. **Net yield (cap rate)** = NOI ÷ value. Both are
  null ("n/a") when the value is 0 (ADR 0133).
- **DSCR** = NOI ÷ debt service (null when debt service = 0; displayed as ">99×" above 99,
  ADR 0035).
- Portfolio = sums across **active** properties owned at `asOf`; portfolio **LTV** =
  Σcommitted debt ÷ Σvalue; **DSCR** = ΣNOI ÷ Σdebt service; **weighted-avg rate** =
  Σ(balance×rate) ÷ Σbalance. A property bought after `asOf` whose loan is already drawn
  (an off-plan loan drawn at contract) adds its **debt** to Σdebt (so equity, LTV and the
  weighted rate) but not its value, income or debt service (ADR 0165). Equity and LTV read
  Σcommitted debt (`totalCommittedDebt`, ADR 0166); `totalDebt` stays the drawn sum.
- **Real terms** of a snapshot divide money by the cumulative CPI index at `asOf`
  (`cpiAt`, ADR 0023); ratios are lens-invariant.

### 4.4 Monthly amortization (the engine within the engine)

Produce a month-by-month schedule per property from `baseDate` for `horizonYears*12`
months. Standard Czech **annuity**: constant instalment split into declining interest
and rising principal.

**Calendar** (ADR 0021). Schedule rows sit on the baseDate month grid
(`EDATE(baseDate, m)`); interest per row = balance × annual rate ÷ 12 (the 30E/360 day
count, ADR 0021; the loan's payment day is not modelled, see §10). The **rate in effect and
the count of elapsed payments are keyed on each loan's own due dates** `EDATE(startDate, k)`:
the payment due on the fixation-end date is still at the fixed rate; the reset applies from
the next payment. Each row carries both dates: `date` (the grid date the projection buckets
by) and `dueDate`, the due date `EDATE(startDate, p)` of the payment it holds on the paying
block (ADR 0164). `dueDate` is null when no payment is due: an undrawn month, the draw row,
a repaid loan, or a refinance handover row the successor's draw replaces (unless it pays a handover prepayment: then the owner's due date). A payment of 0 Kč is still due: an interest-only row at a 0 % rate keeps its due date. The amortization
table and its export show `dueDate`.

**Plain loans** — for each row with previous balance `B`:

- **Rate in effect**: the block's `interestRatePa` until its fixation end (a floating
  block: until baseDate or its later start, ADR 0162), then
  `postFixationResetRatePa`. (Monthly rate = annual/12.) A `rateShock` raises the reset
  rate by `deltaPa` for `durationYears` from each loan's own fixation end, then reverts
  (ADR 0028); a floating block's window starts at baseDate or its later start. Only
  payments due after baseDate are shocked, so a window that began before baseDate is
  shortened, or gone (ADR 0079).
- **Instalment**: the entered instalment until the reset; at the reset re-amortize
  `instalment = PMT(reset/12, remainingPayments, -B)` and hold it thereafter
  (constant maturity). The instalment is **not rounded** (ADR 0020).
- `interest = B * rateMonthly` (0 if `B ≤ 0`).
- `principal = min(B, instalment − interest)` (floored at 0).
- `newBalance = max(0, B − principal)`.
- **Maturity**: the payment whose number equals the term pays the whole outstanding
  balance — no post-payoff "dust", and a loan whose instalment cannot retire it pays the
  residual as a final balloon (ADR 0021).
- **Expired fixation without a successor** (fixation ended before baseDate and no later
  block): the opening balance is replayed on the loan's own due dates with the reset applied
  from the true fixation end, and the UI warns the owner to enter the new fixation's terms as a new
  block (ADR 0030). The warning also shows, "from … until …", when the next block starts
  on or after the due date of the first payment following the fixation end, so at least
  one payment runs at the reset rate (ADR 0129).
- **Loan starting after baseDate**: opening balance 0; the loan appears as new debt in the
  grid month it is drawn (ADR 0033).
- **Refinance handover** (successor block, ADR 0027): the successor draws in the
  first grid month on/after its start. Predecessor payments due on or before that start are
  still paid (one falling in the draw month is carried by the draw row); later ones are
  dropped. Net refinance cash (successor's initial principal − predecessor balance paid off)
  counts in the handover year's cash to owner and levered IRR, like an acquisition outflow;
  a tranche the successor draws, also in the handover month, is new debt, not refinance
  cash (ADR 0176).
  The handover row holds the successor's principal less the balance it pays off as
  `refinanced`, apart from `drawn` (ADR 0130); a tranche the successor draws in that month
  stays in `drawn`.

**Prepayments and recasts** (ADR 0273), on plain and development loans:

- Each event follows the **first payment due on or after its date**, counted on the loan's
  own due dates, so moving baseDate does not move it. The one exception (ADR 0116) is an
  event dated after the last payment due on or before baseDate and on or before baseDate
  itself: it settles right after that payment, so its placement depends on baseDate by less
  than one period. Its balance checks (prepayment clamp, the bank's `NPER`, recast checks)
  count the development-loan tranches of that window dated on or before it; the tranche
  itself still joins grid month 1 (ADR 0129). Within one payment period the order is:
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
  (`refinanced` is non-zero only on a refinance handover row, ADR 0130).

**Dev/phased loans** — additional rules applied before the plain path:

- While the payment's due date `EDATE(start, p)` ≤ `completionDate`: **interest-only** —
  no principal, instalment = interest. Like the rate, it is read on the due date, not the
  grid date (ADR 0129).
- Each `MortgageDraw` tranche adds its `amount` to the balance **in the grid month it
  lands**, and the instalment re-amortizes in that month over the term remaining to
  `startDate + loanTermYears` (ADR 0024). After `completionDate` the fully drawn balance
  re-amortizes the same way. The trigger fires only on a real draw or completion.
- A tranche must be dated strictly after the loan start (`DRAW_BEFORE_START`; money drawn on
  the start date belongs in the initial principal, ADR 0024; the mortgage form shows it as the
  drawdown schedule's first row, "Drawn at start", ADR 0167), and on or before the last-but-two
  payment `EDATE(start, term·12 − 2)` (ADR 0226): a tranche after the last-but-one payment
  `EDATE(start, term·12 − 1)` is `DRAW_AFTER_SCHEDULE_END` (ADR 0129), one in the last two
  payment months before it `DRAW_IN_LAST_TWO_PAYMENTS`. So every tranche lands before the final
  payment on the baseDate grid, month-end clamps included. A tranche
  between the last payment due by baseDate and baseDate joins grid month 1 and is part of
  the baseDate debt (ADR 0024); one dated after baseDate within grid month 1 is new debt in that
  month (ADR 0024). A tranche landing in a future loan's first draw month joins that draw
  (ADR 0024).
- During construction the property counts at its completed value and its tranches not drawn
  yet are committed debt (§4.3, ADR 0166); interest and payments run on the drawn balance
  only. The projection year carries `committedDebt` (balance + undrawn) and
  `committedDraws` (draws less tranches already committed, plus the undrawn part of a
  loan that comes in), so `committedDebt[t] = committedDebt[t−1] − principal − prepaid +
committedDraws + refinanced`. It also carries `undrawnDebt` (committedDebt − balance)
  and `reportedValue` (value − undrawnDebt), the figures the charts and the grid show
  beside the drawn balance (ADR 0169).

Aggregate monthly interest / principal / debt-service / draws / prepaid / prepayment fees /
year-end balance for the annual projection. Prepaid principal and its fees are owner cash
outside debt service, net cash flow and DSCR (ADR 0273 §10).

### 4.5 Annual projection (Year 0 … horizon)

Year 0 is the **opening position** at baseDate: stocks only (value, debt, equity, LTV);
flows zero. Each row carries `year` (0…horizon), `calendarYear` and its period
`(periodStart, periodEnd]`; the UI labels years with both, e.g. "Y5 · 2031" (ADR 0022).

**Future-dated properties** (`purchaseDate > baseDate`): the property is not yet owned
(`owned = false`) and does not appear in year-0 totals. It turns on in the year it is
acquired, with partial-year pro-rating (`activeMonthsInYear`). Rent gates separately on the
effective lease date, so a unit can be owned-but-not-yet-let. In the acquisition year, a
**down-payment outflow** is subtracted from net cash flow for levered IRR / cash-to-owner
purposes (ADR 0119):

- the recorded **own cash**, when the funding record has it;
- otherwise purchase price − acquisition loan + costs + works. Costs are the recorded
  transaction costs, else 0 (ADR 0234); works are the recorded initial works, else 0. The
  price is used, not the valuation: a valuation above the price shows as equity the owner
  did not pay for.

The **acquisition loan** is the property's earliest block when it starts no later than 90
days after the purchase date (an earlier start counts: an off-plan loan drawn before
handover), or when it is a development loan, whatever its start: the bank pays the
developer, never the owner (ADR 0168). It counts its initial principal and every tranche dated on or before the start
of the block that replaces it (the schedule's cut, ADR 0027). A later block is a successor,
never the acquisition loan. A future buy's first plain loan that starts after the window is not
the acquisition loan: its initial principal is **cash in** in the projection year it is
drawn, like refinance cash. The same holds for a property owned at baseDate whose first plain
loan is drawn after baseDate (ADR 0134): its equity at baseDate holds the whole value, so the
loan's initial principal is cash in, in its draw year. A development loan there pays the
developer instead: it is committed debt from baseDate and brings no cash in (ADR 0166). **Sources
and uses** (the Property detail Acquisition section, §9; never a blocker): uses = price +
recorded costs + recorded works; sources = own cash + acquisition loan; gap = uses −
sources, only while own cash is known. A gap of 1 Kč or more either way is shown as a
warning; a smaller one is rounding. A funding record on a property bought on or before
baseDate changes no figure.

**Debt service before the purchase** (ADR 0124): a future buy's loan can start before its
purchase date (an off-plan loan drawn at contract). Its schedule runs from its own start, while
the property's rows before the turn-on year stay empty. In years 1 … min(tStart − 1, N) the
schedule's interest, principal, prepaid and prepayment fees are **owner cash out**, booked in
the year paid, beside the down payment (for cumulative cash flow and levered IRR). Tranches
drawn in those years are the bank's money, not cash; the balance arrives as the turn-on year's
draw. The turn-on year's row already holds all twelve schedule months. A property
bought after the horizon pays every in-window instalment but never enters equity. The
principal the acquisition loan repaid before baseDate (drawn by baseDate − its balance at
baseDate) is charged with the down payment in the turn-on year, when that loan is still the
block in force at baseDate; a successor already in force at baseDate is not traced
(ADR 0134).

**Deactivated properties** (`active = false`) are excluded from all projection rows and KPIs.

For each year _t ≥ 1_ and active property (growth rate `g` = override or default
appreciation; rent index `idx` likewise):

- `value_t` = value grown from its anchor by whole months ÷ 12 (the same function as the
  snapshot, ADR 0032); for a baseDate anchor this is `V0 * (1+g)^t`. A
  `valueShock { pct, atYear }` permanently reduces the value from year `atYear` onward
  (growth resumes off the lower base).
- `gross_t` = Σ of the year's monthly rents, lease by lease (see **Projected rent** below);
  `effective_t = gross_t × (1−vacancy)`
- `holding_t = fixed0 * CPI_t + mgmtPct * effective_t + maintPct * gross_t` (management
  on collected rent, maintenance on contracted rent, ADR 0182), where `CPI_t` is the
  cumulative per-year index (honours any `inflationShock`: spike, then revert). `fixed0`
  is at base-date prices for every property: a future purchase's fixed costs inflate from
  the base date, not from its purchase year, pro-rated by the months owned in its turn-on
  year (ADR 0165).
- `NOI_t = effective_t − holding_t`
- `interest_t / principal_t / debtService_t / draws_t / balance_t` from the monthly schedule;
  `balance_t = balance_{t−1} − principal_t − prepaid_t + draws_t + refinanced_t`. `draws_t` is
  new debt drawn (tranches, a future purchase's loan); `refinanced_t` is a refinance
  handover's difference (successor principal − balance paid off), negative when the refinance
  pays debt down (ADR 0130).
- `acquiredValue_t` = a future purchase's value at its purchase date in its turn-on year,
  else 0 (ADR 0165). The Dashboard's equity-change chart shows it as **Purchases**, apart
  from appreciation (shown only when some year has one). The projection grid and its export
  show the chart's Purchases figure (with construction, ADR 0170) in a column after Value,
  under the chosen lens, blank in year 0 and only when some year has one (ADR 0194).
- `netCashFlow_t = NOI_t − debtService_t`
- `equity_t = value_t − balance_t`; `LTV_t = balance_t / value_t` (null when
  `value_t = 0 < balance_t`, 0 when both are 0; ADR 0133);
  `DSCR_t = NOI_t / debtService_t` (null when debtService_t = 0; display cap ">99×")
- **Mortgage rate in effect** for the year (steps to reset after fixation end)
- Portfolio = Σ across active properties; ratios from totals.
- **Real terms**: `real_t = nominal_t / CPI_t` (deflate to base-date money with the same
  cumulative index, ADR 0023). LTV and DSCR are ratios — identical nominal and real.

**Projected rent** follows the leases month by month (ADR 0080; `src/engine/projections.ts`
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

### 4.6 Portfolio KPIs

- Equity is value − committed debt (§4.3), so a development flat under construction starts
  from its completed value less its whole loan, and later tranche draws add no equity
  (ADR 0166).
- Net worth at horizon (nominal & real); net-worth **multiple** = equityₙ/equity₀;
  **CAGR** nominal = (equityₙ/equity₀)^(1/horizon) − 1; **CAGR real** from the CPI-deflated
  net worth (equal to (1+CAGRₙ)/(1+infl) − 1 under constant inflation). CAGR is **null**
  when equity₀ ≤ 0 or its end net worth ≤ 0, and the tile shows "—" (ADR 0034, 0126).
  **Real multiple** = net worth realₙ / equity₀ (CPI₀ = 1, so equity₀ is already in
  base-date Kč; ADR 0087). Both multiples are **null** when equity₀ ≤ 0 (no growth base,
  shown "—"); with equity₀ > 0 a multiple keeps its sign (ADR 0126). Net worth leaves out
  cash taken out or paid in over the horizon; cumulative cash to owner shows it (ADR 0186).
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
  stays 0 through year N (null while debt is owed at N; ADR 0126) — each reported with its
  projection year (ADR 0022).
- **Levered IRR** (nominal & real): IRR of the vector `[−equity₀, netCF₁, …, netCF_{N−1},
netCF_N + equity_N − value_N · sellingCostPct]` — acquisition outflows, refinance cash, prepayments with their
  fees and debt service paid before a future purchase (ADR 0124) adjust the relevant year's entry; terminal = projected equity at horizon less the
  selling costs, `equity_N − value_N · sellingCostPct` on the market value (ADR 0183; an
  absent column (the v11 migration) or an absent backup key (restore) stores 0; a stored
  NULL is refused as ROW_INVALID). Net worth, the multiple and CAGR stay value minus debt. Real IRR deflates each entry by `CPI_t`.
  Computed by bisection on the decimal NPV (tolerance |NPV| < 1e-9 Kč, at most 200
  iterations) over the domain **−90 % … +1000 %** a year (ADR 0079; `src/engine/kpis.ts`
  `irrResult`, `src/engine/irrConstants.ts`). The search starts with −90 % … +100 % and, when
  that brackets no sign change, widens the upper bound to +200 %, +400 %, +800 % and
  +1000 %. A bracket end with |NPV| < 1e-9 Kč is the IRR (ADR 0121, #185).
  Uniqueness: with at most one sign change in the cash flows the NPV has at most
  one root (Descartes' rule of signs), so no check is needed; with more than one, the NPV's
  sign is scanned over a rate grid across the domain (`IRR_SCAN_GRID`) and more than one
  root on the grid (a sign change between points, or a run of points with |NPV| < 1e-9 Kč)
  gives no IRR with reason **`NOT_UNIQUE`**. When no bracket holds a root the reason is
  **`NO_ROOT`**. In either case the IRR is null and the UI shows "n/a" with
  the reason: "No unique IRR: the cash flows break even at more than one rate" or "No IRR
  between −90 % and +1 000 %", the range taken from `IRR_BRACKET_LOW` / `IRR_BRACKET_MAX`
  and formatted by `fmtPct` (`src/ui/model/irr.ts`, ADR 0250).
- `totalPrincipalRepaid` (sanity invariant): Σ principal repaid over the horizon, prepaid
  principal included, read from the schedules of the active properties (so it includes the
  years before a future purchase, ADR 0124); for the seed it equals the starting debt
  (tripwire for the classic zero-principal spreadsheet bug).
- **Total interest** (ADR 0103): Σ projection interest of Years 1…N plus the interest paid
  before a future purchase (ADR 0124); the **real** figure is Σ interest_t / CPI_t, deflated
  like the real cumulative cash to owner.

### 4.7 Financing exposure and upcoming events (ADR 0103)

`financingExposure(portfolio, assumptions, schedules, asOf)` reads the same schedules as the
projection (`src/engine/financing.ts`). A loan is one active property's block chain.

- **Fixation end** = `blockEndDate`. Its payment is still fixed (ADR 0021), so the **balance at
  fixation end** is the end balance of grid month `fixationYears·12 − paymentOffset`, and the
  reset row is the next one. A 0-year (floating) block has no fixation end (ADR 0162).
- Status at as-of, first match wins (ADR 0117): **replaced** (a successor starts on or before
  it, or in the same schedule month), **repaid** (no balance left by then), **passed** (on or
  before as-of, incl. ADR 0030), else **upcoming**. A loan's **next fixation** is its earliest
  upcoming one.
- **Debt resetting within N years** (`debtResettingWithin`) = Σ upcoming balances with the
  fixation end in (as-of, as-of + N years].
- **Payoff** = due date of the schedule's last payment (modelled, not the contract maturity);
  **remaining term** = the schedule's payments due after as-of (ADR 0117).
- **One property's loan** (`propertyLoanExposure`, ADR 0117) is the same view for the property
  page, active or not: its exposure, its chain blocks' resets and the ids of the chain blocks.
- **Upcoming events** (`upcomingEvents`) in (as-of, as-of + M months], sorted by date: fixation
  ends (with the balance), modelled payoffs, development completions, and the in-force
  lease's end when no later lease is entered. Same-day events sort by kind in that order,
  then by the portfolio's property order (by name; ADR 0176).
- **Interest saved** (`prepaymentInterestSaved`, ADR 0116 §9, ADR 0130) = the interest of the
  property's chain with every prepayment removed minus its interest as entered, from the
  first projection month to payoff. Recasts stay on both sides; past prepayments count
  through the lower opening balance. It is nominal, uses the base-case assumptions, is not
  net of fees and is never a KPI. It is null unless a prepayment repaid some principal. The
  UI hides 0 and shows a negative figure with the note "n/a: a maturity change depends on the prepayment".

## 5. Data layer

- **SQLite** on disk (one file in the app's data dir, see `docs/data-safety.md`). Tables mirror
  §4.1 — one per entity, effective-dated where noted — plus a single-row `assumptions`
  table, a `scenarios` table (§7, overrides as versioned JSON + a name), `app_meta` and
  `schema_migrations` (the applied migration steps).
- CHECK constraints and unique natural keys back the §4.1 validation rules.
- Repositories (`src/data`) expose typed CRUD; the engine never imports the DB — the app
  loads rows, maps them to engine inputs through hand-rolled runtime guards (ADR 0048),
  calls the engine, renders outputs.
- Every write runs in one of the app's own Rust commands: one statement through
  `db_execute`, several in one transaction through `db_transaction` (ADR 0014, ADR 0270).
  Snapshot reads (`db_select_snapshot`) and SQLite backup copies (`db_backup`) are Rust
  commands too. The app calls the SQL plugin only to open the database and for single
  reads.
- Migrations are versioned; before upgrading an existing database the app writes a verified
  `pre-migration-v<from>-to-v<to>-<stamp>.sqlite` copy to the `backups/` folder next to it.
  Each step commits on its own; a failed step is rolled back. The schema starts at version
  8 (ADR 0230): a new database gets the version 8 tables in one step, then the later steps;
  a database below version 8 is refused at startup (`DB_TOO_OLD`) and not modified.
- The sample portfolio is seeded **only on first run**, recorded by a flag in `app_meta`;
  an empty portfolio later stays empty (ADR 0016). It can be cleared in one step, after a
  safety backup (ADR 0094), and loaded again into an empty portfolio from Settings → Backup
  (ADR 0112).
- The assumptions row is written on that first run only. A database that later lacks it is
  not repaired from the sample values: startup stops with `ROW_INVALID` on the error screen,
  which offers Restore a backup… (ADR 0252).
- Errors are typed (`DataError` codes) and logged to a rotating local `app.log`. An app
  command that fails in Rust rejects with a stable code (`CommandError`, ADR 0270). The log
  line for such a failure records that code before the masked text (ADR 0270 point 7, which
  amends ADR 0147); a failure logged as a `DataError` keeps only the `DataError` code.
- A write that commits but whose read-back fails stops on the startup error screen ("Your
  last change was saved, but the data could not be read back."); nothing is undone, later
  queued writes are refused, and Try again only reads (ADR 0228).

## 6. CSV importer

Per-entity CSV import (`src/import/csv.ts` + `src/import/csvImport.ts`). CSV is the only
importer; the app has no dependency on any specific spreadsheet file. The user-facing guide,
with examples, is [docs/csv-import.md](docs/csv-import.md).

**Four importable entity types** (Assumptions are never imported — edited in the UI):

| File             | Key fields                                                                                                                                                        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `properties.csv` | name, address, type, size_m2, garage, purchase_date, purchase_price, appreciation_override_pa, rent_index_override_pa, own_cash, transaction_costs, initial_works |
| `valuations.csv` | property_name (FK), valid_from, valid_to, market_value                                                                                                            |
| `rents.csv`      | property_name (FK), start_date, end_date, monthly_rent                                                                                                            |
| `mortgages.csv`  | property_name (FK), start_date, initial_principal, fixation_years, interest_rate_pa, monthly_instalment, loan_term_years, contract_maturity_date                  |

Note: `draws` and `completionDate` (dev/phased mortgage fields), prepayments, recasts and
the funding note (property form) are set via the UI, not CSV; a re-import keeps them.
Clearing a funding amount is a property form edit too: a blank CSV cell keeps it.

**Rules:**

- UTF-8, comma-delimited. A `;` delimiter, a decimal comma or Windows-1250 bytes (Czech
  Excel exports) are rejected with a precise message (ADR 0049).
- At most 2 MB and 5,000 data rows per file, checked before parsing (ADR 0053).
- Dates `YYYY-MM-DD` and real calendar dates; money plain decimal (no thousands separator,
  no exponent, not negative); rates as decimals in 0–1 (0.0169 = 1.69 %); integers whole and
  unsigned, within the form bounds — `fixation_years` 0–50, `loan_term_years` 1–50 (ADR 0076);
  `size_m2` 1–10 000 with at most one decimal place after a `.` (ADR 0076, ADR 0236); garage `true`/`false`, `yes`/`no` or `1`/`0`, in any
  case (an empty cell means not set).
- **Header row** ([guide](docs/csv-import.md#file-format)): header names are trimmed, then
  matched exactly and case-sensitively (lower case, as in the table above). Columns may come
  in any order and extra columns are ignored; a name that appears twice rejects the file
  (ADR 0185). A missing required column makes that cell _Required_ on every row; a missing
  optional column keeps the stored value on an update and leaves a new record's value empty.
  Every row must have as many cells as the header; empty lines are skipped and a leading
  byte-order mark is dropped.
- `property_name` matches a property in one Unicode form (NFC), after trimming,
  case-insensitively; the stored spelling is kept. Two names in one file differing only by
  case, spaces or Unicode form are a duplicate (fatal). An unknown name is fatal (ADR 0049,
  ADR 0237).
- Each row also passes the engine's `validateInputs` rules (§4.1) and the lease overlap
  rule (§4.3, ADR 0163).
- **All or nothing across the batch** ([guide](docs/csv-import.md#all-or-nothing)): every
  file chosen for one import is parsed, its property names resolved and the merged portfolio
  validated before anything is written. If any row in any file has an error, nothing is
  imported; errors name file, row and column. Fix and re-upload. The write is one
  transaction (ADR 0014) of the plan built at the click; if that plan has problems, nothing
  is written and they are shown as the preview shows them (ADR 0229).
- **Upsert by natural key** ([guide](docs/csv-import.md#matching-and-updates)):
  re-importing updates rather than duplicating. Properties by name; children by
  `(property_name, start_date/valid_from)`. On an update, an empty
  `contract_maturity_date` keeps the stored date and an empty or missing `own_cash`,
  `transaction_costs` or `initial_works` column keeps the stored amount (ADR 0119; a new property
  gets them unknown); any other empty optional cell clears the stored value.
- Each file type's row has a template button (an icon row action, ADR 0212) producing the
  header + one example row; a file dropped on a row is read as that row's type.
- Importing a new property automatically creates a default holding-costs row for it.
- Holding costs are **not** imported via CSV — set them via the UI on the property detail
  page after import.

**Architecture:** `csv.ts` is a pure parse/validate module (no DB, no React, no Tauri).
`csvImport.ts` handles FK resolution and the DB write. Unit-tested in `src/import/__tests__/`.

## 7. What-if / scenario analysis

A **Scenario** = a name + a set of overrides applied on top of `Assumptions`. The portfolio
data (properties/mortgages/etc.) is shared; only assumptions differ. The engine's
`applyScenario` function is pure and never mutates the underlying portfolio.

**Override types supported:**

- **Level overrides**: appreciation, rent indexation, inflation, vacancy, reset rate. A
  property's own appreciation / rent-indexation override (Properties form) takes precedence
  over a scenario's level, so the scenario does not change that property's rate (ADR 0102).
- **Temporary inflation shock** (`inflationShock`): raises inflation by `deltaPa` for
  `durationYears` years from baseDate, then reverts.
- **Temporary rate shock** (`rateShock`): raises the reset rate by `deltaPa` for
  `durationYears` years starting at **each loan's own fixation end** (ADR 0028); for a
  floating block, at baseDate or its later start (ADR 0162). Only payments due after
  baseDate are shocked, so a window that began before baseDate is shortened, or gone
  (ADR 0079; the reach note says so, ADR 0100).
- **Permanent value shock** (`valueShock`): haircut property values by `pct` starting from
  year `atYear`; appreciation resumes off the lower base thereafter.

The scenario form groups these as **Permanent levels**, **Temporary shocks** and **One-off
price crash**, each with a legend and one line of help (ADR 0102).

**Workflow:**

- The "Base" scenario = the saved assumptions. Users create, edit, duplicate, and delete
  named scenarios (persisted in the `scenarios` table).
- **Rules (ADR 0123):** adding, saving and duplicating a scenario run the engine's
  assumption rules on its overrides applied to the saved assumptions, counting only the
  fields the scenario sets (vacancy and the value crash 0–100 %, shock years whole and
  ≥ 0, levels finite, growth levels above −100 %, the reset rate 0–100 %, and with a shock
  the shocked reset rate 0–100 % and shocked inflation above −100 %, ADR 0128). A refused
  save writes nothing and shows the rule on its field (a level, the value crash, a shock's
  delta) or above the buttons. On top of those rules, an add or save is refused when it
  adds a shock lasting under 1 or over 100 years, or a crash year before 0 or after 100,
  the scenario form's ranges; a stored value it leaves as it is still saves (ADR 0257).
  Saving the assumptions refuses an edit that newly breaks a
  saved scenario's shocked level, naming the scenario on the level field; a scenario that
  broke the rule before the edit does not block it. A scenario that still breaks a rule (saved
  before this check, or restored) is left out of the compare and named in a notice above
  it. Restore only needs a scenario row to be readable, so every backup exported in Settings
  restores (not the startup screen's safety copy of an unreadable row). A stored scenario row the app cannot read stops startup like an unreadable row
  in any other table: the startup screen names it and offers Restore a backup… (ADR 0231).
  The app never reads `created_at`; it only orders the list (ADR 0080).
- **Compare view**: pick 2–3 scenarios; show their KPIs and key charts side by side
  (net worth, net cash flow, LTV) on one screen, honouring the Nominal/Real lens. The
  Scenarios page shows the lens toggle once there is a portfolio to compare (ADR 0155).
  The key figures start with **starting equity** (projection year 0) and **Δ net worth vs
  Base** (horizon net worth minus Base's, in the lens; only when Base is compared). A
  scenario whose starting equity differs from Base's (a price crash at Today) has its
  multiple, CAGR and IRR marked with a footnote: those returns are measured from its lower
  starting equity, and Δ net worth and cumulative cash to owner together show the loss
  (ADR 0089, 0186). The Δ net worth row says it leaves out cash: a stress that costs only
  cash, such as a rate shock on loans repaid before the horizon, reads 0 there.
  The ticked scenarios, the Base toggle and the price-crash timing last for the app session
  (in memory, like the lens): leaving the page and coming back keeps them. A deleted
  scenario leaves the selection (ADR 0101).
  An **Excel export** in the Key figures header saves the compare as
  `scenario-compare-<lens>.xlsx`: a Key figures sheet (one column per scenario, always the
  values, whatever the Values / Δ toggle shows) and one sheet each for net worth, net cash
  flow and LTV (year rows, one column per scenario), all in the lens. Money is whole Kč;
  the lens, the rebased-returns footnote and each n/a IRR's reason are note lines under the
  key figures (ADR 0108).
- **Stress presets** (one-click; each creates a named scenario,
  `src/ui/pages/ScenariosPanels.tsx`). Temporary shocks last `DEFAULT_SHOCK_YEARS` = 3
  years (`src/ui/model/scenarios.ts`), then revert to trend:
  - **Rate shock at fixation end**: +2 / +4 / +6 pp for 3 years (`rateShock`).
  - **Inflation shock**: +3 / +6 / +9 pp for 3 years (`inflationShock`).
  - **Price crash**: −10 % / −20 % / −35 % of property value at Today / +5 years / +10 years
    (projection year 0, 5 or 10; `valueShock`, permanent). The timing is a "When" toggle
    (Start · +5y · +10y); each level button shows the timing it uses ("−20,0 % @ +5y") and
    the preset name keeps that form (ADR 0101). The level label is the fall formatted by
    `fmtPct` (ADR 0250).
  - **Combined**: **Mild** = rates +2 pp for 3 years + price crash −10 %; **Severe** =
    rates +4 pp + inflation +3 pp, both for 3 years, + price crash −20 %. One click saves
    all parts in one scenario; the crash uses the "When" timing ("Mild @ +5y"), and the
    name lists the parts ("Mild: Rates +2pp for 3y · Price crash −10,0 %") (ADR 0104, ADR 0250).
  - A preset whose settings equal a saved scenario's, under any name, saves no second
    row: that scenario is ticked for compare and the toast names it (ADR 0093, ADR 0191).
  - The presets sit in an **Add from preset** disclosure in the head of the Scenarios panel,
    whose region is above the scenario list (ADR 0220). When the page opens it is closed if
    at least one scenario is saved, open otherwise; a manual open or close holds for the app
    session (in memory, ADR 0106).

## 8. Non-functional requirements

- **Money precision:** compute money with `decimal.js` (the locked choice), persisted as
  TEXT decimal strings in SQLite. **No float arithmetic for currency.** Round only at display.
- **Display formats** (Czech accounting conventions; round only here, see `src/lib/format.ts`):
  money `#,##0 "Kč"`; millions `M Kč` on the KPI band / chart axes; percentages `0.0%`;
  multiples `0.00x`; dates `dd.mm.yyyy`; negatives shown red and in parentheses. Excel
  export writes the rounded values the app displays (ADR 0010).
- **Determinism:** engine is pure; base date is an input. Same inputs ⇒ same outputs.
- **Performance** (ADR 0066): budgets are benchmarked locally (`pnpm bench`) and measured in
  the release build when it is started with `RTRACKER_PERF=1` (cold start to dashboard,
  edit to dashboard; ADR 0233, otherwise the release build measures nothing); 20 properties
  × 360 months × 30 years recompute well under a second; recompute on input change (memoized via
  `useEngine`).
- **Correctness:** engine checked against independent, engine-free reference models of the
  mortgage maths and of the sample portfolio's projection and KPIs, pinned by parity tests
  against the targets in `.claude/rules/engine-parity.md` and a golden master that detects
  any change (ADR 0039, 0174), plus invariant and property-based tests and weekly mutation
  testing (ADR 0026, ADR 0249).
- **Privacy & security:** offline; no network calls, enforced by a strict Content Security
  Policy, least-privilege Tauri capabilities and a navigation guard. File dialogs and writes
  run in Rust; the webview never passes a file path (ADR 0064). Of the SQL plugin, the
  webview is granted `load` and `select` only, not `execute` (ADR 0270). That is not a
  read-only guarantee: `select` and the app's database commands run any SQL the webview
  sends, an accepted risk because no remote content can run in it (ADR 0064). The security
  model is in [`SECURITY.md`](SECURITY.md#security-model); data, backup and log locations
  are in [`docs/data-safety.md`](docs/data-safety.md#where-your-data-lives).
- **Platform:** Apple Silicon, macOS 13 or later; ad-hoc signed with the hardened runtime, no
  App Sandbox (ADR 0009, ADR 0063).
- **Internationalization:** UI strings in three languages — English (default), Czech, Russian
  (`src/i18n`). Number/date/currency formatting stays Czech-style regardless of language.
  Language is persisted and switchable at any time from the sidebar.
- **Theming:** light, dark, and system (follows OS) themes (`src/ui/theme.ts`); persisted to
  localStorage; applied before first paint to avoid a light-mode flash. Switchable from the
  sidebar.
- **Accessibility & UX:** keyboard-navigable forms, translated validation messages, WCAG 2.2
  AA basics checked by an axe scan per screen (`pnpm ux:capture`, ADR 0057), the accounting
  colour conventions (negatives red, etc.), macOS menu shortcuts (⌘N, ⌘1–⌘5, ⌘, for
  Settings, ⌘W hides the window).

## 9. Screens (UI)

The app uses a left sidebar (`AppLayout.tsx`). Top-level nav items: **Dashboard, Properties,
Projections, Scenarios** at the top, and **Import, Settings, Guide** above the footer
(ADR 0219). The Nominal/Real lens toggle lives in the
topbar of pages that expose projections. The sidebar footer shows the engine base date, an
offline badge, and controls for language and theme.

1. **Dashboard** — a KPI band of two captioned groups: **As of** (net worth, net cash flow
   per month, LTV, DSCR) and **Horizon** (net worth at the horizon with its multiple,
   levered IRR) (ADR 0200, ADR 0222); nominal/real toggle; six projection charts, two per
   row (value vs debt vs equity first, then net cash flow, equity change, NOI vs debt
   service, rent and LTV, ADR 0218); KPI list; and a property filter. An **AsOfPicker** (Today / +1y / +5y presets, or any typed
   date within the projection window) sets the snapshot date (§4.3). While the sample
   portfolio is active, a dismissable banner here and on Properties says so and offers
   **Clear sample and start my own** (ADR 0094). A compact **Financing &
   upcoming** panel (§4.7, ADR 0103) shows the next rate reset, the debt resetting within
   1/3/5 years, total interest, the interest prepayments save (the total of the figures
   shown, with a per-property disclosure) and a fixation timeline: one row per loan with its
   next fixation end, time left and debt at reset, and the loan, completion and lease dates
   of the same 1/3/5-year window on their property's row, each linking to its property;
   a Table toggle shows the same dates as a table (ADR 0204).
   The 30-year value chart marks each year holding an upcoming fixation end with a dashed
   line and a diamond (a "Rate reset" legend entry); the year's tooltip lists property,
   date and nominal debt at reset (ADR 0210). Property detail's value chart does the same
   for its loan.
   The KPI list shows only what the band does not (ADR 0208), in three groups side by side
   at 1280 px: **Returns** (net-worth CAGR, net and gross yield, Cash invested), **Cash
   flow** (monthly inflow and outflow, cumulative cash to owner, first cash-flow-positive
   year) and **Debt** (weighted-average rate, Σ principal repaid, debt fully repaid); a note
   names the basis of the yields and monthly figures. The horizon net worth and IRR cells carry
   their exact value as a tooltip. **Cash invested** (ADR 0119 §9) is the recorded own cash of the
   active properties in the filter, future buys included, shown only when every one of them
   has it; the real lens labels it nominal.
   A **Data check** panel (ADR 0275) lists, at the snapshot date, the inputs the engine
   falls back on: under "Needs attention" a valuation more than 12 months old (used as
   entered, not grown to the projection start), no valuation (purchase price grown since the
   purchase, ADR 0181), a last lease that ended (no rent in the snapshot, renewed in the
   projection), no lease in force (rent 0), a lease ending within 3 months with no next
   lease, a fixation that ended with no follow-on block, and two stored leases that overlap
   (any date, ADR 0163); under "Using portfolio
   defaults" the portfolio growth, blank holding-cost fields and own cash at purchase not
   recorded (Cash invested unknown; for a property bought after the base date the down
   payment is derived, ADR 0119). The panel is the last section of the Dashboard (ADR
   0275 §6): a summary row with the two counts, then the findings grouped by problem, one line
   stating it once and a chip per affected property (its age, date or price) that links to the
   property section (or form) that fixes it; the own-cash chip opens the form with its
   Acquisition section open. When something needs attention the page title shows an amber
   review pill with the count (named "N to review in the Data check"), which opens the panel and
   moves focus to its heading (ADR 0218, ADR 0275). The panel opens when something
   needs attention; a property not yet purchased has no findings except the own-cash one.

2. **Properties** — list with per-property summary and LTV/DSCR health bands, sorted by name in
   Czech order with numbers by value (every property list follows it, ADR 0127); "+ Add property"
   button opens a form modal (name, address, type, size_m2, garage, purchase_date,
   purchase_price, optional per-property growth overrides, and an optional collapsed
   **Acquisition** section: own cash, transaction costs, initial works and a funding note,
   where a blank amount is unknown and clearing every field clears the record, ADR 0119
   §9). Each row has Edit and Delete
   actions; a deactivated property shows an "Inactive" badge and one not yet purchased a
   "Pending" badge with its purchase date and "—" in every figure column (ADR 0156)
   (activate/deactivate is on Property detail). Delete cascades to all
   linked mortgages, valuations, leases, and holding costs (after confirmation). With two or
   more active properties a totals row shows net cash flow, LTV, DSCR, value, debt, equity
   and NOI from the portfolio snapshot at the page's as-of basis, in nominal Kč; its label
   says what it counts ("Total, active properties", "Total, owned active properties",
   ADR 0205).

3. **Property detail** — valuations, leases, mortgage blocks (including dev-loan tranche draws,
   completion date and the optional contract maturity date), holding costs (a read view of
   the six costs, a blank one showing the portfolio default it uses, and Edit opening the
   form in place, ADR 0207),
   30-year projection table + mini charts, amortization schedule (dated by each payment's
   due date, ADR 0164), and a health check
   (`amortizationHealth`, including the maturity and fixation-ended warnings). The **AsOfPicker** is
   available here too. Two **Excel export** buttons save the projection and amortization
   schedule as `.xlsx` files. The top bar shows a "Properties ›" breadcrumb before the
   name and the snapshot is one band of six cells (ADR 0215, ADR 0222); while the stored
   data is invalid the Nominal/Real switch is hidden, and the chosen lens is kept
   (ADR 0265). A **Deactivate / Activate** action takes the property out of
   (or back into) all projections and KPIs (§4.5), after confirmation when deactivating.
   A deactivated property's page still shows its own figures as a preview and says so; it
   raises no loan warnings and has no Data check section (ADR 0155). A property not owned
   under the as-of basis (by the as-of date, or in a projection year by that year's end,
   ADR 0150) shows a "Not owned yet" panel (purchase date, price,
   acquisition loan) in place of the snapshot band; the projection charts stay (ADR 0156). When every property
   is deactivated, the Dashboard and Projections say so with a link to Properties, and
   Scenarios shows that note in place of the comparison (ADR 0155).
   The **Loan outlook** (ADR 0116, ADR 0117), in Overview right after the charts (ADR 0224),
   opens with a figure row (next rate reset, debt at reset, modelled payoff, remaining term
   and the interest prepayments save), then lists every loan block, oldest first, with its fixation end, the nominal balance at reset and a status: next rate reset,
   upcoming, passed, replaced by a later loan, repaid before the reset, or floating rate.
   The **Acquisition** section (ADR 0119 §9) lists the purchase price, transaction costs,
   initial works, uses, cash invested (own cash), the acquisition loan and sources, then the
   funding note; an unknown part reads "—" and no acquisition loan reads "None". A sources
   & uses gap of 1 Kč or more shows as a warning (short or over), never a blocker. While no
   cost, works, own cash or note is recorded, the section is one line instead (the price
   and the acquisition loan, if any, then "costs, works and own cash are not recorded")
   with **Record funding**, which opens the form at its Acquisition section (ADR 0209).
   A section nav lists Overview, Records, Financing, Acquisition, Holding costs, Projection,
   Amortization and, last, Data check (the property's own findings, ADR 0275 §5);
   the current rule is ADR 0274.
   The mortgage form edits each block's prepayments (date, amount, effect, optional fee) and
   maturity changes (date, then a new maturity or a new instalment) as rows; saving replaces
   the stored events (ADR 0116 §11). An event the schedule clamps, ignores or drops (for
   example at a handover, or a term it cannot shorten, `PREPAYMENT_TERM_NOT_SHORTENED`) is a
   loan warning on the page, never a rejection (ADR 0116 §10). The amortization table shows
   Drawn, Refinance difference, Prepaid and Prepayment fee only when some row has a non-zero
   value, on screen and in the export (ADR 0116 §12, ADR 0130).

4. **Projections** — full year-by-year grid (per property + portfolio), nominal/real toggle,
   with New debt, Refinance difference, Prepaid and Prepayment fees shown only when some
   year has a non-zero value (ADR 0116 §12, ADR 0130),
   and an **Excel export** of the projection table.

5. **Scenarios** — create, edit, duplicate, delete named scenarios; one-click stress presets
   in an "Add from preset" disclosure (ADR 0220); 2–3-way compare view showing KPIs and
   charts side by side.

6. **Import** — one panel with a row per CSV file type (properties, valuations, rents,
   mortgages), each with its file picker, drop target and template button (ADR 0212). Parse
   errors shown per row; import blocked on any error. Upserts on re-import.

7. **Settings** (tabbed, reached via sidebar or the native macOS menu; the tabs and the
   Assumptions Save and Discard sit in the top bar, ADR 0221):
   - **Assumptions** tab — editable global drivers (the dials), including the Projection
     start (`baseDate`).
   - **Backup / Restore** tab — Export writes the whole database to a versioned JSON file
     (`{ schemaVersion, exportedAt, tables: {...} }`) through a native save dialog; the file
     is written to a temporary name and moved into place. Restore opens a JSON backup (at
     most 20 MB), validates the schema version and every row (unknown columns, invalid
     values and scenario rows the app cannot read are refused before anything changes,
     ADR 0123; a value outside the form bounds, up to ten times the maximum, is listed in
     the confirm step, which asks "Restore anyway", ADR 0148, §4.1), writes and verifies a
     safety backup first
     (ADR 0052), then replaces all tables in one transaction and reloads app state. The
     same transaction removes the sample markers, so restored data never shows as the
     sample (ADR 0127). A **Sample portfolio** panel offers **Clear sample and start my own** while the
     sample is active and **Load sample portfolio** while the portfolio is empty (ADR 0112).
     The tab shows the date of the last successful export (or "No backup exported yet")
     and says to keep a copy off this Mac. A sidebar reminder appears when the data
     changed since then and there is no backup or it is over 30 days old (ADR 0110).

8. **Guide** — a static glossary / help screen (NOI, DSCR, LTV, fixation, annuity, etc.)
   with section links under its title, as on Property detail (ADR 0274); no data entry.

## 10. Out of scope / future

Multiple portfolios, sharing, cloud sync, FX/multi-currency, transaction-level cash ledger,
tax modelling, mobile. Keep the engine and data model clean enough to add these later without
rewrites.

Czech mortgage features flagged but **not modelled** (ADR 0004) have design notes and a
build order in `docs/design/czech-mortgage-extensions.md`. One-off prepayments and recasts
are modelled (ADR 0273). The backlog of planned and considered work is in
[`docs/roadmap.md`](docs/roadmap.md).
