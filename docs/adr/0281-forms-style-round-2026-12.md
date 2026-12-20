# 0281. Forms style round, 2026-12

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-21
- Source: issue #771 (unit U1 of the 2026-12 design review, tracking #744; findings G17, G20,
  G21). Decided by the orchestrator of the 2026-12-20 night run under the owner's delegation.
- Related: [0272](0272-current-rule-likelihood-ui-rounds.md) (a UI round shares one record
  with numbered items), [0001](0001-behaviour-change-gate.md) (item 3 removes the 920 px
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
   caps its control: money 220 px; percent, whole number and size 140 px; date 180 px. The
   two-column grid stays and the label keeps the column; only the control stops
   stretching. Text fields (name, address, type, note) keep the full column. The mapping
   from kind to cap is `fieldWidth` in `src/ui/model/fieldWidth.ts`.

## Consequences

- At the 900 px minimum window the Add property dialog and the Assumptions tab show two
  columns of fields instead of one; the Dashboard and Property detail charts stay one per
  row there (their containers are under 640 px).
- The scenario list's checkboxes and every other native control turn petrol; in dark a
  checkbox is dark with a visible border.
- A long placeholder in a capped field can be cut at the control's edge; the placeholders
  today ("default", "unknown", "inherit", "none" and their cs/ru texts) fit or lose at most
  a letter's width in Russian.
- Tests: `src/ui/styles/__tests__/formsRound.test.ts` (no 920 px rule, the theme
  declarations, the select, the container rule, the caps) and
  `src/ui/components/__tests__/FieldWidth.test.tsx` (which fields carry which cap).
