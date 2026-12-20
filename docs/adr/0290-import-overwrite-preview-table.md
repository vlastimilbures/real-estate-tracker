# 0290. The import overwrite preview is a Field / Current / New table with one action bar

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-21
- Source: issue #777 (2026-12 design review, unit U14, finding G24; tracking #744)
- Supersedes in part: [0096](0096-csv-import-preview.md) (§3: an update's changed columns
  as `before → after`; §4: the confirm's layout and its overwrite button's text; what is
  imported and when the confirm asks stay)
- Amends: [0201](0201-button-roles.md) §7 (Import's overwrite confirm: Cancel is ghost
  and comes first, the danger button is filled)
- Related: [0143](0143-one-confirm-row.md) (focus on Cancel, the question describes the
  buttons), [0160](0160-csv-import-and-stored-loan-events.md) (the replace confirm),
  [0185](0185-csv-missing-columns-and-preview-clarity.md) §4 (full precision when both
  sides read the same), [0272](0272-current-rule-likelihood-ui-rounds.md) (a UI round shares one record)
- Trigger: the owner previews a CSV file that changes a stored record, and presses Import
- Likelihood: plausible (a re-import of an edited file; the only bulk overwrite in the app)

## Context

The preview listed an updated record's changes as a browser bullet list, each line the
CSV key in monospace and `before → after`: `purchase_price 4 080 000 Kč → 4 200 000 Kč`.
When the overwrite confirm opened, the Import button stayed on screen, disabled, above a
separate strip with red text and two small buttons; the decisive action was the smallest
button on the page. This is the one place the app overwrites stored records in bulk.

## Decision

A round of layout adjustments (ADR 0272), in three items:

1. **Changes table.** Each updated record shows its changes as a table, captioned with the
   record's name (in the report, the name still opens the property), with the column
   headers `importPage.colField`, `importPage.colCurrent` and `importPage.colNew`. Each row
   is headed by the field's label from the record form (`propertyForm.*`,
   `propertyDetail.field*`), followed by the CSV key in muted monospace. A column with no
   form label shows the key alone. Values are formatted as before (ADR 0185 §4), each side
   in its own cell. The labels are chosen in `src/ui/model/importPreview.ts`
   (`fieldLabel`), the values in `changeValues`.
2. **Lists without bullets.** The added records and their notes are lists without browser
   bullets, like the app's other lists (with an explicit list role, which WebKit drops
   otherwise). The unchanged count stays a count.
3. **One action bar.** The two-step confirm stays (ADR 0096, ADR 0160): the first press on
   Import opens it when existing records change or a new loan block stops saved loan
   events. While it is open it takes Import's place: Import is not on the page, not shown
   disabled. The bar holds the message(s), Cancel (ghost) and one normal-size danger
   button, filled (`--negative` with `--on-accent` text, AA in both themes). This amends
   ADR 0201 §7 for this confirm only: Cancel is ghost and comes first, the danger button
   last; `ConfirmRow` keeps its order and looks. When records are overwritten, that button names both counts
   (`importPage.confirmOverwrite(n, total)`: en "Overwrite 1 and import 2 records"); for a
   replace only it keeps `importPage.confirmReplace`. Focus moves to Cancel when the bar
   opens, the message describes both buttons (`aria-describedby`), and Cancel puts focus
   back on Import (ADR 0143 §3).

What is imported, the preview's counts, the refusals, the confirm's condition, the failure
banner and the report are unchanged.

### Copy (en, cs, ru; cs and ru drafts)

The new and changed texts are accessible names (the danger button, the column headers), so
they are recorded here rather than in the wording log (ADR 0152):

- `importPage.confirmOverwrite(n, total)`: en "Overwrite {n} and import {total} records",
  cs "Přepsat {n} a importovat {total} záznamy", ru "Перезаписать {n} и импортировать
  {total} записи", the noun by each language's plural helper for `total`. It replaces the
  old "Overwrite {n} existing records".
- `importPage.colCurrent` / `importPage.colNew`: en "Current" / "New", cs "Současná
  hodnota" / "Nová hodnota", ru "Текущее значение" / "Новое значение".

## Consequences

- ADR 0096 already has five amenders. This round replaces only the two presentation
  sentences named above, so it supersedes them in part instead of adding a sixth amendment;
  the full current-rule restatement of the import preview (ADR 0272 §1) is left to the next
  change to its rule.

- Captures: `53-import-preview` (the table and the bar) and `55-import-loan-events` (the
  replace confirm as the same bar, the added list without bullets) change; `52-import-done`
  and `54-import-preview-failed` do not.
- The preview and the report show the same table for an update; the visual pin
  (`modelTextPins`) keeps each value pair's text.
- A keyboard or screen-reader user lands on Cancel, hears the question, and Tab reaches the
  danger button; the disabled twin is gone.
- After a confirmed import, focus follows ADR 0248 as before: Import is back on the page
  (busy), so a failure focuses it and a success the report heading.
- No engine, parity, golden, stored-data or export change.
