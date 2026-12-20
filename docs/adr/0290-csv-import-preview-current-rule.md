# 0290. CSV import preview, confirm and report: the current rule

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-21
- Source: issue #777 (2026-12 design review, unit U14, finding G24; tracking #744); review
  of PR #823 (ADR 0096 has five amenders, so this change restates its rule, ADR 0272 §1)
- Supersedes: [0096](0096-csv-import-preview.md),
  [0240](0240-import-preview-cleared-on-change.md)
- Supersedes in part: [0154](0154-one-outcome-path.md) (decision 3 as it applies to the
  import report), [0160](0160-csv-import-and-stored-loan-events.md) (decision 3 whole,
  with the overwrite button's text; decisions 2 and 4 as they say what the preview and the
  report show), [0185](0185-csv-missing-columns-and-preview-clarity.md) (decisions 4 and 5),
  [0229](0229-import-writes-plan-at-click.md) (decisions 1 and 2)
- Amends: [0201](0201-button-roles.md) §7 (Import's overwrite confirm: Cancel is ghost
  and comes first, the danger button is filled), [0283](0283-states-round-2026-12.md) item
  2 (Restore now takes the shared filled danger button; its hover is a token, not opacity)
- Related: [0143](0143-one-confirm-row.md) (§3 focus on Cancel; §5 said Import's confirm
  kept its own markup, which decision 6 below now sets), [0173](0173-record-panel-races-confirm-focus.md)
  (Escape cancels a confirm), [0203](0203-one-disclosure.md) (the summary's disclosures),
  [0212](0212-import-file-rows.md) (the file rows), [0248](0248-focus-after-busy-actions.md)
  (focus after an import), [0254](0254-unknown-property-reported-once.md) (an unknown
  property is a plan problem), [0127](0127-opaque-property-ids-sample-match.md) (new
  property ids), [0272](0272-current-rule-likelihood-ui-rounds.md) (why this record restates
  the rule; a UI round shares one record)
- Trigger: every CSV import; the overwrite confirm when a file changes a stored record or
  a new loan block stops saved loan events
- Likelihood: routine (every import shows the preview); plausible (a re-import of an
  edited file overwrites records, the only bulk overwrite in the app)

## Context

ADR 0096 introduced the import preview, the scoped Import button, the overwrite confirm
and the report. Five records amended it since: 0154 (the report is cleared when the data
is replaced), 0160 (stored loan events in the preview and the confirm), 0185 (preview
clarity), 0229 (the import writes the plan built at the click) and 0240 (the preview is
cleared on every change). The 2026-12 design review (G24) found that the preview read
like a debug dump: an update's changes were a bullet list of CSV keys with
`before → after`, and while the confirm was open a disabled Import button stayed above a
separate strip whose decisive button was the smallest on the page. Changing that is a
change to ADR 0096, which under ADR 0272 §1 is written as one record stating the whole
current rule. This is that record; decisions 4 to 6 carry the 2026-12 round's changes,
marked "(new)".

## Decision

1. **One plan.** A pure `planImport(batch, tables)` (`src/import/plan.ts`) matches every
   row by its natural key (a property by name; a valuation by `(property_name,
valid_from)`; a lease and a mortgage block by `(property_name, start_date)`), builds
   the write statements, runs the input-rule check and classifies each row. The preview
   and the import both use it.
2. **What counts as an update.** A row that matches a stored record is an **update** only
   when at least one column the CSV writes has a different value; a match with no
   difference is **unchanged**; a row with no match is an **add** (so renaming a property
   in the CSV is an add). Values are compared after normalisation: decimals by value
   (`4080000` = `4080000.00`), an empty cell equals a stored empty value. A blank that
   keeps the stored value (`contract_maturity_date`, the funding amounts, ADR 0119 §8) and
   a column the file does not hold (ADR 0185 §2) are not written, so they are never a
   change.
3. **When the preview is shown.** Once every chosen file is valid, the Import panel shows
   the preview above Import. Any change to the chosen files or to the stored data drops
   the shown preview at once, valid files or not: its summary, its problems table, the
   scoped label and the confirm go with it. Until the new preview is shown, Import is
   disabled with its plain label (`importPage.importSelected`), so a press cannot import
   a plan the page is not showing. While a new file is still being read, the old file and
   its preview stay.
4. **What the preview shows.**
   - One block per file, in the panel order: its title and the counts to add, update and
     leave unchanged; the added and updated records in disclosures (ADR 0203). The added
     list is open when an add has notes; the updated list is open in the preview.
   - Each record is named `Byt Javorova`, or `Byt Javorova · 01.06.2026` for a child row.
   - Under an added mortgage block: the saved prepayments and maturity changes it stops,
     in the property page's wording (which events, ADR 0160 decision 2), and the note
     `importPage.noEffectNote` when the schedule does not use the block (ADR 0160
     decision 4).
   - (new) The added records and their notes are lists without browser bullets, with an
     explicit list role (WebKit drops it from a list without bullets).
   - (new) Each updated record's changes are a table captioned with the record's name,
     with the column headers `importPage.colField`, `importPage.colCurrent` and
     `importPage.colNew`. Each row is headed by the field's label in the record form
     (`propertyForm.*`, `propertyDetail.field*`), followed by the CSV key in muted
     monospace; a column with no form label shows the key alone (`fieldLabel`). Each
     side is formatted for its column (money, rates, dates, the garage flag as yes / no);
     when both sides would read the same, both are shown more precisely (money with two
     decimals, rates with four), and as stored when even that reads the same
     (`changeValues`).
   - When the plan has problems (an invalid row, an unknown property, a broken input
     rule, a saved loan event the change breaks), they are shown in the "Import refused"
     table and Import is disabled.
   - When every record is unchanged, Import is disabled and the page says every record is
     already up to date; this is said only when the preview has at least one record. A
     file with no data rows has the neutral badge `importPage.noDataRows`.
5. **Import.** The button states the scope: "Import 4 records (3 new, 1 update)";
   unchanged rows are not counted. A plan with only adds that stop no saved loan events
   imports on the first press, with no confirm.
6. **The confirm (two steps).** When the plan updates stored records, or adds a mortgage
   block that stops saved loan events, the first press opens the confirm and nothing is
   written until it is answered.
   - (new) The confirm takes Import's place in one bar: Import is not on the page, not
     shown disabled. The bar holds the message(s) (`importPage.confirmOverwriteMsg`,
     `importPage.confirmReplaceMsg`), then Cancel (ghost) and one normal-size danger
     button, filled, the two kept together when the bar wraps. With updates the danger
     button names both counts (`importPage.confirmOverwrite(n, total)`: "Overwrite 1 and
     import 2 records"); with only replaced loan events it reads `importPage.confirmReplace`
     ("Import anyway").
   - (new) When the bar opens, focus moves to Cancel; the message(s) describe both
     buttons (`aria-describedby`). Cancel, or Escape while no import runs and no dialog
     is open (as ADR 0173 for `ConfirmRow`), closes the bar and puts focus back on Import.
   - The confirm closes on any change that clears the preview (decision 3).
7. **The import writes the plan built at the click.** Import builds the plan from the
   chosen files and the stored data at the click and writes it in one transaction, with
   no comparison to the previewed plan; an unchanged row is written too, with the same
   values. If that plan has problems, nothing is written and the page shows them as the
   preview does, with Import disabled. New property ids are made when the import is
   written. Focus after the outcome follows ADR 0248.
8. **The report.** After a successful import the files are cleared and the report lists,
   per file, the records added and updated (unchanged ones as a count), each name a link
   that opens its property, with the same notes (open) and the same changes tables. It
   is kept in the UI store until the next import, an app restart, or a replacement of the
   data (restore, Clear sample, Load sample), which clears it.
9. **Strings** are in en, cs and ru.

### Copy of the 2026-12 round (cs and ru drafts)

The new and changed texts are accessible names (the danger button, the column headers),
so they are recorded here rather than in the wording log (ADR 0152):

- `importPage.confirmOverwrite(n, total)`: en "Overwrite {n} and import {total} records",
  cs "Přepsat {n} a importovat {total} záznamy", ru "Перезаписать {n} и импортировать
  {total} записи", the noun by each language's plural helper for `total`. It replaces the
  old "Overwrite {n} existing records".
- `importPage.colCurrent` / `importPage.colNew`: en "Current" / "New", cs "Současná
  hodnota" / "Nová hodnota", ru "Текущее значение" / "Новое значение".

### ADR 0201 §7, for this confirm

ADR 0201 §7 keeps inline confirms in the danger-first order with a default Cancel. Import's
confirm now leads with a ghost Cancel and ends with the filled danger button;
`ConfirmRow` keeps its order and look.

### One filled danger button

`.btn.danger.filled` (`src/ui/components/controls.css`) is the one filled danger button:
`--negative` with `--on-accent` text, and, when enabled and hovered, the new token
`--negative-strong` (light and dark), so a disabled one keeps its dimmed look and the hover
contrast is tested (AA in both themes). Import's confirm and the restore confirm's Restore
now (ADR 0283 item 2, which used `opacity: 0.9` on hover) both use it; the restore
confirm's look changes only while hovered.

## Consequences

- ADR 0096 and ADR 0240 are superseded whole; the parts of 0154, 0160, 0185 and 0229
  restated here are superseded in part, and the rest of those records stands (the parser
  rules of 0185, the stored-event refusal and the replaced-events computation of 0160,
  the removed fingerprint of 0229, the outcome slots of 0154).
- Captures: `53-import-preview` (the table and the bar) and `55-import-loan-events` (the
  replace confirm as the same bar, the added list without bullets) change; `52-import-done`
  and `54-import-preview-failed` do not.
- What is imported, the counts, the refusals and when the confirm asks are unchanged by
  the 2026-12 round. No engine, parity, golden, stored-data or export change.
