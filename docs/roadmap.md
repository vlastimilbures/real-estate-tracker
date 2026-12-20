# Roadmap

What is not done yet, in plain language. Ideas and bugs are welcome as
[GitHub issues](https://github.com/vlastimilbures/real-estate-tracker/issues). The retired
refactor-archive IDs (`DR-nnn` and the like, ADR 0081) no longer appear here, in the code
comments of the app and the Rust shell, or in the other living docs;
`scripts/check-comment-refs.mjs` enforces it. They remain in tests and in the ADRs' own
history.

## Past reviews

Every issue from these reviews is closed, and each links the ADR or PR that resolved it:
[`review-2026-10`](https://github.com/vlastimilbures/real-estate-tracker/issues?q=label%3Areview-2026-10) and
[`review-2026-10-code`](https://github.com/vlastimilbures/real-estate-tracker/issues?q=label%3Areview-2026-10-code)
(records in [`docs/reviews/`](reviews/)),
[`code-review-2026-11`](https://github.com/vlastimilbures/real-estate-tracker/issues?q=label%3Acode-review-2026-11)
(tracking [#435](https://github.com/vlastimilbures/real-estate-tracker/issues/435)) and
[`ux-review-2026-11`](https://github.com/vlastimilbures/real-estate-tracker/issues?q=label%3Aux-review-2026-11)
(tracking [#392](https://github.com/vlastimilbures/real-estate-tracker/issues/392), owner decisions in [#415](https://github.com/vlastimilbures/real-estate-tracker/issues/415)).

## Feature ideas (no issue yet)

- **Per-property growth in scenarios.** SPEC §7 allows a scenario to override appreciation and
  rent indexation per property; scenarios currently override the portfolio-wide assumptions
  only. A scenario also cannot clear a shock set on the base.
- **Prepayment what-ifs in Scenarios.** A scenario cannot add, remove or change a prepayment,
  so "repay 500,000 at the next fixation end" vs "keep the cash" cannot be compared side by
  side: scenarios change only Assumptions, and a prepayment belongs to one loan. Today: add it,
  read the KPIs and interest saved, then delete it. Belongs with per-property scenario
  overrides. (#158, decided: ADR 0273 §1)
- **More Czech mortgage features.** The annual partial-prepayment allowance, a per-loan payment
  day and first partial-month interest. Designed but not built:
  [`docs/design/czech-mortgage-extensions.md`](design/czech-mortgage-extensions.md) §§2–4.
  One-off prepayments and maturity changes shipped with #32 (ADR 0273).
- **Multi-currency.** Each record keeps its own currency, a reporting currency is set in
  Settings, and FX rates are entered or imported by hand to stay offline. This needs a scope ADR
  first, covering four decisions: single currency vs display conversion vs true multi-currency;
  the real-terms basis under FX; how existing records are migrated to CZK; and how a property and
  its mortgage may differ in currency. CZK stays locked until then. A currency picker that only
  relabels amounts was removed on purpose (ADR 0058).
- **Return on cash invested.** Cash-on-cash return and since-purchase IRR. Gated on complete dated
  contributions; not supportable today.
- **Resilience metrics.** Minimum DSCR and the year it occurs, peak funding shortfall (deepest
  cumulative negative cash position), and break-even rent/occupancy.
- **Property sale event.** Record a sale with proceeds, selling costs and loan payoff, instead of
  deactivating the property; this keeps its history. Builds on the acquisition funding record (ADR 0119).
- **Planned capital expenditure.** Dated one-off repairs and renovations, modelled separately from
  the percentage maintenance allowance.
- **Optional property details.** Notes, parking spaces, a structured category and layout,
  building year, floor and energy rating, and the source of each valuation (the Data check, ADR
  0275 §5, could then name it). Ownership share comes later, because it changes how debt, costs and
  income are attributed.
- **Sort and search on lists.** Sortable columns and search on Properties and Scenarios for
  larger portfolios.
- **Auto-convert Czech-Excel CSV files** (semicolon, decimal comma, Windows-1250). Today such
  files are rejected with a message that names the fix (ADR 0049).
- **Read-only history view.** Figures before the Projection start; today the As-of picker
  starts at the Projection start, and earlier dates need an earlier Projection start in
  Settings → Assumptions (ADR 0019).
- **Native-speaker review of the Russian translation.** All three languages are complete and
  type-checked; the Russian domain terms have not been reviewed by a native speaker.

## Considered, not planned

Out of scope for a local, single-user planning tool (SPEC §2, §10). Reconsidered only if the
product's positioning changes.

- **Actual-vs-plan tracking.** Needs a transaction ledger and reconciliation.
- **Multiple portfolios or entities.**
- **Cloud sync, sharing, accounts, bank connections, a mobile app, tax filing or advice.**

## Security and platform

- **App Sandbox.** The app ships with the hardened runtime only; sandboxing would move the
  data folder into a container, with a one-time data move (ADR 0063).
- **Encryption at rest.** The database, backups and log are private to your user but not
  encrypted; FileVault protects the disk as a whole (see
  [data safety](data-safety.md#where-your-data-lives)).
- **`ATTACH` deny.** The webview can run `ATTACH DATABASE` through the app's SQL commands and
  the plugin's `select`; that is accepted because no remote content runs in it (ADR 0064). A
  deny, together with moving the remaining reads off the plugin, is deferred until a sqlx
  upgrade is forced; ADR 0175 left it out of scope
  ([security posture](release.md#security-posture)).

## Code health

- **Month-end base dates.** The engine counts payments and grid months on loan due dates, so
  results are correct, but two date helpers remain whose semantics differ at month ends; new
  code should use `lastGridMonthOnOrBefore`.
- **Mutation score.** The engine scores ~98.7 % under Stryker (the weekly run breaks below 98 %).
  The surviving mutants are equivalent (no observable difference), defaults no caller can
  reach, or the text of engine error messages, which the UI never shows.
- **Bundle size.** Startup JavaScript is ~275 kB gzip plus the active UI dictionary (~22–29 kB),
  as `vite build` reports for the entry chunk and the chunks `dist/index.html` preloads
  (2026-11-26). That is up from the ~234 kB plus ~19–24 kB recorded on 2026-10-04, after lazy
  pages, the calendar and the dictionaries had brought it down from ~329 kB. Every page but the
  Dashboard and Properties, and the date picker calendar, load on first use, and the other
  dictionaries load only on a language switch. More than half of it is the entry chunk (~159 kB),
  which includes Recharts (the Dashboard needs it at start). The largest chunk is the lazy-loaded
  spreadsheet export library (~257 kB gzip). (ADR 0066)
- **Type tightening.** A few helpers still take loose `Record<string, string>` drafts; stored
  boolean flags are typed as numbers at the database boundary; `D()` still accepts a
  JS `number` (ADR 0075).
- **Tests.** The three optional Playwright smoke tests (two spec files, ADR 0006) run nightly and
  on manual dispatch (`e2e.yml`), not on every pull request.
