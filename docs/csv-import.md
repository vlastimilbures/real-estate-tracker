# CSV import guide

How to load several properties and their records at once from CSV files on the **Import**
page. This describes how the importer behaves today. This guide holds the file rules; the
importer's architecture and limits are in [SPEC §6](../SPEC.md#6-csv-importer).

## Overview

There are four files, one per kind of record. Each has its own row on the Import page: choose a
file there or drop it on that row (a file is read as its row's kind, whatever its name), and the
row's template button (the download icon) saves the header and one example row.

| File             | Holds                                     | One row is           |
| ---------------- | ----------------------------------------- | -------------------- |
| `properties.csv` | The properties themselves                 | one property         |
| `valuations.csv` | Market values, effective-dated            | one valuation period |
| `rents.csv`      | Leases (monthly rent), effective-dated    | one lease period     |
| `mortgages.csv`  | Mortgage blocks (one per fixation period) | one mortgage block   |

You can choose any subset of the four files. Everything you choose is imported together, as
one batch, when you press the **Import** button.

- **Order does not matter.** You can choose the files in any order; properties in the batch
  are written before the rows that refer to them.
- **Every `property_name` must be known.** It must match a property already in the app or a
  row in the `properties.csv` of the same batch. Each row with an unknown name is listed, as
  _Unknown property_, under "Nothing was imported" (not in its file's own table), once the
  files' own errors are fixed.
- The file names above are only labels: the picker decides what a file holds, not its name.

Decisions: ADR 0212, ADR 0254.

## The files

Types used below:

- **Text**: any text; leading and trailing spaces are removed.
- **Date**: `YYYY-MM-DD`, a real calendar date (`2026-02-31` is refused) from 1900-01-01
  on. The app shows dates as `dd.mm.yyyy`, but CSV files use the ISO form.
- **Money**: Kč as a plain decimal with a decimal point: `4080000` or `6721.8`. No thousands
  separators, no currency sign, no exponent, never negative.
- **Fraction**: a rate written as a fraction, not a percentage: `0.039` means 3.9 %.
- **Whole number**: digits only, within the stated range.
- **Size**: m² as a plain decimal with at most one decimal place after a decimal point:
  `54`, `54.5` or `54.50` (trailing zeros do not count), within the stated range.
- **Yes/no**: `true` or `false` (`1`/`0` and `yes`/`no` are accepted too, in any case).

An optional column may be left empty.

Decisions: ADR 0236.

### properties.csv

| Column                     | Required | Type     | Notes                                                                                                       |
| -------------------------- | -------- | -------- | ----------------------------------------------------------------------------------------------------------- |
| `name`                     | yes      | Text     | Identifies the property (see [Matching](#matching-and-updates))                                             |
| `address`                  | no       | Text     |                                                                                                             |
| `type`                     | no       | Text     | Free text, e.g. `3 bedroom`                                                                                 |
| `size_m2`                  | no       | Size     | 1–10 000 m²                                                                                                 |
| `garage`                   | no       | Yes/no   |                                                                                                             |
| `purchase_date`            | yes      | Date     |                                                                                                             |
| `purchase_price`           | yes      | Money    |                                                                                                             |
| `appreciation_override_pa` | no       | Fraction | Yearly value growth for this property; may be negative, above −1 (−100 %). Empty ⇒ the Assumptions value    |
| `rent_index_override_pa`   | no       | Fraction | Yearly rent indexation for this property; may be negative, above −1 (−100 %). Empty ⇒ the Assumptions value |
| `own_cash`                 | no       | Money    | All your own money paid in at the purchase. `0` = fully financed. Empty ⇒ unknown                           |
| `transaction_costs`        | no       | Money    | Broker, legal, cadastre, valuation and similar fees. Empty ⇒ unknown                                        |
| `initial_works`            | no       | Money    | Renovation or furnishing paid at or right after the purchase. Empty ⇒ unknown                               |

The last three columns record how the purchase was funded. Own cash covers your share of the
price, the costs and the works together; the costs and works only break down what it paid
for. For a property bought after the base date, a known own cash is the down payment in its
projection year of its purchase. An empty cell or a missing column never clears a stored
amount (see
[Matching](#matching-and-updates)).

```csv
name,address,type,size_m2,garage,purchase_date,purchase_price,appreciation_override_pa,rent_index_override_pa,own_cash,transaction_costs,initial_works
Byt Javorova,Javorova 12 Praha,3 bedroom,71,true,2015-06-01,4080000,,,,,
Byt Lipova,Lipova 5 Brno,2 bedroom,54,false,2019-03-15,3150000,0.03,,850000,60000,40000
```

### valuations.csv

| Column          | Required | Type  | Notes                                     |
| --------------- | -------- | ----- | ----------------------------------------- |
| `property_name` | yes      | Text  | An existing property or one in this batch |
| `valid_from`    | yes      | Date  | The day this value starts to apply        |
| `valid_to`      | no       | Date  | Empty ⇒ open-ended                        |
| `market_value`  | yes      | Money |                                           |

```csv
property_name,valid_from,valid_to,market_value
Byt Javorova,2023-01-01,2025-12-31,9500000
Byt Javorova,2026-01-01,,10200000
Byt Lipova,2026-01-01,,7800000
```

### rents.csv

| Column          | Required | Type  | Notes                                     |
| --------------- | -------- | ----- | ----------------------------------------- |
| `property_name` | yes      | Text  | An existing property or one in this batch |
| `start_date`    | yes      | Date  | First day of the lease                    |
| `end_date`      | no       | Date  | Empty ⇒ open-ended; not before the start  |
| `monthly_rent`  | yes      | Money | Rent per month                            |

```csv
property_name,start_date,end_date,monthly_rent
Byt Javorova,2024-09-01,2025-08-31,26000
Byt Javorova,2025-09-01,,27200
Byt Lipova,2025-03-01,,21500
```

### mortgages.csv

One row is one mortgage block: a loan, or the period after a re-fixation, with its own start
date, rate and instalment.

| Column                   | Required    | Type         | Notes                                                                        |
| ------------------------ | ----------- | ------------ | ---------------------------------------------------------------------------- |
| `property_name`          | yes         | Text         | An existing property or one in this batch                                    |
| `start_date`             | yes         | Date         | First day of the block                                                       |
| `initial_principal`      | yes         | Money        | The balance at the block start                                               |
| `fixation_years`         | yes         | Whole number | 0–50                                                                         |
| `interest_rate_pa`       | yes         | Fraction     | 0–1, e.g. `0.0169` = 1.69 %                                                  |
| `monthly_instalment`     | conditional | Money        | Required unless `loan_term_years` is given                                   |
| `loan_term_years`        | no          | Whole number | 1–50. Empty ⇒ the term follows from the instalment                           |
| `contract_maturity_date` | no          | Date         | Used only as a consistency check. Empty on a re-import keeps the stored date |

If `monthly_instalment` is empty and `loan_term_years` is given, the app calculates the
instalment from the principal, rate and term, rounded **up** to a whole koruna so the loan
fully repays. An instalment you enter is used as written. The instalment must be more than
the first month's interest, also when `loan_term_years` is given.

```csv
property_name,start_date,initial_principal,fixation_years,interest_rate_pa,monthly_instalment,loan_term_years,contract_maturity_date
Byt Javorova,2021-01-17,1912500,10,0.0169,6721.8,,
Byt Lipova,2019-03-15,2400000,5,0.0459,,30,
```

Decisions: ADR 0264.

## Matching and updates

Importing the same records again updates them instead of creating duplicates. Each row is
matched to an existing record by its natural key:

| File             | Key                            |
| ---------------- | ------------------------------ |
| `properties.csv` | `name`                         |
| `valuations.csv` | `property_name` + `valid_from` |
| `rents.csv`      | `property_name` + `start_date` |
| `mortgages.csv`  | `property_name` + `start_date` |

- **Names match ignoring case, surrounding spaces and how accents are encoded.**
  `byt javorova ` matches `Byt Javorova`. The stored spelling is kept; an import never changes a property's name.
- **Renaming a property in the CSV creates a new property.** There is no rename by import:
  `Byt Javorova 2` is a different key, so it is added as a new property next to the old one.
  Rename a property in the app instead.
- **Changing a key date creates a new record.** A lease row with a new `start_date` is added
  as another lease; the old one stays. Edit or delete the old record in the app. If the old
  lease has no end date, the new row overlaps it: see the next point. A mortgage row whose
  corrected `start_date` is one month or less from the stored block's is refused (see
  [Mortgage rows](#mortgage-rows-and-saved-loan-events)): edit the block's start date in the
  app instead.
- **Leases of one property cannot overlap.** A `rents.csv` row whose lease would
  be in force on the same day as another lease of the property, in the file or stored, is a
  row error. Give the earlier lease an `end_date` before the later `start_date` (a row with
  the same `start_date` updates the stored lease). The import does not end a lease for you.
- **A match updates only the CSV columns.** What the CSV does not hold is left as stored: a
  property's active/inactive state and holding costs, and a mortgage block's draws,
  interest-only date, prepayments and maturity changes. An empty `contract_maturity_date`
  keeps the stored date, and an empty or missing `own_cash`, `transaction_costs` or
  `initial_works` column keeps the stored amount. A CSV can set or change an amount, never
  erase it: clear an amount in the property form.
- **A missing column keeps.** An optional column that is not in the header is left as
  stored, so a file trimmed to a few columns changes only those. On a new record, a missing
  optional column leaves its value empty. The
  `monthly_instalment` column is the exception: without it, the instalment is calculated
  from `loan_term_years`, and a file with neither is an error.
- **Any other empty cell clears.** An empty cell in an optional column that is in the file
  clears the stored value (for example an empty `address`), except `contract_maturity_date`
  and the three funding columns as above.
- **Each key may appear once per file.** A second row with the same key — including names
  that differ only by case or spaces — is an error that points at the first row.
- **Nothing is deleted.** A record missing from the CSV stays in the app.
- A new property gets an empty holding-costs record, so its costs follow the Assumptions
  defaults until you set them.

Decisions: ADR 0163, ADR 0185.

### Mortgage rows and saved loan events

Prepayments, maturity changes and development-loan draws are entered in the property's
mortgage form, never in the CSV. A re-import keeps them, but a mortgage row can still affect
them:

- **A change can make a saved event invalid.** For example, a shorter `loan_term_years` can
  put a saved prepayment after the loan's last payment. The import is then refused, and the
  refused-rows table names the event and its date, for example _"the saved prepayment of
  17.01.2045"_. To keep the change, edit or remove that event in the mortgage form first, then
  import again. Otherwise keep the old value in the CSV.
- **A new block replaces the previous block's later events.** A row with a new `start_date`
  adds a block (a new fixation or a refinance) that takes over from the previous block on that
  date. The previous block's prepayments and maturity changes dated after it stop applying,
  and so does a maturity change in the month of the handover; a prepayment dated on or before
  the new start is still paid. The preview lists the events that stop under the new row, as
  the property page would warn about them, and the import asks you to confirm with **Import
  anyway**. The saved events are not changed: delete the new block and they apply again. The
  preview does not list a development loan's draws dated after the new start, which the new
  block also replaces.
- **A block that starts before the block in force is not used by the schedule.** The
  amortization schedule starts from the block in force at the base date and follows later
  blocks only. A row dated earlier (for example a loan that the block in force refinanced) is
  added as another block, and the preview notes that the schedule does not use it. As the
  property's earliest block it can still count as the acquisition loan. Delete the block you
  do not want in the app.
- **Two blocks one month or less apart are refused.** A block must start more than one month
  after the block it replaces: two refinancings within one month are not modelled.
  A row is refused when another block of the property starts after it but on or before its
  `start_date` plus one month, or when it starts after another block but on or before that
  block's start plus one month (the month's last day when that day does not exist); the other
  block's row is refused too when it is in the same file. Two rows on the same date are a
  duplicate instead. A corrected typo in `start_date` usually falls in this window: edit the
  block's start date in the app instead. A database that already holds such a pair (an import
  before version 1.6.0) shows the property as invalid data, and the notice names both start dates
  and links to Financing, where you delete the leftover block or edit its date.

Decisions: ADR 0160, ADR 0226, ADR 0258.

## Preview and confirmation

Once every chosen file is valid, the Import panel shows a **preview** before anything is
written. For each file it lists how many records it will add, update and leave unchanged:

- **Will add** — rows with no matching record (including a renamed property).
- **Will update** — rows that match a record and change at least one column. Each one lists
  its changed columns as `before → after`.
- **Unchanged** — rows that match a record and change nothing. They are counted, not listed.

Expand a list to see each record by name (`Byt Javorova`, or `Byt Javorova · 01.06.2026` for
a dated record). The button states the scope, for example **Import 4 records (3 new, 1
update)**. If the import updates existing records, pressing it asks you to confirm with
**Overwrite 1 existing record**. An added mortgage block that stops saved loan events also
asks first (see above); any other import that only adds records starts at once. When every
row is unchanged there is nothing to import, and the button stays disabled.
When you replace a file, or your data changes, the old preview goes away and Import is
disabled until the new preview is shown.

Import checks the files against your data again when you press it, and writes what it
finds then. In the rare case that your data changed in that moment so a row no longer
fits (for example its property was renamed), nothing is written and the problems are
listed as in the preview.

After the import, the **Import report** lists the records added and updated, each linking to
its property. It stays on the Import page until your next import or until you quit the app.

## All or nothing

The whole batch — every file you chose — is imported in one step:

1. Each file is checked as you choose it. Errors are listed with the file line and column,
   and the Import button stays disabled until every file is clean.
2. The preview merges the rows with your current data and checks the result against the
   same rules as the forms (for example an instalment that does not cover the interest, a
   lease that ends before it starts, or a mortgage that starts within a month of another),
   and checks that every property name is known.
3. If any row breaks a rule, nothing can be imported. The app shows _"Nothing was imported.
   Correct these rows and import again"_ with each file, line and column.
4. Otherwise, when you press Import, the plan is checked once more and every row is written
   in one database transaction. If the write itself fails, it is rolled back and nothing is
   imported. If the import went through but the data could not be read back, the app stops
   on the error screen with "Your last change was saved, but the data could not be read
   back." **Try again** reads the data again; it does not import a second time.

There is no partial import: one bad row in one file stops the whole batch.

**Limits:** each file may be at most 2 MB and 5,000 data rows.

## File format

- **UTF-8** text, **comma**-separated, with a header row. A leading byte-order mark is fine.
- **Header names** are matched exactly (lower case, as in the tables above); spaces around a
  name are ignored. Columns may be in any order, and extra columns are ignored. A name may
  appear only once. A missing required column makes that cell _Required_ on every row.
- **Every row has as many cells as the header.** Empty lines are skipped. Put a cell in
  double quotes if it contains a comma: `"Javorova 12, Praha"`.
- **Dates** `YYYY-MM-DD`; **numbers** with a decimal point and no spaces.

### Saving from a spreadsheet

Spreadsheets set to Czech regional settings often write semicolons, decimal commas
(`1 234,5`) and Windows-1250 text. The app refuses such files and names the fix:

| Problem                   | Message tells you to                             |
| ------------------------- | ------------------------------------------------ |
| Not UTF-8 (Windows-1250)  | save as **CSV UTF-8**                            |
| Semicolon-separated       | save as **CSV UTF-8 (comma delimited)**          |
| Decimal comma in a number | write numbers with a decimal point and no spaces |

In Excel choose **File → Save As → CSV UTF-8 (Comma delimited)**. If the result still uses
semicolons or decimal commas, your system's list and decimal separators decide it: change
them, or save from Numbers (**File → Export To → CSV**, text encoding **Unicode (UTF-8)**)
and check the file in a text editor. The app does not convert these files itself.

## What CSV does not import

- **Assumptions** (Settings → Assumptions).
- **Holding costs** — set them on the property's page.
- **Mortgage draws, completion date and interest-only period** of a development loan — set
  them in the mortgage form.
- **Prepayments and maturity changes** of a mortgage block — enter them in the mortgage form.
- **Active/inactive state** of a property.
- The **funding note** of a property — set it in the property form.

Decisions: ADR 0273 §1.

## Export is not import

- **Export to Excel** (Projections) writes a report of the projection. It is not in the
  import format and cannot be imported back.
- **Backups** are the round-trip format. **Settings → Backup & Restore → Export backup…**
  saves all your data in one JSON file, and **Restore** loads it back, replacing everything.
  See [Data safety & recovery](data-safety.md).
