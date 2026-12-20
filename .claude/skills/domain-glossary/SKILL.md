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
- **LTV** = debt ÷ value.
- **Cap rate / net yield** = NOI ÷ value.
- **Gross yield** = gross rent ÷ value.
- **Equity** = value − debt.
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
- **Levered IRR basis**: the vector starts with `−equity₀`, the equity at the projection
  start (value − debt at baseDate), not the price paid at purchase; it ends with the horizon
  equity less selling costs. `PortfolioKPIs.leveredIrrNominal` / `leveredIrrReal`
  (`src/engine/kpis.ts`), SPEC §4.6.
- **Cash to owner** = net cash flow minus the cash outside it (acquisition outflows,
  refinance cash, prepayments with their fees, debt service before a future purchase).
  `ProjectionYear.cashToOwner`; its Σ over years 1..N is the cumulative cash KPI.
  SPEC §4.6, ADR 0161.

## Dates and lenses

- **Projection start = `Assumptions.baseDate`**: the owner-set date the projection runs
  from (year 0). The engine never reads the clock; baseDate is always passed in. SPEC §4.1,
  ADR 0019.
- **As-of lens**: the date the Dashboard and Property detail show. Less than six months
  after baseDate it shows the effective-dated snapshot at that date; later, the nearest
  whole projection year, so tiles agree with the charts. `resolveAsOf` (ADR 0150),
  `asOfView` in `src/ui/model/dashboard.ts`, SPEC §4.3.

## Loans

- **Loan block** (`MortgageBlock`): one mortgage contract of a property. A property can
  have several; the active one is the block with the latest `startDate` on or before the
  date. SPEC §4.1, §4.2, ADR 0027.
- **Successor block / refinance handover**: a later block replaces its predecessor from its
  start date (a refinance). Its principal pays off the old balance in the handover row
  (row column `refinanced`); the difference is refinance cash. SPEC §4.4.
- **Development loan / tranche**: a block with `draws` (`MortgageDraw`, the tranches drawn
  over time) or a `completionDate` (interest-only until then). It needs `loanTermYears`.
  SPEC §4.1, §4.4.
- **Prepayment vs maturity change (recast)**: a prepayment (`MortgagePrepayment`) repays
  extra principal, with effect `lowerInstalment` or `shortenTerm` and an optional fee. A
  recast (`LoanRecast`) changes the loan's maturity or its instalment, without paying
  anything. The UI calls a recast a "maturity change". SPEC §4.1, §4.4, ADR 0273.

## Properties and checks

- **Pending property**: one not yet purchased at the date shown; the UI gives it a
  "Pending" badge and "—" figures. A future purchase (`purchaseDate > baseDate`,
  `PropertySnapshot.owned = false`) turns on in its purchase year, pro-rated. SPEC §4.5,
  ADR 0156.
- **Inactive property**: `Property.active = false`; excluded from totals, projections and
  KPIs, shown with an "Inactive" badge. SPEC §4.1, ADR 0155.
- **Data check**: the list of inputs the engine falls back on or stored values the forms
  no longer accept (stale valuation, no lease, portfolio defaults…), shown on the Dashboard
  and Property detail. `dataCheckItems` in `src/ui/model/dataCheck.ts`, SPEC §9, ADR 0275.
