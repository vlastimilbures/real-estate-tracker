---
name: domain-glossary
description: Real-estate portfolio finance terms used by this app (NOI, DSCR, LTV, cap rate, yields, nominal vs real, annuity, fixation, SVJ, CAGR, IRR, loan blocks, tranches, prepayments, recasts, as-of lens, cash to owner, Data check). Use when interpreting or implementing engine metrics, projections, or financial formulas.
---

# Domain glossary

The user-facing wording of the metrics lives in `src/i18n/en.ts` (`guide.snapshotDefs`,
`guide.projectionDefs`); keep these definitions consistent with it. SPEC § numbers refer to
`SPEC.md`.

## Metrics

- **NOI** = effective rent − holding costs.
- **DSCR** = NOI ÷ debt service (>1 = rent covers the mortgage).
- **LTV** = committed debt ÷ value (committed debt = drawn balance + development tranches
  not drawn yet, ADR 0166; `src/engine/figures.ts`).
- **Cap rate / net yield** = NOI ÷ value.
- **Gross yield** = gross rent ÷ value.
- **Equity** = value − committed debt (ADR 0166).
- **Nominal** = future CZK; **Real** = today's purchasing power (deflated by CPI).
- **Real terms**: `real_t = nominal_t / CPI_t`, where `CPI_t` is the cumulative per-year
  index from the projection start (honours an inflation shock). Ratios (LTV, DSCR) are the
  same nominal and real. SPEC §4.5, ADR 0023.
- **Annuity** = constant payment, interest-heavy early, principal-heavy later.
- **Fixation** = the years a CZ mortgage's rate is fixed; at the end it **resets** to
  `postFixationResetRate` and the instalment re-amortizes the balance over the remaining term.
- **SVJ / fond oprav** = building-repair fund (monthly).
- **daň z nemovitých věcí** = property tax (annual).
- **Management vs maintenance**: management is a percentage of the rent collected (after
  vacancy), maintenance a percentage of the rent contracted (before vacancy):
  `holding_t = fixed0 · CPI_t + mgmtPct · effective_t + maintPct · gross_t`. SPEC §4.5,
  ADR 0182.
- **CAGR** = smoothed annual growth.
- **IRR** = the single annual return that balances the cash-flow vector.
- **Levered IRR basis**: the IRR of
  `[−equity₀, cashToOwner₁, …, cashToOwner_N + equity_N − value_N · sellingCostPct]`, where
  equity₀ = year-0 equity (value − committed debt at baseDate), not the purchase price. Real
  IRR deflates each entry by `CPI_t`. `PortfolioKPIs.leveredIrrNominal` / `leveredIrrReal`,
  computed in `src/engine/kpis.ts` (`leveredCashFlows`); SPEC §4.6, ADR 0183.
- **Cash to owner** = net cash flow − acquisition outflows (down payment, less a later first
  loan's principal) + net refinance cash − prepayments and their fees − debt service paid
  before a future purchase (`cashOutsideNetCf` in `src/engine/ownerCash.ts`).
  `ProjectionYear.cashToOwner`; its Σ over years 1..N is
  `PortfolioKPIs.cumulativeNetCashFlow`. SPEC §4.6, ADR 0161.

## Dates and lenses

- **Projection start = `Assumptions.baseDate`**: the owner-set date the projection runs
  from (year 0). The engine never reads the clock; baseDate is always passed in. SPEC §4.1,
  ADR 0019.
- **As-of lens**: the date the figures are read at, shown on Dashboard, Property detail and,
  at Today, Properties. Less than six months after baseDate it shows the effective-dated
  snapshot at that date; later, the nearest whole projection year, so tiles agree with the
  charts. `resolveAsOf` (`src/ui/model/asOf.ts`, ADR 0150) clamps the date; `asOfView` in
  `src/ui/model/dashboard.ts` picks the basis. SPEC §4.3.

## Loans

- **Loan block** (`MortgageBlock`): one mortgage contract of a property. A property can
  have several; the active one is the block with the latest `startDate` on or before the
  date; with none in force, the earliest upcoming block (a future loan). `selectBlock` /
  `blockChain` in `src/engine/loan/blockChain.ts`. SPEC §4.1, §4.2, ADR 0027.
- **Successor block / refinance handover**: a later block replaces its predecessor from its
  start date (a refinance). Its principal pays off the old balance; the handover row's
  `refinanced` holds the difference (successor principal − balance paid off, ADR 0130).
  That difference is net refinance cash, which counts in cash to owner and the IRR.
  SPEC §4.2, §4.4, ADR 0027.
- **Development loan / tranche**: a block with non-empty `draws` (`MortgageDraw`, the
  tranches drawn over time) or a `completionDate` (interest-only until then); `isDevLoan` in
  `src/engine/loanBlock.ts`. It needs `loanTermYears`; its instalment is derived from that
  term (the entered one is not used, ADR 0031). SPEC §4.1, §4.4.
- **Prepayment vs maturity change (recast)**: a prepayment (`MortgagePrepayment`) repays
  extra principal, with effect `lowerInstalment` or `shortenTerm` and an optional fee. A
  recast (`LoanRecast`) changes the loan's maturity or its instalment, without paying
  anything. The UI calls a recast a "maturity change". SPEC §4.1, §4.4, ADR 0273.

## Properties and checks

- **Pending property**: not yet purchased at the date shown (`PropertySnapshot.owned` is
  false while `purchaseDate` is after the snapshot's `asOf`; in a projection year `ownedOn`
  counts it as owned once the purchase falls by that year's end). The UI shows a "Pending"
  badge and "—" figures. In the projection, a property bought after baseDate turns on in
  its purchase year, pro-rated (`activeMonthsInYear`). SPEC §4.3, §4.5, ADR 0156.
- **Inactive property**: `Property.active = false`; excluded from totals, projections and
  KPIs, shown with an "Inactive" badge. SPEC §4.1, ADR 0155.
- **Data check**: the list of inputs the engine falls back on or stored values the forms
  no longer accept (stale valuation, no lease, portfolio defaults…), shown on the Dashboard
  and Property detail. `dataCheckItems` in `src/ui/model/dataCheck.ts`, SPEC §9, ADR 0275.
