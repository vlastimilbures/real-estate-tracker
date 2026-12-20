# 0281. Forms style round, 2026-12

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-21
- Source: issue #771 (unit U1 of the 2026-12 design review, tracking #744; findings G17, G20,
  G21); items 5–11 from issue #774 (unit U3; findings G18, G19, G22, G23, and the clipped
  Change select found in the review of the first items). Decided by the orchestrator of the 2026-12-20 night run under the owner's delegation.
- Related: [0272](0272-current-rule-likelihood-ui-rounds.md) (a UI round shares one record
  with numbered items), [0201](0201-button-roles.md) (button roles, item 11),
  [0260](0260-one-visually-hidden-rule.md) (the visually hidden block item 6 copies), [0001](0001-behaviour-change-gate.md) (item 3 removes the 920 px
  window rule that stayed only because removing it needed a record),
  [0218](0218-dashboard-pill-and-chart-grid.md) (the Dashboard's chart-pair container rule
  that item 3 extends to Property detail)
- Topic: UI: forms
- Trigger: n/a (styling round; adds no handling)
- Likelihood: n/a (adds no handling)

## Context

The 2026-12 design review captured the forms in light and dark at 1280 × 800 and found:

- **G17.** The native select keeps the system chevron and stands 2 px taller than the inputs
  beside it (the loan's prepayment and recast rows). Checkboxes outside `.checkbox-label`
  (the scenario list) are macOS blue in a petrol app, and in dark a checkbox is a white box
  on a dark form: no `color-scheme` is set anywhere.
- **G20.** Form and chart grids go to one column from a window rule
  (`@media (max-width: 920px)`), not from their own width, so the 640 px Add property dialog
  shows eleven fields in one column at the minimum window while it has room for two.
- **G21.** In the two-column grid a two-digit percentage gets a 455 px input.

The record editors were captured with the same method (U3):

- **G19.** An inline edit form opens under the whole table and the edited row looks like
  every other row, so with two or three valuations it is not clear which one is open.
- **G18.** "Date / Amount / Effect / Fee" is printed above every prepayment row; the two
  lists sit in bordered fieldsets used nowhere else; the instalment helper reads "Calc" in
  English. At the 900 px minimum window the recast row's Change select cuts its text
  ("New maturity da…", Russian "Новая дата пога…").
- **G22.** The Assumptions error summary is a screen below the top bar's Save.
- **G23.** "Clear sample and start my own" is a small button under two normal ones in
  Settings ▸ Backup & Restore; the holding-costs form says "Save holding costs" where
  every other record editor says "Save changes".

These change no rule, limit, stored data or export, so they share this record (ADR 0272).

## Decision

1. **Native controls follow the theme.** `tokens.css` sets `color-scheme: light` and
   `accent-color: var(--accent)` on `:root`, and `color-scheme: dark` in the dark theme.
   Every checkbox, scrollbar and native popup takes the petrol accent and the theme's
   scheme.
2. **The select is drawn like the inputs.** `.field select` drops the native look
   (`appearance: none`), keeps the inputs' font, padding, border and radius, leaves 32 px on
   the right, and shows one chevron at `right 10px center`. The chevron is an inline SVG
   data URI held in a token per theme (`--select-chevron`), stroked in that theme's
   `--ink-soft` value (`#6b6862` light, `#a8a49b` dark), because a data URI cannot read a
   CSS variable.
3. **Grids follow their own width.** Both `@media (max-width: 920px)` rules (form grid and
   chart grid) are removed. A `.form-grid` is its own inline-size container and its fields
   span the row below 480 px of its width, so it shows one column there and two above.
   Property detail's two charts sit in a `.chart-grid-wrap` as a `.chart-grid.pairs`, the
   Dashboard's rule: one per row below a 640 px container. The breakpoint table in
   `layout.css` lists the new container rule and drops the window rules.
4. **Numeric controls are capped by field kind.** A field's `data-width` (from its kind)
   caps its control: money 220 px; percent, whole number and size 160 px; date 180 px. The
   two-column grid stays and the label keeps the column; only the control stops
   stretching. Text fields (name, address, type, note) keep the full column. The mapping
   from kind to cap is `fieldWidth` in `src/ui/model/fieldWidth.ts`.

5. **The edited row is marked.** While a record's edit form is open, its table row has
   the `is-editing` class (`--accent-wash` background, a 2 px `--accent` inset edge on its
   first and last cells, so a table scrolled sideways at a narrow window still shows one
   edge; the wash alone looks like a milestone row) and `aria-current="true"`. While
   adding, no row is marked and a small heading (`h3.panel-subhead`) above the form
   repeats the Add button's text (`propertyDetail.addValuation`, `addLease`,
   `addMortgage`).
6. **One label row per loan event list.** Rows after the first are `follow` rows. In a
   list at least 640 px wide (`.event-rows-wrap`, a named inline-size container), a
   follow row's labels are visually hidden with the `.sr-only` block (ADR 0260), still
   `<label for>` their controls, and the prepayment rows line up in a grid under the
   first row's labels. A recast row whose change differs from the first row's keeps its
   value label in view (`own-label`), since the column's label names the other kind.
   Narrower (the 900 px minimum window), rows wrap as before and keep their labels. The
   list's bordered box becomes the hairline section heading of the scenario form's
   groups: the fieldset is a `.form-group`, now one rule in `forms.css` shared by both
   forms; `<fieldset>` and `<legend>` stay.
7. **A loan event select fits its longest option.** The recast row's Change and the
   prepayment row's Effect fields carry `data-width="fit"`: the select is at least its
   longest option wide (`min-width: max-content`). A recast row is a grid whose Change
   column is `auto`, so the date and value share the rest; it fits one line at the
   minimum window in en, cs and ru.
8. **"Calc" becomes "Calculate"** in English (`propertyDetail.calc`), the instalment
   button's accessible name; Czech and Russian already use a full word. Its title and
   disabled explanation stay.
9. **Holding costs saves with "Save changes"** (`common.saveChanges`), the submit's
   accessible name, like every other record editor; `propertyDetail.saveHoldingCosts` is
   removed from the three dictionaries.
10. **The Assumptions error summary leads the form**, above the first panel, so it is in
    view under the top bar's Save. Focus still moves to it on a failed save (it keeps
    clear of the sticky top bar) and its links still focus the fields.
11. **One button size per slot** (ADR 0201): normal in panel bodies, `sm` in panel heads,
    row lists and table rows. Clear sample (`sample.clearAction`) in Settings ▸ Backup &
    Restore becomes a normal button; the sample banner's stays small.

## Consequences

- At the 900 px minimum window the Add property dialog and the Assumptions tab show two
  columns of fields instead of one; the Dashboard and Property detail charts stay one per
  row there (their containers are under 640 px).
- The scenario list's checkboxes and every other native control turn petrol; in dark a
  checkbox is dark with a visible border.
- No current placeholder is cut in en, cs or ru: the 160 px cap fits the longest, the
  Russian "по умолчанию" in a percent or years field with its suffix (ADR 0158: layout
  must not depend on string length).
- Tests: `src/ui/styles/__tests__/formsRound.test.ts` (no 920 px rule, the theme
  declarations, the select, the container rule, the caps) and
  `src/ui/components/__tests__/FieldWidth.test.tsx` (which fields carry which cap).
- Items 5–11: in an open record editor the edited row is washed with a petrol edge. At
  1280 × 800 the loan's prepayment and recast lists show "Date / Amount / Effect / Fee"
  once; at the minimum window their rows wrap and keep their labels, and the Change
  select shows "New maturity date" (Russian "Новая дата погашения") whole. Screen readers
  hear the edited row as current and every event-row control by its label, as before.
- Tests: `src/ui/pages/__tests__/EntityPanel.test.tsx` (the mark, the add heading),
  `MortgageFormRows.test.tsx` (follow rows, labels kept), `FieldWidth.test.tsx` (the fit
  selects), `formsRound.test.ts` and `visuallyHidden.test.ts` (the CSS),
  `AssumptionsSave.test.tsx` (summary order and focus), `HoldingCostsPanel.test.tsx`,
  `ButtonRoles.test.tsx` (sizes per slot) and `mortgageForm.test.ts` ("Calculate"); the
  capture's `28-property-mortgage-events` asserts the mark, the label row and that the
  fit selects show their longest option, and is a Czech and Russian layout screen
  (ADR 0158).
