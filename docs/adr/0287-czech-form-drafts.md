# 0287. A form drafts a stored amount or rate in Czech notation

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-20
- Source: issue #769 (2026-12 design review, unit U10, finding G16; tracking #744)
- Amends: [0131](0131-lossless-money-draft.md) (the draft's notation; losslessness stays)
- Related: [0140](0140-one-form-parser.md) (a thousands-shaped amount is refused),
  [0180](0180-data-check-restore-asof-polish.md) §2 (`fmtNumber`), [0152](0152-wording-log-and-generated-index.md)
  (wording log)
- Trigger: every time a form opens on a stored amount or rate, or the mortgage form's Calc
  fills the instalment
- Likelihood: routine (every form open); the three-decimal case is practically never (the
  forms write whole crowns or two decimals; only an import or restore could store three)

## Context

ADR 0131 made a form's draft lossless with `Decimal.toFixed()`, so a form showed machine
notation: `3034500`, `21576.4`, `4.49`. Everywhere else the app prints Czech numbers
(`3 034 500 Kč`, `4,49 %`, CLAUDE.md §5), and the error hint beside a field asked for
`4,5` while the field showed `4.5`. In an ungrouped field five million and five hundred
thousand differ by one digit, which is where a typing slip costs most. ADR 0131 requires the
draft to parse back to the stored value; it does not require machine notation. The parse
already reads `1 234 567,89`.

## Decision

1. `moneyDraft` and `percentDraft` (`src/ui/model/formParse.ts`) draft through `fmtNumber`:
   grouped thousands, a decimal comma, every stored decimal kept, never exponent form.
   `percentDraft` still multiplies by 100 first. A negative value (a growth override or a
   shock delta) drafts with a plain hyphen, which the parse reads; the display's minus sign
   `−` is not part of the parse and is not added to it.
2. A grouped amount with exactly three decimals (`1 000,005`) has the shape ADR 0140 refuses
   as a thousands separator. Such an amount drafts **ungrouped with a comma** (`1000,005`),
   which the parse reads as the amount. `THOUSANDS_SHAPE` is not relaxed.
3. An amount below 1000 with exactly three decimals (`999.005`) was already refused in
   either notation; that stays.
4. Scope: the draft a form shows when it opens, and the Calc fill of the instalment.
   Reformatting while the owner types, or on blur, is not part of this decision. Whole-number
   fields (years, horizon) and sizes keep their drafts.
5. Copy: the en scenario help texts `scenarios.shockHelp` and `scenarios.rateShockHelp`
   write their example with a decimal comma, like cs and ru (wording log, 2026-12-20).

## Consequences

- Opening a form and saving it untouched writes the same Decimal as before: a property test
  (`src/ui/model/__tests__/formDraft.property.test.ts`) checks that every amount the plain
  draft parsed, from 0 to 10²¹ with 0 to 8 decimals and either sign, and every generated
  ratio, parses back from the Czech draft exactly. The ADR 0131 round-trip tests stay.
- The unsaved-changes check compares a field with the draft it opened with, so opening a
  form still raises nothing.
- No engine, parity or golden change; no stored data changes.
