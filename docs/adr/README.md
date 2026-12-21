# Architecture Decision Records

Each file records one decision: its context, the decision itself and its consequences. The
[index](#index) groups them by area. The legacy programme ids (`D-nn`, `J-nn`, `Q-nn` and
others), how they map to ADR numbers, and each ADR's source ids are in
[legacy-ids.md](legacy-ids.md).

`pnpm adr:index` generates this file from the ADR headers (ADR 0152), all but the "Writing a
new ADR" section, which is edited by hand.

## Writing a new ADR

1. Copy the template below to `NNNN-short-slug.md`, using the next number that is free on
   `origin/main` and in open pull requests (`gh pr list`).
2. Status starts as **Proposed**; the owner accepts or rejects it before the change ships.
   When the owner delegates the decisions of a run (recorded on its tracking issue), its ADRs
   ship as **Accepted (owner-delegated, night run YYYY-MM-DD; owner review pending)**, naming
   the run's date, until the owner reviews them and changes them to Accepted. Superseding an
   ADR means a new ADR with `Supersedes: NNNN` plus `Status: Superseded by NNNN` on the old
   one. Amending one means `Amends:` on the new ADR plus `Amended by:` on the old one.
   Replacing only part of one means `Supersedes in part:` on the new ADR plus
   `Superseded in part by:` on the old one, whose Status stays. Both sides are required.
3. What needs a decision:
   - A change to a computed number or any other user-visible behaviour (limits, rejections,
     exports, stored data, layout, UI) needs an accepted ADR and a failing test written
     first (ADR 0001), except as below.
   - A copy-only change (the text of existing dictionary entries, except text used as an
     accessible name or a live-region announcement) needs no ADR: the owner approves it in
     the PR, a failing test is written first, and it gets a dated entry in
     [`docs/decisions/wording.md`](../decisions/wording.md) (ADR 0152). ADRs and the log cite
     dictionary keys, not translated strings.
   - A change to a parity target also needs an old → new row in the target change log in
     `.claude/rules/engine-parity.md` (ADR 0003).
   - A new **runtime** dependency needs an ADR with a written justification, accepted by the
     owner (ADR 0002); dev-only tools are fine without one. Dependabot opens grouped weekly updates: patch and minor upgrades
     of runtime dependencies pass on green CI; a major runtime upgrade gets the owner's
     review in its PR (ADR 0152).
   - Refactors are behaviour-neutral and need no ADR. A change that leaves `pnpm ux:diff`
     against the main baseline empty and changes no computed number, rule, limit, stored
     data, export, keyboard or focus behaviour, or accessible name is a refactor, also when
     it edits CSS or markup: no ADR and no changelog entry (ADR 0298).
   - A pixel-level adjustment (spacing, size, colour within the tokens) that changes no rule
     gets a changelog entry, not a record of its own (ADR 0298); for a round of several, see
     step 7.
   - An ADR gets a behaviour test, not a test that reads source text (a stylesheet, a
     component file) when a behaviour test or the capture diff shows the same thing
     (ADR 0298).
4. Run `pnpm adr:index` to regenerate the index below (also after changing an existing
   ADR's header); `pnpm adr:check` (in CI) fails on a
   stale index or a one-sided link. Never edit the index table by hand.
5. From ADR 0272 on, every record has `Trigger` and `Likelihood` lines (ADR 0272); a
   `Topic: Area: subject` line is optional and places the record under its area in the
   index; a record without one lands under Other.
   Trigger says what the user must do to reach the case; Likelihood is **routine**,
   **plausible**, **rare** or **practically never**. A practically-never case gets a refusal
   with a message, or nothing, never a model of the case. A record that adds no handling
   writes `n/a` in both. `pnpm adr:check` fails a record from 0272 on without them.
6. An ADR that already has three or more amenders is not amended again: write one superseding
   record that states the rule as it is now, and mark the old chain superseded (ADR 0272).
7. A round of layout or styling adjustments that changes no rule, limit, stored data or export
   shares one ADR with numbered items. A change to a rule, limit, rejection, stored data or
   export still gets its own (ADR 0272).
8. Reference the ADR in the commit footer: `Refs: ADR 0071`, and cite it, once accepted, in
   `[Unreleased]` ([the changelog check](../dev/tooling.md#the-changelog-check)).

```markdown
# NNNN. Title

- Status: Proposed | Accepted | Accepted (owner-delegated, night run YYYY-MM-DD; owner review pending) | Rejected | Superseded by NNNN
- Date: YYYY-MM-DD
- Source: (optional) issue numbers (#nn) and finding or debt IDs
- Supersedes: (optional) [NNNN](NNNN-slug.md)
- Amends: (optional) [NNNN](NNNN-slug.md) (what changes)
- Amended by: (optional, added later by the amending ADR) [NNNN](NNNN-slug.md)
- Supersedes in part: (optional) [NNNN](NNNN-slug.md) (which parts)
- Superseded in part by: (optional, added later) [NNNN](NNNN-slug.md) (which parts)
- Topic: (optional) Area: subject (for example "Loans: prepayments")
- Trigger: what the user must do to reach the case, or n/a when the record adds no handling
- Likelihood: routine | plausible | rare | practically never | n/a (adds no handling)

## Context

## Decision

## Consequences
```

## Index

Generated by `pnpm adr:index` from the ADR headers (ADR 0152); do not edit it by hand. A
record sits under the area of its `Topic:` line (the text before the first colon), and the
Topic column shows the rest. A record without a Topic line takes the area of the first linked
record that has one (looking at superseded by, superseded in part by, amended by, amends,
supersedes and supersedes in part, in that order); the rest are under Other. Superseded
records are collapsed at the end. Status shows the ADR's own status, the ADRs that supersede
part of it and the ADRs that amend it.

<!-- prettier-ignore-start -->

Areas: [Architecture](#architecture) (3) · [CI](#ci) (6) · [Charts](#charts) (2) · [Data check](#data-check) (10) · [Engine](#engine) (1) · [Health marker](#health-marker) (2) · [Layout](#layout) (15) · [Loans](#loans) (6) · [Logging](#logging) (2) · [Process](#process) (4) · [Projections](#projections) (2) · [Records](#records) (1) · [Shell](#shell) (2) · [UI](#ui) (5) · [Other](#other) (197) · [Superseded records](#superseded-records) (17)

### Architecture

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0072](0072-layer-map-platform-and-type-edges.md) | Layer map: platform layer, state facades, type-only edges, baseline check |  | Accepted · amended by 0171, 0244, 0294 |
| [0171](0171-layer-map-corrections.md) | Layer map corrections: import uses the engine, i18n takes engine types only |  | Accepted · amended by 0244, 0294 |
| [0294](0294-no-layer-violation-baseline.md) | No layer-violation baseline: every violation fails | layer rules | Accepted |

### CI

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0068](0068-no-branch-protection.md) | No server-side branch protection |  | Accepted · partly superseded by 0151 · amended by 0081, 0299 |
| [0083](0083-coverage-rebaseline-vitest-4.md) | Coverage floors re-baselined for Vitest 4 |  | Accepted · amended by 0276 |
| [0239](0239-sharded-nightly-mutation.md) | Sharded nightly mutation testing, gated on the combined score |  | Accepted · amended by 0249, 0299 |
| [0249](0249-weekly-mutation-required-checks.md) | Weekly mutation testing; required checks renamed and Changelog required |  | Accepted · amended by 0299 |
| [0276](0276-coverage-floors-raised-nightly.md) | Coverage floors: a PR fails only on a broken floor; the nightly run lists the raises | coverage floors | Accepted |
| [0299](0299-mutation-run-reports.md) | Weekly mutation testing reports and does not gate | mutation testing | Accepted |

### Charts

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0280](0280-charts-style-round-2026-12.md) | Charts style round, 2026-12 | axes and style | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |
| [0286](0286-asof-marker-on-charts.md) | The As-of year is marked on the projection charts | as-of marker | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |

### Data check

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0122](0122-valuation-persists-past-valid-to.md) | A valuation keeps governing after its "Valid to" date |  | Accepted · partly superseded by 0275 |
| [0148](0148-restore-rules-vs-stored-data.md) | Restore rules vs stored data: out-of-range values ask, flags and names are checked |  | Accepted · partly superseded by 0275 · amended by 0180, 0237 |
| [0156](0156-pending-purchase-display.md) | A pending purchase shows no figures before it is owned |  | Accepted · partly superseded by 0275 · amended by 0165, 0189, 0205 |
| [0163](0163-leases-never-overlap.md) | Leases of one apartment never overlap |  | Accepted · partly superseded by 0275 |
| [0180](0180-data-check-restore-asof-polish.md) | Data check, restore and as-of polish: stored columns, non-integers, a pick nobody made |  | Accepted · partly superseded by 0275 · amended by 0232, 0236 |
| [0181](0181-purchase-price-fallback-grows.md) | A property with no valuation grows its purchase price to the projection start |  | Accepted · partly superseded by 0275 |
| [0218](0218-dashboard-pill-and-chart-grid.md) | Dashboard: the review count beside the title; six charts in one grid |  | Accepted · partly superseded by 0275 |
| [0236](0236-size-one-decimal.md) | A property's size may have one decimal place |  | Accepted · partly superseded by 0275 · amended by 0259 |
| [0264](0264-loan-term-instalment-above-interest.md) | A loan with a term must pay more than its first month's interest |  | Accepted · partly superseded by 0275 |
| [0275](0275-data-check-current-rule.md) | Data check: the current rule |  | Accepted · amended by 0278 |

### Engine

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0279](0279-year-rate-needs-a-payment.md) | A projection year's rate needs a month with a payment | projection-year rate | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |

### Health marker

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0195](0195-health-marker.md) | Health marker: colour and shape after the figure instead of a pill |  | Accepted · amended by 0200, 0215, 0289 |
| [0289](0289-dscr-thin-cover-and-flow-basis-headers.md) | DSCR has a word for each band; the Properties flow headers name their basis | DSCR words | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |

### Layout

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0155](0155-lifecycle-states-on-the-pages.md) | Lifecycle states on the pages: deactivated portfolio, inactive property, filter |  | Accepted · partly superseded by 0274, 0275 · amended by 0180 |
| [0158](0158-layouts-hold-in-czech-and-russian.md) | Layouts hold in Czech and Russian at the minimum window |  | Accepted · partly superseded by 0274 · amended by 0189, 0205 |
| [0198](0198-asof-hint-own-row.md) | As-of hint: its own row of the filter bar |  | Accepted · amended by 0218, 0282 |
| [0203](0203-one-disclosure.md) | One disclosure: a quiet chevron button |  | Accepted · partly superseded by 0274 |
| [0205](0205-properties-list-fits.md) | Properties list: plain figures, a health marker and a totals row |  | Accepted · amended by 0282, 0289, 0292 |
| [0215](0215-property-detail-top.md) | Property detail: a breadcrumb and the Dashboard's tile strip |  | Accepted · partly superseded by 0274 · amended by 0222 |
| [0216](0216-scenario-compare-layout.md) | Scenarios: three charts in a row, a flush key-figures table |  | Accepted · amended by 0292 |
| [0222](0222-kpi-band.md) | KPI band: one surface, captioned groups |  | Accepted · amended by 0282, 0292 |
| [0223](0223-data-check-blocks.md) | Data check: counts in the head, two blocks of rows, last on both pages |  | Accepted · partly superseded by 0274, 0275 |
| [0224](0224-loan-outlook-figure-row.md) | Loan outlook: after the charts, as a figure row |  | Accepted · partly superseded by 0274 |
| [0225](0225-sweep-round-2.md) | Round-2 sweep: the Guide's nav in narrow windows, import error tables named |  | Accepted · partly superseded by 0274 |
| [0256](0256-font-sizes-whole-pixels.md) | Font sizes are whole pixels: half sizes round up |  | Accepted · amended by 0292 |
| [0274](0274-sections-current-rule.md) | Section navigation and the collapsed amortization schedule: the current rule | section navigation | Accepted · amended by 0278, 0282 |
| [0282](0282-pages-style-round-2026-12.md) | Pages style round, 2026-12 | pages style round | Accepted (owner-delegated, night run 2026-12-20; owner review pending) · amended by 0292 |
| [0292](0292-type-and-spacing-scale.md) | A type scale, a spacing scale and one secondary ink | type and spacing scale | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |

### Loans

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0116](0116-prepayments-ui-and-review-fixes.md) | Prepayments: form, outputs and review fixes |  | Accepted · partly superseded by 0273 · amended by 0129, 0130, 0184, 0189 |
| [0129](0129-loan-schedule-edge-cases.md) | Loan schedule edge cases: late tranches, interest-only date, last draw, refix gap |  | Accepted · partly superseded by 0273 · amended by 0139, 0226 |
| [0130](0130-interest-saved-refinance.md) | Interest saved only when a prepayment applied; refinance difference apart from draws |  | Accepted · partly superseded by 0273 · amended by 0178 |
| [0161](0161-cash-to-owner.md) | Cash to owner: the row the cumulative cash flow tile sums |  | Accepted · partly superseded by 0273 · amended by 0176 |
| [0235](0235-opening-balance-replayed.md) | A loan's opening balance is always replayed |  | Accepted · partly superseded by 0273 |
| [0273](0273-prepayments-and-recasts-current-rule.md) | Loan prepayments and recasts: the current rule | prepayments and recasts | Accepted · amended by 0278 |

### Logging

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0147](0147-failure-messages-and-log.md) | Failure messages and the error log: right labels, right messages, masked numbers |  | Accepted · amended by 0175, 0270, 0277 |
| [0277](0277-migration-error-details-masked.md) | A stopped upgrade's error details are logged with their numbers masked | migration error details | Accepted |

### Process

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0001](0001-behaviour-change-gate.md) | Behaviour changes need an approval gate |  | Accepted · amended by 0152, 0272, 0298 |
| [0152](0152-wording-log-and-generated-index.md) | Copy-only changes go to a wording log; the ADR index is generated |  | Accepted · amended by 0272 |
| [0272](0272-current-rule-likelihood-ui-rounds.md) | Decision records state the current rule, their likelihood, and group UI rounds | decision records | Accepted · amended by 0298 |
| [0298](0298-when-a-change-needs-an-adr.md) | When a change needs an ADR, and when an ADR gets a test | when a change needs a record | Accepted |

### Projections

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0211](0211-projection-grid-fits.md) | The year-by-year grid fits a 1280 px window |  | Accepted · amended by 0288, 0292 |
| [0288](0288-projection-grid-shows-dscr.md) | The year-by-year grid shows DSCR at 1280 px; the app opens at 1280 × 800 | year-by-year grid | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |

### Records

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0278](0278-code-only-rules-in-current-rule-records.md) | Code-only rules in the three current-rule records | code-only rules | Accepted |

### Shell

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0285](0285-real-lens-names-price-base-year.md) | The Real lens names its price base year | Nominal / Real lens | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |
| [0291](0291-segmented-radio-groups-and-menu-additions.md) | Segmented controls are radio groups; File, View and Help menu items | keyboard and native menu | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |

### UI

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0281](0281-forms-style-round-2026-12.md) | Forms style round, 2026-12 | forms | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |
| [0283](0283-states-round-2026-12.md) | States round, 2026-12 | startup and empty states | Accepted (owner-delegated, night run 2026-12-20; owner review pending) · amended by 0290 |
| [0284](0284-calendar-monday-and-compact.md) | The calendar starts on Monday in every language and is compact | date picker | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |
| [0290](0290-csv-import-preview-current-rule.md) | CSV import preview, confirm and report: the current rule |  | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |
| [0293](0293-document-language.md) | `<html lang>` follows the UI language | document language | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |

### Other

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0002](0002-dependency-policy.md) | Dependency policy |  | Accepted · amended by 0152 |
| [0003](0003-czech-practice-decides.md) | Czech banking practice decides disputed formulas |  | Accepted · amended by 0081 |
| [0004](0004-czech-features-design-notes-only.md) | Unmodelled Czech mortgage features: design notes only |  | Accepted · amended by 0109 |
| [0006](0006-hardening-scope-e2e-optional.md) | Hardening scope; E2E stays optional |  | Accepted |
| [0008](0008-entered-instalment-authoritative.md) | The entered instalment is authoritative for loan term |  | Accepted |
| [0009](0009-ad-hoc-signing.md) | Ad-hoc code signing |  | Accepted |
| [0010](0010-excel-export-rounded.md) | Excel export writes rounded values |  | Accepted · amended by 0145 |
| [0013](0013-ci-runners.md) | CI runners: Linux for checks, macOS only for the bundle |  | Accepted · amended by 0151 |
| [0014](0014-rust-transaction-command.md) | Multi-step writes in a Rust transaction command |  | Accepted |
| [0015](0015-excel-library.md) | Keep exceljs with dependency overrides |  | Accepted |
| [0016](0016-first-run-seed.md) | Seed the sample portfolio only on first run |  | Accepted · amended by 0081, 0112 |
| [0017](0017-reject-invalid-loan-inputs.md) | Reject invalid loan inputs everywhere |  | Accepted · amended by 0135, 0264 |
| [0019](0019-projection-start-asof.md) | Projection start and the As-of lens |  | Accepted · amended by 0150 |
| [0020](0020-no-instalment-rounding.md) | No instalment rounding |  | Accepted |
| [0021](0021-schedule-calendar.md) | Schedule calendar: base-date grid, loan due dates |  | Accepted · amended by 0129, 0130 |
| [0022](0022-year-labelling.md) | Year labelling: projection year and calendar year |  | Accepted |
| [0023](0023-cpi-deflator.md) | Real terms use a cumulative CPI index |  | Accepted |
| [0024](0024-draw-timing.md) | Draw re-amortization timing |  | Accepted · amended by 0120 |
| [0025](0025-branded-types.md) | Branded IsoDate and Rate types in the engine API |  | Accepted · amended by 0074 |
| [0026](0026-mutation-testing.md) | Mutation testing on the engine, nightly |  | Accepted |
| [0027](0027-one-active-block.md) | One active mortgage block per property |  | Accepted · amended by 0130, 0176 |
| [0028](0028-rate-shock-window.md) | Rate-shock window starts at each loan's fixation end |  | Accepted · amended by 0162 |
| [0029](0029-contract-maturity-date.md) | Optional contract maturity date as a consistency check |  | Accepted |
| [0030](0030-expired-fixation.md) | Expired fixation without a successor block |  | Accepted · amended by 0129, 0162 |
| [0031](0031-dev-loan-instalment.md) | Development-loan instalment derived from the term |  | Accepted |
| [0032](0032-value-reanchor.md) | Value re-anchor granularity |  | Accepted · amended by 0181 |
| [0033](0033-loan-first-grid-month.md) | Loan starting in the first grid month after baseDate |  | Accepted |
| [0034](0034-cagr-null.md) | CAGR is null when starting equity is not positive |  | Accepted · amended by 0126 |
| [0035](0035-dscr-cap.md) | DSCR display cap |  | Accepted |
| [0036](0036-validation-error-list.md) | The engine's typed validation error list |  | Accepted |
| [0037](0037-data-integrity-codes.md) | Data-integrity validation codes raise |  | Accepted |
| [0038](0038-range-codes.md) | Assumption and scenario range codes |  | Accepted · amended by 0128 |
| [0039](0039-golden-master.md) | Keep the engine golden-master test |  | Accepted · amended by 0081, 0174 |
| [0048](0048-runtime-validation.md) | Hand-rolled runtime validation |  | Accepted |
| [0049](0049-czech-excel-csv.md) | Czech-Excel CSV files are rejected precisely |  | Accepted |
| [0052](0052-restore-safety-backup.md) | Restore safety backup |  | Accepted · amended by 0123, 0175 |
| [0053](0053-import-limits.md) | Import and restore size limits |  | Accepted |
| [0057](0057-ux-capture-tool.md) | Permanent UX capture tool |  | Accepted · amended by 0157 |
| [0058](0058-remove-currency-tab.md) | Remove the Currency tab; CZK is locked |  | Accepted |
| [0063](0063-hardened-runtime-apple-silicon.md) | Hardened runtime, Apple Silicon only, macOS 13+ |  | Accepted |
| [0064](0064-file-io-in-rust.md) | File IO in Rust commands |  | Accepted · amended by 0270 |
| [0066](0066-performance-budgets.md) | Performance budgets and measurement |  | Accepted · amended by 0233 |
| [0070](0070-decision-records.md) | Decisions are recorded as ADRs |  | Accepted · amended by 0081, 0152 |
| [0071](0071-property-form-fixes.md) | Property form: visible garage checkbox, extras saved on add, active flag kept on edit |  | Accepted |
| [0073](0073-scenario-compare-budget.md) | Scenario-compare budget and nightly bench assertion |  | Accepted · amended by 0172 |
| [0074](0074-type-safety-pass.md) | Type-safety pass: Money brand, typed form values, strict index and optional access |  | Accepted |
| [0075](0075-input-rejection-gaps.md) | Input-rejection gaps: negative cost defaults, as-of, horizon, whole-number bounds |  | Accepted · amended by 0086, 0236, 0259 |
| [0076](0076-csv-int-bounds-and-app-name.md) | CSV whole-number bounds and one app name |  | Accepted · amended by 0259 |
| [0077](0077-ux-a11y-round-b-forms.md) | UX and accessibility round B: forms and dialogs |  | Accepted |
| [0078](0078-ux-a11y-round-b-charts-menu-axe.md) | UX and accessibility round B: chart tables, menu language, axe in CI |  | Accepted · amended by 0158 |
| [0079](0079-engine-edge-cases.md) | Engine edge cases: month-end growth, handover tranches, shock history, late draws, IRR |  | Accepted · amended by 0129 |
| [0080](0080-close-out.md) | Close-out before 1.3.0: lease steps and gaps, real-terms month count, review leftovers |  | Accepted |
| [0081](0081-public-release.md) | Public release: fictional sample portfolio, own regression baseline, archive retired |  | Accepted · amended by 0174 |
| [0082](0082-about-feedback-via-issues.md) | About dialog points to GitHub issues instead of an e-mail address |  | Accepted |
| [0084](0084-horizon-dependent-labels.md) | Horizon-dependent labels name the configured horizon |  | Accepted |
| [0085](0085-properties-long-names.md) | Properties list keeps its risk columns in view |  | Accepted · amended by 0158, 0199, 0205 |
| [0086](0086-restore-int-bounds.md) | Backup restore applies the whole-number bounds |  | Accepted · amended by 0148, 0245 |
| [0087](0087-real-lens-multiple-cumulative-cf.md) | Real lens: real net-worth multiple and cumulative cash flow |  | Accepted · amended by 0126 |
| [0088](0088-asof-basis-labels.md) | As-of labels name their basis |  | Accepted · amended by 0150, 0198, 0200 |
| [0089](0089-compare-owner-loss.md) | Scenario compare shows the owner's loss |  | Accepted · amended by 0186 |
| [0090](0090-scenario-wording.md) | Scenarios wording: shock units, projection start, compare limit, lens |  | Accepted · amended by 0178 |
| [0091](0091-guide-about-wording.md) | Guide and About wording matches the model |  | Accepted · amended by 0183 |
| [0092](0092-in-app-docs-pointer.md) | Guide and About point to the limitations and data-safety docs |  | Accepted |
| [0093](0093-scenario-add-flow.md) | Scenario add flow: no duplicate presets, new scenarios join the compare |  | Accepted · amended by 0191 |
| [0094](0094-sample-portfolio-clear.md) | Label the sample portfolio and clear it in one step |  | Accepted · amended by 0127, 0154, 0155, 0248 |
| [0095](0095-assumptions-save-row.md) | Assumptions: sticky Save row, unsaved state and error summary |  | Accepted · amended by 0221, 0248 |
| [0097](0097-compare-delta-view.md) | Scenario compare: Values / Δ vs Base view |  | Accepted · amended by 0178 |
| [0098](0098-mortgage-loan-type.md) | Mortgage form: Standard vs Development switch and successor note |  | Accepted · amended by 0167, 0243 |
| [0099](0099-close-previous-open-record.md) | Offer to close the previous open-ended valuation or lease |  | Accepted · amended by 0144, 0163, 0184, 0227 |
| [0100](0100-rate-shock-reach.md) | Scenarios: show which loans a rate shock hits |  | Accepted · amended by 0162 |
| [0101](0101-scenario-session-state.md) | Scenarios: keep the compare state for the session; crash timing is a setting |  | Accepted · amended by 0250 |
| [0102](0102-scenario-form-groups.md) | Scenario form: group levels, shocks and crash; no per-property override |  | Accepted · amended by 0190 |
| [0103](0103-financing-exposure.md) | Financing exposure and upcoming events |  | Accepted · amended by 0117, 0124, 0162, 0176, 0204 |
| [0104](0104-combined-stress-presets.md) | Scenarios: combined stress presets |  | Accepted · amended by 0250 |
| [0105](0105-one-product-name-and-format-note.md) | One product name on every surface; language does not change formats |  | Accepted |
| [0106](0106-collapsible-stress-presets.md) | Scenarios: collapsible stress presets |  | Accepted · amended by 0214, 0220 |
| [0108](0108-scenario-compare-xlsx-export.md) | Scenario compare: export to Excel |  | Accepted · amended by 0159, 0190 |
| [0110](0110-backup-recency-indicator.md) | Backup recency indicator |  | Accepted · amended by 0149, 0178 |
| [0111](0111-table-context-line.md) | Table context line and a visible export label |  | Accepted · amended by 0150, 0159 |
| [0112](0112-load-sample-on-demand.md) | Load the sample portfolio on demand |  | Accepted |
| [0113](0113-csv-boolean-message.md) | CSV boolean error lists every accepted value |  | Accepted |
| [0114](0114-a11y-skip-link-charts.md) | Accessibility round: skip link, named charts, legible axes |  | Accepted |
| [0115](0115-sample-panel-hint.md) | Sample panel hint does not say how the sample arrived |  | Accepted |
| [0117](0117-property-loan-outlook.md) | Property loan outlook: each block's reset and the remaining term |  | Accepted · amended by 0224 |
| [0119](0119-acquisition-funding.md) | Acquisition funding record |  | Accepted · amended by 0124, 0166, 0168, 0209, 0234 |
| [0121](0121-first-positive-cash-flow-strict.md) | The first cash-flow-positive year is strictly positive |  | Accepted |
| [0123](0123-scenario-rules-every-entry-point.md) | Scenario overrides meet the engine rules; restore needs them readable |  | Accepted · amended by 0128, 0231 |
| [0124](0124-pre-purchase-debt-service.md) | Debt service before a future purchase is owner cash |  | Accepted · amended by 0165 |
| [0125](0125-committed-write-reload-failure.md) | A committed write whose reload fails is not a failure |  | Accepted · amended by 0228 |
| [0126](0126-degenerate-kpis.md) | Degenerate KPIs: no growth base, debt-free from, no-debt badge |  | Accepted |
| [0127](0127-opaque-property-ids-sample-match.md) | Random property ids; the sample is matched by id and name |  | Accepted · amended by 0191, 0229 |
| [0128](0128-assumption-bounds.md) | Assumption bounds: reset rate, growth floor, shocked levels |  | Accepted · amended by 0191 |
| [0131](0131-lossless-money-draft.md) | A form drafts a stored amount or rate at full precision |  | Accepted · amended by 0287 |
| [0132](0132-reload-export-write-order.md) | The banner Reload and the backup export follow the write order |  | Accepted · amended by 0228 |
| [0133](0133-ltv-yield-zero-value.md) | LTV and yields with no value: "n/a", not 0 % |  | Accepted |
| [0134](0134-acquisition-cash-gaps.md) | Acquisition cash gaps: an owned property's later first loan, principal repaid before baseDate |  | Accepted · amended by 0166 |
| [0135](0135-whole-year-loan-term.md) | A loan term must be whole years |  | Accepted |
| [0138](0138-refinance-handover-edge-cases.md) | Refinance handover edge cases |  | Accepted · amended by 0226 |
| [0140](0140-one-form-parser.md) | One form parser and one message set; a thousands-shaped amount is refused |  | Accepted |
| [0141](0141-form-errors-stay-in-form.md) | A form's input errors stay in the form |  | Accepted · amended by 0248, 0261, 0262 |
| [0142](0142-row-switch-guard-busy-dialog.md) | A row switch asks before it drops typed edits; a busy dialog cannot be closed |  | Accepted · amended by 0262 |
| [0143](0143-one-confirm-row.md) | Confirm rows name the record, take focus and stay open on failure |  | Accepted · amended by 0173, 0248 |
| [0144](0144-small-user-visible-corrections.md) | "End previous" only for open-ended records; the interest-saved label names its window |  | Accepted · amended by 0163, 0227 |
| [0145](0145-xlsx-finite-and-text-format.md) | Excel cells: an empty cell for a non-finite number, the Text format instead of an apostrophe |  | Accepted |
| [0146](0146-app-shell-survives-page-errors.md) | App shell: the sidebar survives page errors; navigation resets the error and moves focus |  | Accepted · amended by 0254, 0263 |
| [0149](0149-calendar-days.md) | Calendar days: the local day on every screen, one day module, a 1900 floor for new dates |  | Accepted · amended by 0232 |
| [0150](0150-one-asof-resolver.md) | One as-of resolver: the date shown is the date computed, on every page |  | Accepted · amended by 0156, 0180 |
| [0151](0151-ci-gates-after-going-public.md) | CI gates after going public |  | Accepted · amended by 0239, 0249 |
| [0153](0153-honest-startup-failures.md) | Startup failures say what changed and offer a step that works |  | Accepted · amended by 0154, 0175, 0228, 0230, 0231 |
| [0154](0154-one-outcome-path.md) | One outcome path: notices that follow the owner, one toast |  | Accepted · partly superseded by 0290 · amended by 0189, 0228, 0229 |
| [0157](0157-accessibility-batch.md) | Keyboard and screen-reader batch: dropdown, dialog stack, headings, tabs, contrast |  | Accepted · amended by 0173, 0221 |
| [0159](0159-excel-exports-carry-their-context.md) | Excel exports carry their context and open readable |  | Accepted · amended by 0211 |
| [0160](0160-csv-import-and-stored-loan-events.md) | CSV import explains how it meets stored loan events |  | Accepted · partly superseded by 0290 · amended by 0229 |
| [0162](0162-floating-block-rate.md) | A floating (0-year) block keeps its entered rate up to baseDate |  | Accepted · amended by 0235 |
| [0164](0164-amortization-due-date.md) | Amortization rows show the payment due date |  | Accepted |
| [0165](0165-future-purchases.md) | Future purchases: acquired value, holding costs from the base date, pending debt |  | Accepted · amended by 0166, 0194 |
| [0166](0166-development-committed-debt.md) | Development loans: completed value and committed debt during construction |  | Accepted · amended by 0168, 0169, 0170 |
| [0167](0167-drawdown-schedule.md) | Development loans: drawdown schedule editor and drawn/undrawn read-back |  | Accepted |
| [0168](0168-development-loan-is-the-acquisition-loan.md) | A development loan is the acquisition loan, whatever its start |  | Accepted |
| [0169](0169-development-drawn-debt-display.md) | Development loans: show the drawn debt, and the value less the undrawn tranches |  | Accepted · amended by 0170, 0205, 0215 |
| [0170](0170-equity-change-drawn-debt.md) | Equity-change chart: a development loan's value and debt follow its draws |  | Accepted |
| [0172](0172-recast-prepayment-bench-budgets.md) | Recast and prepayment bench budgets, a same-run ratio, a checked factor |  | Accepted |
| [0173](0173-record-panel-races-confirm-focus.md) | Record panel races and confirm-row focus |  | Accepted · amended by 0253 |
| [0174](0174-golden-master-loan-events-regression-layers.md) | Golden master covers loan events; three named regression layers |  | Accepted · amended by 0177 |
| [0175](0175-verified-file-writes-error-codes-backup-folder.md) | File writes verify before replace; error-log codes; backup folder button |  | Accepted · amended by 0193, 0229, 0271 |
| [0176](0176-refinance-cash-successor-principal-event-order.md) | Refinance cash counts the successor's principal; same-day events in portfolio order |  | Accepted |
| [0177](0177-remove-unused-engine-output-fields.md) | Removing an unused engine output field: proof that no number moved |  | Accepted |
| [0178](0178-display-follows-rounded-value.md) | Signs, colours and optional columns follow the displayed value |  | Accepted |
| [0182](0182-management-on-collected-rent.md) | Management is charged on collected rent |  | Accepted |
| [0183](0183-selling-costs-in-irr-terminal.md) | Selling costs lower the levered IRR's terminal value |  | Accepted |
| [0184](0184-data-layer-write-guards.md) | Data-layer write guards |  | Accepted |
| [0185](0185-csv-missing-columns-and-preview-clarity.md) | CSV missing columns and preview clarity |  | Accepted · partly superseded by 0290 · amended by 0229 |
| [0186](0186-compare-net-worth-excludes-cash.md) | Scenario compare says net worth excludes cash |  | Accepted |
| [0187](0187-cs-ru-translation-fixes.md) | Czech and Russian translation fixes |  | Accepted · amended by 0250 |
| [0188](0188-retire-currency-key-cleanup-one-hover-dot.md) | Retire the old currency-key cleanup; one hover dot for every line chart |  | Accepted |
| [0189](0189-outcome-regions-pending-purchase-a11y.md) | Outcome banners announce once; a pending purchase reads clearly |  | Accepted · amended by 0194, 0205 |
| [0190](0190-compare-names-own-rate-properties.md) | Scenario compare names the properties a level does not reach |  | Accepted |
| [0191](0191-state-fixes-preset-match.md) | Projections portfolio choice, stale scenario list, presets matched by settings |  | Accepted · amended by 0228 |
| [0192](0192-startup-waits-for-fonts.md) | Start-up waits for the bundled fonts |  | Accepted |
| [0193](0193-save-errors-panic-marker.md) | Save errors without English; a cut panic message is marked |  | Accepted |
| [0194](0194-banners-once-purchases-column.md) | Kept app banners announce once; a Purchases column in the projections |  | Accepted · amended by 0228 |
| [0196](0196-sqlite-3-54-patched-sqlx-sqlite.md) | Bundled SQLite 3.54 through a vendored sqlx-sqlite patch (RUSTSEC-2026-0459) |  | Accepted |
| [0197](0197-select-trigger-name-includes-value.md) | A single-select dropdown's accessible name includes the value it shows |  | Accepted |
| [0199](0199-icon-only-row-actions.md) | Row actions: one icon-only style on every list |  | Accepted · amended by 0207 |
| [0200](0200-dashboard-kpi-strip.md) | Dashboard: one compact KPI strip |  | Accepted · amended by 0208, 0215, 0222 |
| [0201](0201-button-roles.md) | Buttons: one rule per role |  | Accepted · amended by 0290 |
| [0202](0202-dashboard-hierarchy.md) | Dashboard: the projection first, small multiples after |  | Accepted · amended by 0206, 0218 |
| [0204](0204-financing-timeline.md) | Financing & upcoming: headline figures and a fixation timeline |  | Accepted |
| [0207](0207-holding-costs-read-view.md) | Holding costs: a read view with Edit, like the other records |  | Accepted · amended by 0246 |
| [0208](0208-key-figures-grouped.md) | Dashboard key figures: only what the tiles do not show, in three groups |  | Accepted |
| [0209](0209-acquisition-empty-state.md) | Acquisition funding: a compact line while nothing is recorded |  | Accepted |
| [0210](0210-chart-reset-markers.md) | Fixation ends marked on the 30-year value chart |  | Accepted |
| [0212](0212-import-file-rows.md) | Import: one list of file types |  | Accepted · amended by 0225 |
| [0214](0214-panel-help-text.md) | Panel headers hold context; explanations become help text |  | Accepted · amended by 0217 |
| [0217](0217-info-tip.md) | Definitions behind an info icon; instructions stay visible |  | Accepted · amended by 0220 |
| [0219](0219-left-bar-groups.md) | Left bar: the pages on top, the tools above the footer |  | Accepted |
| [0220](0220-scenarios-one-panel.md) | Scenarios: the presets fold into the Scenarios panel |  | Accepted |
| [0221](0221-settings-top-bar.md) | Settings: tabs and Save in the top bar |  | Accepted |
| [0226](0226-refuse-late-tranche-quick-refinance.md) | Refuse a last-months tranche and two refinancings in one month |  | Accepted · amended by 0258 |
| [0227](0227-valuation-ends-previous-without-asking.md) | Adding a valuation ends the previous open-ended one without asking |  | Accepted |
| [0228](0228-read-back-failure-stops.md) | A save whose read-back fails stops on the error screen |  | Accepted · amended by 0255 |
| [0229](0229-import-writes-plan-at-click.md) | A CSV import writes the plan built at the click |  | Accepted · partly superseded by 0290 |
| [0230](0230-schema-starts-at-version-8.md) | The database schema starts at version 8 |  | Accepted |
| [0231](0231-unreadable-scenario-invalid.md) | An unreadable scenario row is invalid data like any other |  | Accepted |
| [0232](0232-dates-before-1900-entry-only.md) | Dates before 1900 are refused at entry only |  | Accepted |
| [0233](0233-release-timing-on-request.md) | The release build measures timings only when asked |  | Accepted |
| [0234](0234-no-acquisition-cost-pct.md) | No engine-only acquisition cost percentage |  | Accepted |
| [0237](0237-property-names-nfc.md) | Property names are compared in one Unicode form |  | Accepted |
| [0241](0241-property-form-keeps-input.md) | Property form: the typed values stay after a failed save |  | Accepted |
| [0242](0242-projections-picker-choice-and-names.md) | Projections picker: the choice follows the list, and names are shown as stored |  | Accepted |
| [0243](0243-hidden-field-save-error.md) | Record form: a save error on a field it is not showing goes above the buttons |  | Accepted |
| [0244](0244-engine-reads-lib-rules.md) | The engine may read lib/rules.ts |  | Accepted |
| [0245](0245-store-refuses-added-out-of-range.md) | The store refuses a write that adds an out-of-range value |  | Accepted · amended by 0257 |
| [0246](0246-focus-after-failed-save.md) | A failed save puts focus back on the form's submit button |  | Accepted · amended by 0248 |
| [0247](0247-invalid-loan-start-skips-event-checks.md) | A loan with an invalid start date skips the event checks that need its start |  | Accepted |
| [0248](0248-focus-after-busy-actions.md) | After a busy action, focus returns to its button; a failed confirm focuses Cancel |  | Accepted |
| [0250](0250-wording-limits-flags-crash-labels.md) | Translated garage flag; limit and crash-label texts in names and alerts |  | Accepted |
| [0251](0251-one-error-per-non-finite-field.md) | Validation: one error per non-finite field |  | Accepted |
| [0252](0252-missing-assumptions-startup-error.md) | A missing assumptions row stops startup |  | Accepted |
| [0253](0253-row-actions-disabled-while-writing.md) | Row actions are disabled while a write runs |  | Accepted |
| [0254](0254-unknown-property-reported-once.md) | An unknown property is reported once, by the import plan |  | Accepted |
| [0255](0255-name-refused-queued-writes.md) | The read-back error screen names the queued writes it refused |  | Accepted |
| [0257](0257-shock-years-merged-rows-range-checked.md) | Shock years and merged CSV rows are range-checked at the write |  | Accepted · amended by 0259 |
| [0258](0258-leftover-block-hint.md) | The invalid-data notice points to a leftover mortgage block |  | Accepted |
| [0259](0259-one-range-message.md) | One range message for forms, CSV import and restore |  | Accepted |
| [0260](0260-one-visually-hidden-rule.md) | One visually-hidden rule |  | Accepted |
| [0261](0261-failed-edit-shown-once.md) | A failed edit is shown once, where it was started |  | Accepted |
| [0262](0262-form-message-clears-on-edit-dialogs-guarded.md) | The form-level message clears on the next edit; a dirty dialog is known to the leave guard |  | Accepted |
| [0263](0263-chrome-stays-mounted.md) | The app's chrome stays mounted across pages |  | Accepted |
| [0265](0265-property-detail-invalid-hides-lens.md) | Property detail with invalid data hides the Nominal/Real switch |  | Accepted |
| [0266](0266-one-text-button-class.md) | One text-button class: `.link-btn` becomes `.link-button.underlined` |  | Accepted |
| [0267](0267-one-banner-box.md) | One banner box with three tones: `.error-banner` becomes `.banner.error` |  | Accepted |
| [0268](0268-one-chip-shape.md) | One chip shape; the findings count looks the same in the title and in the Data check |  | Accepted |
| [0269](0269-requests-travel-with-the-visit.md) | A page's one-shot request travels with the navigation and ends with the visit |  | Accepted |
| [0270](0270-error-codes-from-rust.md) | Rust sends an error code with its text; TypeScript matches on the code |  | Accepted |
| [0271](0271-backup-errors-translated-by-code.md) | A backup failure from Rust is shown in the user's language, chosen by its code |  | Accepted |
| [0287](0287-czech-form-drafts.md) | A form drafts a stored amount or rate in Czech notation |  | Accepted (owner-delegated, night run 2026-12-20; owner review pending) |

### Superseded records

<details>
<summary>17 superseded records</summary>

| ADR | Title | Topic | Status |
| --- | --- | --- | --- |
| [0005](0005-ux-audit-quick-wins.md) | UX: audit plus quick wins |  | Superseded by 0081 |
| [0007](0007-single-master-plan.md) | One master plan document |  | Superseded by 0081 |
| [0011](0011-private-repo-real-seed.md) | Private repository with the real seed |  | Superseded by 0081 |
| [0012](0012-no-dev-database.md) | No separate development database |  | Superseded by 0081 |
| [0018](0018-plan-reordering.md) | Re-order the plan for a data-safety hotfix |  | Superseded by 0081 |
| [0096](0096-csv-import-preview.md) | CSV import preview: adds and updates before importing |  | Superseded by 0290 · amended by 0154, 0160, 0185, 0229, 0240 |
| [0107](0107-property-section-nav.md) | Property detail: section navigation and a collapsed amortization schedule |  | Superseded by 0274 · amended by 0155, 0158, 0203, 0213, 0215, 0223, 0224 |
| [0109](0109-loan-prepayments-and-recasts.md) | Loan prepayments and recasts |  | Superseded by 0273 · amended by 0116, 0120, 0129, 0136, 0137, 0161, 0179, 0235 |
| [0118](0118-data-check.md) | Data check: stale, defaulted and missing inputs |  | Superseded by 0275 · amended by 0122, 0155, 0163, 0181, 0206, 0223, 0264 |
| [0120](0120-tranche-on-recast-payment.md) | A tranche on an instalment recast's payment |  | Superseded by 0273 · amended by 0137, 0179 |
| [0136](0136-shorten-term-agreed-instalment.md) | Shorten term keeps the instalment the next payment pays |  | Superseded by 0273 · amended by 0179 |
| [0137](0137-agreed-instalment-pays-interest.md) | Payment q pays at least its interest |  | Superseded by 0273 · amended by 0179 |
| [0139](0139-last-tranche-cap.md) | A projection tranche lands no later than payment term−1 |  | Superseded by 0226 |
| [0179](0179-shorten-term-next-payment-rate.md) | Shorten term keeps the next payment's instalment at the next payment's rate |  | Superseded by 0273 |
| [0206](0206-data-check-grouped.md) | Dashboard Data check: last, summary first, findings grouped by problem |  | Superseded by 0275 · amended by 0218, 0223 |
| [0213](0213-guide-section-nav.md) | Guide: section navigation |  | Superseded by 0274 · amended by 0225 |
| [0240](0240-import-preview-cleared-on-change.md) | Import: the preview is cleared on every change |  | Superseded by 0290 |

</details>

<!-- prettier-ignore-end -->
