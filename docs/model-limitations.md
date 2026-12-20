# Model assumptions & limitations

What the numbers in the app mean, and what they leave out. The app is a planning tool: it
projects a portfolio from the records you enter and a few assumptions. Read this before you
use the results for a real financial decision. The formulas are in [SPEC.md](../SPEC.md);
work still to do is in the [roadmap](roadmap.md).

## Planning estimates, not quotes

- **Estimates.** Every figure is a projection from your records and assumptions (growth,
  rent indexation, inflation, vacancy, costs). It is not a lender quote, a valuation or a
  guaranteed outcome.
- **Your inputs decide the result.** A missing lease, valuation or mortgage block changes the
  numbers, often without a warning.
- **Tested arithmetic, not tested assumptions.** Money is computed in exact decimals. Two
  parts are checked against models written independently from the specification: the
  mortgage maths, and the projection and KPIs of the sample portfolio (rent, costs, cash flow,
  net worth, IRR). Everything else (future purchases, development loans, refinances,
  scenarios) is pinned against the app's own earlier output, which catches a change but does
  not prove the figure right. None of this makes the assumptions right.
- **Assumption bounds catch typos, not implausible values.** Interest rates, the reset rate
  included, must lie within 0–100 %, and growth, rent indexation and inflation above −100 %,
  also with a scenario's shock added. Anything inside those bounds is computed as entered: a
  40 % growth rate for 50 years gives large but valid numbers.

Decisions: ADR 0128.

## Returns start at the projection start

- **The investment is your equity at the projection start.** The net-worth multiple, CAGR and
  levered IRR treat the equity on the projection start date (value − debt) as the amount
  invested. They are not returns on the cash you paid at purchase, and the app has no
  since-purchase performance. The recorded own cash is shown as "Cash invested", but no
  return is measured from it. See [SPEC §4.6](../SPEC.md#46-portfolio-kpis).
- **A flat under construction counts as finished, with its whole loan.** Its value is the
  completed value, and the loan tranches the bank has not paid yet count as debt (interest
  is charged only on what is drawn). Own funds you have not paid the developer yet are
  treated as already invested, because the acquisition record has no payment dates. So the
  return KPIs measure the flat as if bought complete at the projection start.
- **What enters the IRR.** The yearly net cash flows, the down payment for a property bought
  after the projection start, the net cash from a refinance, and each prepayment with its
  fee, in its projection year. Details:
  - **The down payment** is the own cash recorded for the purchase (the property form's
    Acquisition section); without it, the purchase price minus the loan that funded it, plus
    any recorded costs and works.
  - **The loan that funded the purchase** is the property's first loan, if it starts no
    later than 90 days after the purchase or is a development loan. A later first plain loan
    counts as cash paid to you in the year it is drawn, and so does a first plain loan taken
    out after the projection start on a property you already own.
  - **A renovation loan paid in tranches after a cash purchase** also counts as the loan that
    funded it: the Acquisition check then shows the sources above the uses. On a future buy
    without recorded own cash, that loan also lowers the derived down payment, and it counts
    as debt from the purchase with no works value beside it.
  - **A development loan on a flat you already own** pays the developer, not you: it brings
    no cash in and its whole amount counts as debt from the projection start.
  - **A loan that starts before a future purchase date** (an off-plan loan drawn at
    contract) is paid by you before the handover: its instalments, prepayments and fees in
    the projection years before the purchase count as cash you paid, although those years
    show no rows for the property. The principal it repaid before the projection start is
    charged with the down payment, in the purchase year rather than when it was paid, so the
    IRR reads a little high. When the loan was already refinanced before the projection
    start, neither the principal repaid nor the cash from that refinance is traced, so the
    cash you paid can read too high or too low.
  - **Net worth before such a purchase.** Today's net worth on the Dashboard counts the debt
    a loan that starts before the purchase already carries, without the flat's value; the
    projection leaves both out until the purchase year, so the multiple, CAGR and IRR start
    from equity without that debt and see it as new debt in the purchase year. Moving the
    as-of date to a projection year before the purchase therefore raises net worth by that
    debt, while the average rate shown there is still today's, which includes it.
  - **A property bought after the horizon** pays its instalments inside the horizon but never
    adds its value.
  - **"—" and "n/a".** With equity of zero or less at the start, the multiple and CAGR
    show "—", and so does CAGR when net worth at the horizon is zero or less; when the cash
    flows give no single answer, IRR shows "n/a" with the reason.
- **The end value is projected equity.** At the horizon the model counts each property's
  projected value minus its remaining debt. It does not sell anything. Only the levered IRR
  takes selling costs off that end value, at the rate set in Settings → Assumptions (0 %
  unless set); net worth, the multiple and CAGR stay value minus debt. Taxes on a sale are
  not modelled. Net worth also leaves out cash taken out or paid in over the horizon;
  cumulative cash to owner and the IRR show it.

Decisions: ADR 0119, ADR 0124, ADR 0134, ADR 0165, ADR 0166, ADR 0168, ADR 0183, ADR 0186.

## Cash flow and tax

- **No cash ledger.** Net cash flow is a modelled yearly figure (rent after vacancy, minus
  costs and mortgage payments). It is not a record of your bank account and is not
  reconciled with one. See [SPEC §10](../SPEC.md#10-out-of-scope--future).
- **Property tax only.** The property tax (daň z nemovitých věcí) is a holding cost. Income tax
  and capital-gains tax are not modelled, so all figures are before those taxes: rental
  income tax depends on the expense method you choose (actual costs or the 30 % flat
  allowance), so the app does not estimate it. (The Czech property acquisition tax was
  abolished in 2020.)

## Mortgages

- **One active block per property.** A mortgage is a chain of blocks. A new block replaces the
  previous one on its start date (a refinance or a new fixation). The app has no concurrent
  loans on one property. See
  [SPEC §4.2](../SPEC.md#42-derived-per-mortgage-block-values).
- **Rate reset at fixation end.** When a fixation ends, the model switches to the reset rate
  from Assumptions (one rate for all loans)
  and recalculates the instalment over the remaining term. Once you know the real new terms,
  enter them as a new block. If a fixation has already ended and there is no new block, or
  the next block leaves at least one payment at the reset rate, the app warns you. A new
  block's principal less the balance it pays off shows as the "Refinance difference", not as
  a draw, even when the previous loan was already repaid and the new block pays off nothing.
- **Floating-rate loans (0 years of fixation).** The model assumes every payment due up to
  today was at the rate you entered, and every later payment is at the reset rate, with
  the instalment recalculated over the remaining term. If the rate changed in the past,
  today's balance is an approximation; enter each past rate period as its own block for the
  exact history. There is no "fixation ended" warning for such a loan.
- **One development loan per property.** You can enter more than one, but one development
  loan per property, optionally refinanced into a plain loan, is the supported case.
- **Value during construction.** While a development loan draws, the value shown is the
  completed value less the tranches not drawn yet, not the price paid so far. Own funds
  have no payment dates, so the developer's margin is counted from the start, not at
  completion.
- **Simplified interest.** Interest is computed once a month as balance × rate ÷ 12 (the
  30E/360 day count, checked against a bank statement). The loan's payment day and
  interest for a first partial month are not modelled, and a development-loan tranche pays a
  full month of interest in the period it is drawn, up to a month more than a bank charges
  from the draw date. So totals can differ slightly from a bank statement. See
  [SPEC §4.4](../SPEC.md#44-monthly-amortization-the-engine-within-the-engine).
- **Prepayments and maturity changes are simplified.** A prepayment is applied after the next
  payment due, its fee is what you enter, and the interest it saves is an estimate. Details:
  - **Timing.** A one-off prepayment is applied right after the next payment due on or after
    its date, so a prepayment between two due dates is charged up to a month of interest it
    would save at the bank.
  - **Fee.** The fee is what you enter: the app does not work out the legal fee or the annual
    penalty-free allowance.
  - **Too large.** A prepayment larger than the balance, or after the loan is repaid, is cut
    to what is owed, and the property page warns about it.
  - **Interest saved** is nominal, uses the base-case assumptions, covers the loan's whole
    remaining life and is not net of fees. It is shown only when a prepayment repaid some
    principal. When a maturity change takes effect only because of the prepayment (a lower
    instalment that the higher balance without it could not carry), the comparison measures
    that change too and can come out negative: the app then shows "n/a" instead of a figure.
    A prepayment on the day a new block starts saves nothing in the model, because the new
    block's principal is what you enter, so no figure is shown for it.
  - **Shortening the term** keeps today's instalment (or one already agreed for the next
    payment) and sizes the new term at the next payment's rate. At a fixation end that rate
    is the new one: if today's instalment cannot repay the rest by the maturity at the new
    rate, the maturity stays, the instalment is recalculated to it as with "lower the
    instalment", and the property page warns. A bank may offer other terms at a fixation
    end; enter them as a new loan block.
  - **Replaced blocks.** Prepayments and maturity changes entered on a loan block that a
    later block had already replaced before the projection start have no effect, and no
    warning says so.
  - **Development tranches.** A development-loan tranche counts in full for every
    prepayment and maturity change settled after the same payment, even one dated before the
    tranche. The exception is the window between the last payment due and the projection
    start: there an event counts only the tranches dated on or before it, and never a
    tranche dated after the projection start.
  - See [SPEC §4.4](../SPEC.md#44-monthly-amortization-the-engine-within-the-engine).
- **The maturity check uses the contract term.** The implied-maturity warning compares the
  term or instalment you entered with the contract maturity date. It ignores prepayments
  and maturity changes, which move the maturity on purpose.
- **Balloon at maturity.** If the instalment cannot clear the loan by the end of its term, the
  last payment pays the rest.
- **A loan stored with an instalment at or below its interest keeps its old figures.** Since
  version 1.6.0 a loan with a term must pay more than its first month's interest. One saved
  before keeps loading: until its next rate reset its balance stays flat and the unpaid
  interest is neither paid nor added to the debt, so the cash flow is too high and the debt
  too low (accepted as is). The Data check lists it; raise the instalment to fix it.

Decisions: ADR 0021, ADR 0098, ADR 0116, ADR 0129, ADR 0130, ADR 0162, ADR 0169, ADR 0264,
ADR 0273, ADR 0275.

## Rent and leases

- **Rent follows your leases.** Months before the first lease and gaps between leases earn
  nothing, and carry no management or maintenance percentage either. The vacancy allowance
  applies on top: management is charged on the rent after it, maintenance on the rent
  before it. See
  [SPEC §4.5](../SPEC.md#45-annual-projection-year-0--horizon).
- **The last lease is treated as renewed** in the projection, indexed every year, unless it
  ended before the projection start.
- **The snapshot does not renew it.** The Dashboard for today, or for a date close to the
  projection start, shows the rent of the lease in force on that date, without indexation,
  and no rent after the last lease ends.
- **The Data check flags a lease end only when no later lease is entered.** A gap
  between two entered leases is not flagged until a date inside the gap, when the check shows
  no lease in force.
- **Overlapping leases from before version 1.5.0 are read two ways.** The app no longer writes
  two leases in force on one day, but an older database may hold them. The snapshot takes
  the lease with the latest start in force on its date, so an earlier open lease returns
  after a later dated one ends. The projection renews the latest-start lease, so it never
  returns. The Data check lists each such pair; set an end date on the earlier lease.

Decisions: ADR 0163, ADR 0182, ADR 0275 §2.

## Dates: snapshot vs projection

- **Dates near the projection start** (less than six months after it) show the records in
  force on that date. See [SPEC §4.3](../SPEC.md#43-snapshot-the-as-of-lens).
- **Later dates show the nearest projection year**, so a date 30 months after the start shows
  year 3. The label under the date says which year is shown.
- **Dates past the last projection year** show the records in force on that date, not a
  projection.
- **Dates before the projection start** cannot be chosen. Move the projection start in
  Settings → Assumptions to look at an earlier date.

## Real terms

- **Real = Kč at the projection start.** Real figures divide each amount by the cumulative
  inflation index (your CPI assumption, including any inflation shock in a scenario). They
  show purchasing power in projection-start money.
- **Ratios do not change.** LTV and DSCR are the same in nominal and real terms.

## Properties

- **Deactivating is not selling.** A deactivated property is left out of the Dashboard,
  projections and KPIs. The app does not record a sale, sale proceeds or a loan payoff, and
  the property's equity simply disappears from the totals.
- **No value, no ratio.** When a value is 0 (a 100 % crash in a scenario, or a 0 Kč
  valuation), LTV and the yields show "n/a": there is nothing to divide by. With no debt
  either, LTV shows 0 %.

## Currency and local practice

- **Czech koruna only.** All amounts are in Kč with Czech number and date formatting.
- **Czech mortgage practice.** Annuity mortgages with fixation periods and a rate reset at
  fixation end. Where a formula is in doubt, Czech banking practice decides.

Decisions: [ADR 0003](adr/0003-czech-practice-decides.md),
[ADR 0058](adr/0058-remove-currency-tab.md).
