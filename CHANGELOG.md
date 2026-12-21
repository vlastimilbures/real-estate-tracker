# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Release blockers

None. While this list is not empty, do not tag a release (docs/release.md, checklist). Add a
feature here when part of it is merged but it must not ship yet, for example schema and
engine without the form, and remove it when the last part lands.

### Changed

- **Text sizes and spacing follow one scale.** The KPI figures are slightly larger, panel
  headings and empty-state titles too; table rows are a little tighter, and Properties
  rows a little taller. Secondary text (hints, table heads, captions) has one shade
  instead of two that looked alike; in the dark theme that makes some of it lighter. No
  text or figure changes (ADR 0292, #783).
- With **As of** set past the first projection year, every chart on the **Dashboard** and
  on **Property detail** marks that year with a thin solid line labelled with the calendar
  year, and the legend names it "As of". There is no line while the as-of date, today
  included, is in the first projection year.
  The dashed rate-reset markers stay as they are; tooltips and chart tables do not change
  (ADR 0286, #779).
- **Record editors mark the row being edited**: a petrol-washed row with a petrol edge,
  and while adding, the form is headed by its Add text. The loan's prepayment and
  maturity-change lists show their **column labels once** in a wide window and lose their
  border box for a section heading; the maturity-change select shows its longest option
  whole at the minimum window. "Calc" reads **Calculate**, the holding-costs form saves
  with **Save changes**, the Assumptions **error summary sits above the first panel**, and
  Clear sample in Settings ▸ Backup & Restore is a normal-size button (ADR 0281, #774).
- The **macOS menu** has more items: **File ▸ Import CSV…** and **Export Backup…** (⇧⌘E,
  the same export as Settings ▸ Backup & Restore), **View ▸ Hide / Show Sidebar** (⌃⌘S)
  and **Show Real / Nominal Values** (⇧⌘R), whose names follow the current state, and
  **Help ▸ Real Estate Tracker Guide**. With an unsaved form, the items that leave the
  page ask first, as ⌘1–⌘5 do (ADR 0291, #782).
- Every **segmented control** (language, appearance, Nominal / Real, the financing window,
  Values / Δ vs Base, the price-crash timing, the loan type) is one Tab stop: the arrow
  keys move the choice and wrap, Home and End go to the ends, and a screen reader
  announces a radio group with the checked option. From page load, 12 Tab stops come
  before the page's first control instead of 17; the focus ring sits inside the control.
  Nothing else looks different (ADR 0291, #782).
- **DSCR has a word for each band:** from 1,0 to below 1,2 it reads **Thin cover** beside the
  amber triangle instead of "Covers debt", on the Dashboard and Property detail tiles and in
  the Properties list, whose legend now lists three DSCR entries. The Properties list's
  flow headers name their basis: **Net cash flow /yr** and **NOI /yr** (ADR 0289, #775).
- On **Scenarios**, the Δ vs Base view prints a zero difference (`0,0 M Kč`, `0,00x`,
  `0,0 pp`, `0y`) in the secondary ink; the text is unchanged. With **Base
  alone**, the key figures are a compact table at most 560 px wide instead of one column
  stretched across the panel; in the minimum window they keep the full width (ADR 0282,
  #780). The Excel export is unchanged.
- With **Real** selected, the lens toggle in the top bar names the year whose prices the
  figures are in (**Real · 2026 prices**, the year of the base date in Assumptions) and
  takes the brass wash; below 1100 px the year gives way to keep the top bar on one row
  (ADR 0285, #778). No figure changes.
- In the Properties list a development loan's **undrawn note stays on one line** under the
  debt; in Czech it wrapped to three (ADR 0282, #775).
- Form fields open with **Czech-formatted numbers**: grouped thousands and a decimal comma
  (`3 034 500`, `21 576,4`, `4,49`), as everywhere else in the app. Every stored decimal is
  kept, so saving a form untouched writes the same amount or rate (ADR 0287, #769). The
  scenario shock help texts use a decimal comma in English too.
- The **calendar** beside a date field starts the week on Monday in every language, English
  included, and is smaller: about 260 px wide instead of 325 px (ADR 0284, #781).
- Chart axes **print round values exactly**: each Y label is the value of its gridline,
  in steps of 1, 2, 2,5 or 5 × 10ⁿ (percent axes by 5, 10, 20 or 25 points), the unit
  follows the top tick (`1,0 M`, not `1 000 k`) and zero reads `0`. Every chart of a
  horizon shows the **same years** (the first, each fifth and the last; each tenth on
  Scenario compare), not a set that changes with the window width (ADR 0280, #768). No
  figure changes.
- The year-by-year grid on Projections and Property detail shows **every column up to
  DSCR** in a 1280 × 800 window: **Cash to owner** shows only when it differs from Net CF
  in some year (a prepayment, a purchase or own cash), and **NOI** is no longer green, only
  red in parentheses when negative; a negative Refinanced (a refinance that pays debt
  down) is now also in parentheses. The Excel export keeps every column. A new install
  **opens at 1280 × 800**; an existing one keeps its saved window size (ADR 0288, #770).
- The **startup error screens** are one card, centred and left-aligned, with the actions
  at its foot; picking a backup swaps the card's text for the confirm in the same place,
  and **Restore now** is a filled red button, also in Settings ▸ Backup & Restore. The
  empty Dashboard's Getting started steps read as links, and the empty Dashboard and
  Properties pages offer **Load sample portfolio** beside Add property and Import CSV
  (ADR 0283, #776). No figure changes.
- The KPI band reads label, figure and note from the top, so the notes of one band sit on
  one line; the Dashboard's Net worth note prints "Kč" once ("Assets 29,0 M · debt
  9,4 M Kč") and stays on one row. Property detail's Market value, Debt and Equity show
  "Kč", its As-of row is slimmer, and below a 1,100 px window its section links take one
  row that scrolls sideways, as the Guide's. No figure changes (ADR 0282, #772).
- Chart **colours and keys**: Loan-to-value is drawn in petrol, the lead colour; bar charts
  show a filled square as their legend and tooltip key, line charts a line; in dark the
  net-cash-flow bars are a calmer green and red (text keeps its colours); on Scenario
  compare Base is a thicker line drawn on top, so a scenario along it no longer hides it
  (ADR 0280, #773). No figure changes.
- Forms follow the theme and their own width (ADR 0281, #771): checkboxes and other native
  controls take the petrol accent and, in dark, a dark box; the select is drawn like the
  inputs with one chevron; form fields go to one column only when the form itself is
  narrower than 480 px, so the Add property dialog keeps two columns at the minimum
  window; Property detail's two charts follow the Dashboard's chart rule; amounts, rates,
  years and dates no longer stretch across the column. No figure changes.
- The **import preview** shows each updated record's changes as a Field / Current / New
  table, the field named as its form names it with the CSV column after it. When existing
  records change, the confirmation takes the Import button's place in one bar: Cancel and
  one danger button that names both counts ("Overwrite 1 and import 2 records"); Escape
  cancels it. What is imported and when it asks are unchanged (ADR 0290, #777).

### Fixed

- The page's language (`<html lang>`) now follows the UI language, so VoiceOver reads
  Czech and Russian labels with the right pronunciation, and spell-check and hyphenation
  use that language (ADR 0293, #840).
- Inside the engine, a property's projection year after its loan is repaid no longer carries
  a mortgage rate: the year's rate now needs a month with a payment, as documented. No
  screen, export or figure changes (ADR 0279, #731).
- A CSV file over the 2 MB import limit is refused on its size, before the app reads it
  into memory; the refusal and its text are unchanged (ADR 0053, #747).

### Security

- The app ships serde_json 1.0.157, which fixes RUSTSEC-2026-0649, RUSTSEC-2026-0650 and
  RUSTSEC-2026-0659. Install-time floors raise unzipper to 0.12.5 (GHSA-2756-j7rr-9464),
  cross-spawn to 7.1.2, minimatch 11 to 11.0.19 and semver 7 to 7.8.6; none of these ships
  in the app bundle.

## [1.6.0] - 2026-11-27

### Highlights

- Every screen got a cleaner, more consistent layout: clearer buttons, LTV and DSCR bands
  shown as small shapes, and the same look on every page. No figure changes.
- The Dashboard's Financing & upcoming panel has a fixation timeline: one bar per loan to
  its fixation end, with payoffs, completions and lease ends marked.
- The value charts mark each upcoming fixation end, and the Dashboard title shows how many
  Data check findings need attention.
- The Properties list has a totals row when it lists two or more active properties.
- A property's size can have one decimal place, such as 54,5 m², and adding a valuation now
  ends the previous open-ended one by itself, as leases already did.
- A few loan shapes that do not occur in practice are now refused (a tranche in a loan's
  last two months, two refinancings within one month, a loan with a term whose instalment
  does not cover its interest). Data already saved that way is flagged, not changed.
- A database last opened with a version older than 1.4.0 must be opened once with 1.5.0
  first. JSON backups from any version still restore.
- The bundled SQLite has a security fix, and the error log no longer records raw numbers
  from stored data when an upgrade stops.

### Added

- The Properties list has a **totals row** when it lists two or more active properties:
  net cash flow, LTV, DSCR, value, debt, equity and NOI from the portfolio snapshot at the
  page's as-of date (ADR 0205, #379). Its label says what it counts ("Total, active
  properties" with an inactive property listed, "Total, owned active properties" with a
  pending purchase). No figure changes.
- The 30-year value charts on the Dashboard and on Property detail **mark each upcoming
  fixation end** with a dashed line and a diamond in its projection year; the year's
  tooltip lists the resets with the debt at each (ADR 0210, #382). No figure changes.
- The Dashboard's **Financing & upcoming** panel has headline figures and a **fixation
  timeline**: one row per loan with a bar to its fixation end, and the modelled payoffs,
  development completions and lease ends in the window as markers on their property's
  row. A Table toggle shows the same dates as a table. The 1, 3 or 5-year window now sets
  the span of every date listed; the separate 12-month list is gone (ADR 0204, #377). No
  figure changes.
- The Guide has **section links** under its title, as Property detail does; in a window
  under 1,100 px they sit in one row that scrolls sideways (ADR 0213, #390; ADR 0225,
  #424).
- The Dashboard title shows an amber **review pill** with the number of Data check
  findings that need attention; it opens the Data check (ADR 0218, #420).

### Changed

- A **backup copy or a file save that Rust refused** with one of nine error codes is now
  explained in the app's language instead of an English line from Rust or a library: a
  safety backup before a restore or Clear sample, a backup or Excel export, a CSV
  template, and the copy before a database upgrade on the startup screen. A file is named
  by its file name only, never its full path, and the library text stays in the log. A
  full disk (`IO`) still shows the system's text (ADR 0271, #463).
- A line in the **local error log** for a failed app command now starts its context
  with the command's error code, for example `WRITE_FAILED IO: disk full at #` instead
  of `WRITE_FAILED disk full at #` (ADR 0270, #463). A database upgrade that stops at
  startup names it too, for example
  `MIGRATION_BACKUP_FAILED BACKUP_FAILED: STARTUP: disk full`. The code comes from a
  closed list and holds no personal data. Nothing on screen changes.
- The Data check's **"need attention" count** has the same amber border as the review pill
  by the page title, so the two read as one signal; before, its border was grey. Its text,
  colours and size do not change. The other counts, the fix links and the toggles look as
  before (ADR 0268, #495). No new texts.
- Property detail with invalid stored data no longer shows the **Nominal/Real switch**,
  which changed nothing there: the page has no figures until a record is fixed. Edit and
  Deactivate move to the right edge. The chosen lens is kept, and the switch comes back
  with it once the data is valid (ADR 0265, #607). No new texts.
- **The database schema starts at version 8** (ADR 0230, #450). A database last opened with
  1.4.0 or later upgrades as before. An older one is no longer upgraded: the app stops on
  the start-up screen with "This database was last opened with a version older than
  1.4.0. Open it once with version 1.5.0, then update." and offers **Show data folder**;
  nothing is written to the file. A new install creates the same schema as before, in one
  step. JSON backups from any version still restore. The upgrade check "some saved records
  conflict with the new data rules" is gone with the old steps. No figure changes.
- After a failed save, the message above a form's buttons goes with the next edit or Save
  in every form: the record forms, the property form and the scenario form, as the
  Assumptions form already did. A property or scenario dialog with unsaved input now
  counts as unsaved edits for the leave guard, as the other forms do; no current
  navigation path reaches an open dialog, so nothing asks today (ADR 0262, #489). No new
  texts.
- A failed edit (a full disk, a damaged database) is shown once, where it was started: in
  the form, the confirm row or next to Activate, and no longer also in the page banner,
  where it stayed after Cancel. Keep exploring, a preset, Duplicate and an Assumptions save
  still show theirs in the banner (ADR 0261, #467). No new texts.
- Visually hidden text (screen-reader labels, the row-action tooltips at rest and the
  Property detail Deactivate / Activate label in a narrow window) uses one rule (ADR 0260,
  #495). No visible change.
- A scenario save is refused when it adds a shock lasting under 1 or over 100 years, or a
  crash before year 0 or after year 100, as the scenario form already does; a scenario
  stored with one still loads, saves and duplicates while that year is left as it is. A
  CSV import is refused when a merged row adds a fixation, loan term or size outside its
  range, on that file, row and column; a stored value that carries through still imports
  (ADR 0257, #464). No form shows anything new. No figure changes.
- When two stored mortgage blocks of one property start one month or less apart (usually
  one left over from a corrected start date imported before ADR 0226), the invalid-data
  notice names both start dates and says how to fix it. "Open property" on the Dashboard
  opens the property at Financing, and on Property detail the notice has a "Go to
  Financing" button (ADR 0258, #448). The pair is still refused. No figure changes.
- A value outside its range reads the same message everywhere: "Must be a whole number from
  0 to 50", or for the size "Must be a number from 1 to 10 000 with at most one decimal
  place", on the forms, in CSV import and in restore (ADR 0259, #464). The forms said
  "Enter…", and CSV import no longer repeats the value in quotes; restore reads as before.
  What is refused does not change. No figure changes.
- A CSV row that names an unknown property is reported once, in the Import page's
  "Nothing was imported" list, instead of also as an error in its file's table; a row
  whose property's own `properties.csv` row has an error no longer gets a second error
  for it. A misspelt name now shows once the files' own errors are fixed (ADR 0254,
  #482). Nothing more is imported than before. No figure changes.
- Font sizes are whole pixels: text that was 11.5, 12.5 or 13.5 px is now 12, 13 or 14 px
  (ADR 0256, #495). This covers chart legends, field help and errors, the date calendar,
  panel notes, inputs, the sidebar nav, stat lists, info tips, the About dialog and the
  Guide. The foot line under a KPI tile's figure is 11 px instead, so the tile keeps its
  height. No figure changes.
- A loan's balance at the projection start is always worked out by replaying its payments
  month by month; the shortcut formula is gone (ADR 0235, #449). No figure changes for an
  ordinary loan. A loan entered with an explicit term and an instalment too small for it
  now shows the debt its payments leave: an instalment at or below the month's interest
  keeps the debt at the amount borrowed instead of adding the unpaid interest, and a loan
  viewed after its maturity shows no debt instead of a balance repaid in the first month.
  For such a loan the interest its prepayments save can change too.
- When a loan save is refused for a field the form is not showing, the reason now shows
  above the buttons instead of nothing (ADR 0243, #440). No figure changes.
- When saving an edited property fails, the property form keeps what you typed and still
  counts as unsaved, so Esc does not close it; before, the stored values came back into
  the fields (ADR 0241, #438). No figure changes.
- The Projections picker and panel title show each property's name as stored, e.g. "Byt
  Dubova" rather than "Dubova"; a long name is cut with an ellipsis and shows in full on
  hover. If the chosen property is deactivated, the picker returns to the portfolio
  (ADR 0242, #439). No figure changes.
- When you replace a chosen CSV file, or your data changes, the Import panel hides the old
  preview and keeps Import disabled until the new preview is shown, so pressing Import in
  that moment no longer ends in a misleading "plan changed" message (ADR 0240, #437). No
  figure changes.
- Import writes the plan it builds when you press it, without comparing it with the
  preview, and the "data changed since this preview" message is gone (ADR 0229, #447). If
  that plan has a problem, nothing is written and the problems are listed as in the
  preview. No figure changes; no stored data changes.
- The engine no longer has an acquisition cost percentage (ADR 0234, #454). It could never
  be set in the app, so a property bought after the projection start still adds the
  transaction costs on its funding record, or none when none are entered. No figure changes.
- A property's size may have **one decimal place**, e.g. 54,5 m², in the property form
  (comma or dot), CSV import and restore (ADR 0236, #455). Trailing zeros do not count, so
  54.50 is accepted as 54.5; two or more decimals are refused with a message naming the
  limit, and a CSV size outside the range now gets the same message. Property detail shows
  the size with Czech formatting ("54,5 m²", and "1 234 m²" with a thousands space). The
  Data check no longer lists a size with one decimal place. No migration; no figure changes.
- The release build no longer measures start-up and edit timings unless started from
  Terminal with `RTRACKER_PERF=1` (ADR 0233, #453); docs/release.md gives the command.
  Development builds measure as before. No figure changes.
- Property names are compared in one Unicode form (NFC) when a CSV row is matched to a
  property and when a duplicate name is refused, so a name written with separate accent
  marks matches the same name stored with composed letters (ADR 0237, #455). Editing a
  property whose name differs from another's only in encoding is refused at save. Restore
  and stored names are unchanged. No figure changes.
- Adding a valuation no longer asks whether to end the previous one (ADR 0227, #445). When
  the new valuation has no "Valid to" and the one before it is open-ended, the earlier one
  now ends the day before the new one starts, as leases already do. A valuation with its own
  "Valid to" changes no other row. No figure changes. This also fixes #436: cancelling the
  old dialog kept the form open but marked it as saved, so leaving the page then dropped the
  typed valuation without asking.
- Two rare loan shapes are refused instead of modelled (ADR 0226, #448). A development
  loan's tranche must be dated on or before the loan's last-but-two payment date (start date
  plus loan term, less two months); a tranche in the last two payment months is refused
  (before: the last-but-one payment date). A mortgage that replaces another must start more
  than one month after it; two refinancings within one month are refused on both blocks.
  Forms, CSV import and backup restore all refuse them. Data already stored in either shape
  is not changed: Property detail shows it as invalid data, with no figures, until the
  tranche or block is edited or deleted, and a backup that contains it is refused on
  restore. No figure changes for any other loan.
- A save that went through but whose data could not be read back now stops on the error
  screen (ADR 0228, #446): "Your last change was saved, but the data could not be read back."
  Try again reads the data again and returns to the same page; nothing is undone or written
  twice. After a restore or Clear sample the screen still names the safety copy. The
  stale-data banner and its Reload button are gone, so the app no longer lets you edit data
  older than what is saved.
- On that error screen, changes that were waiting behind the saved one and were not saved
  are now named, for example "Leases", so you know what to enter again once the app opens
  (ADR 0255, #446). Before, they were dropped without a word.
- A saved scenario the app cannot read now stops start-up like an unreadable record in any
  other table (ADR 0231, #451): the error screen names the scenario under "Records
  involved" and offers **Restore a backup…** and **Show data folder**, not Try again.
  Before, the app left the scenario out and listed it on the Scenarios page with a Delete
  button; that list is gone. No figure changes; no stored data changes.
- Every screen's layout was reworked in the 2026-11 UX review (round 1, #392; round 2,
  #425). No figure changes and no stored data changes; no figure leaves the app.
  - **Across the app:** LTV and DSCR bands show as a coloured shape (circle, triangle,
    diamond, ring) after the figure instead of a pill; the word stays for screen readers
    and as the tooltip (ADR 0195, #373). Edit, duplicate and delete are icon-only
    buttons with a tooltip on hover and keyboard focus, and delete turns red only on
    hover or focus (ADR 0199, #374). Buttons follow one rule per role: one primary per
    region, "Add …" labels in full ("Add valuation", "Add scenario"), Cancel as a ghost
    button left of Save (ADR 0201, #380). Every show/hide is one chevron button (ADR
    0203, #381). Panel headers hold only context (a unit, lens, count or date);
    definitions sit behind an info icon beside the title, and instructions stay as a
    help line (ADR 0214, #391; ADR 0217, #416). The left bar groups the pages at the top
    and Import, Settings and Guide above the footer (ADR 0219, #419). The undrawn-debt
    note is shorter: "+3,0 M Kč to draw" (ADR 0205, wording log).
  - **Dashboard:** a KPI band of two captioned groups, "As of" (net worth, net cash flow
    per month, LTV, DSCR) and "Horizon" (net worth at the horizon with its multiple,
    levered IRR), replaces the hero, risk and monthly-flow tiles (ADR 0200, #375; ADR
    0222, #421). The as-of hint is its own row of the filter bar (ADR 0198, #372). The
    six projection charts come right after the band, two per row, value vs debt vs
    equity first (ADR 0202, #376; ADR 0218, #420). Key performance indicators list only
    what the band does not show, in three groups: Returns, Cash flow and Debt (ADR 0208,
    #383). The Data check is the last section, with its counts under the title and the
    findings grouped by problem, one chip per property, in a "Needs attention" and a
    "Using portfolio defaults" block (ADR 0206, #378; ADR 0223, #422).
  - **Properties:** LTV and DSCR are plain figures with the band shape and a legend under
    the table; rows are one line, and a pending purchase's badge moves under the name
    (ADR 0205, #379).
  - **Property detail:** a "Properties ›" breadcrumb replaces "‹ All properties", and
    the snapshot is the Dashboard's band of six cells (ADR 0215, #384; ADR 0222).
    Holding costs show as a read view with an Edit button, a blank field naming the
    default it uses (ADR 0207, #385). Acquisition funding is one line with **Record
    funding** while nothing is recorded (ADR 0209, #387). The Loan outlook follows the
    charts and opens with a figure row: next rate reset, debt at reset, modelled payoff,
    remaining term and interest saved (ADR 0224, #423). Its Data check is the last
    section, in the same blocks as the Dashboard's (ADR 0223, #422).
  - **Projections:** the year-by-year grid fits a 1280 px window: no Period column (the
    span is the Year cell's tooltip, and the subtitle says once how years run) and
    compact rows (ADR 0211, #386).
  - **Scenarios:** the compare charts share one row and the key-figures table has the
    standard table look (ADR 0216, #388). The stress presets are an "Add from preset"
    disclosure inside the Scenarios panel, whose header counts the scenarios compared
    (ADR 0220, #417).
  - **Settings:** the Assumptions and Backup tabs and the Save and Discard buttons sit in
    the top bar; Return in a field saves (ADR 0221, #418).
  - **Import:** one "Import files" panel with a row per file type; a file dropped on a
    row is that row's type, never routed by its name, and its errors are listed under
    its row (ADR 0212, #389).
- A date before 01.01.1900 is now refused only where it is typed: the forms and CSV import
  (ADR 0232, #452). Restoring a backup that holds one no longer warns, and the Data check no
  longer lists it; editing such a record still needs a valid date. No figure changes.
- Internal: the input limits (the bounded ranges, the date floor, the unit-rate range and
  the growth floor) are named in one module the engine also reads (ADR 0244, #464). No
  behaviour change.
- Internal: saving now also refuses, in the data layer, a horizon, fixation, loan term
  or size outside its range that the save adds, as the forms already do (ADR 0245, #464).
  A value already stored outside its range does not block other edits. No form, message
  or figure changes.
- Internal: CI runs mutation testing weekly (Sunday) and on demand instead of nightly; the
  required axe check is renamed "UI captures and axe", and the Changelog check is required
  (ADR 0249, #496, #499). No app change.
- Internal: engine validation reports one error per non-finite field. A −Infinity
  principal, instalment or purchase price no longer also reports its sign rule, a
  non-finite shock no longer also reports its range, and the loan check refuses a loan
  whose principal or instalment is not finite (ADR 0251, #479). Engine API only: the
  forms, the CSV import and restore refuse such values first, so nothing the app can
  enter or store reaches it. No figure, form or message changes.
- While a save or delete runs, the row actions are disabled: Edit and Delete in the record
  tables and on the Properties list, scenario Edit, Duplicate and Delete, and the holding
  costs pencil. A second row can no longer be opened while the first write finishes, so the
  checks that kept a late write from closing it are gone (ADR 0253, #444). No text or
  figure changes.
- Internal: the Dashboard's fixation timeline refuses an invalid as-of date, or a window
  past the end of the Date range, with a `RangeError` instead of looping forever on its
  year ticks, as the payment-grid walk does (ADR 0247, #543). The as-of resolver never
  produces such a date (ADR 0150). No figure, layout or message changes.
- Internal: the Dashboard Financing note in the real lens is one dictionary entry instead of
  two sentences joined in code, so each language can phrase the whole note (#485 follow-up,
  wording log 2026-11-25). The text shown is unchanged in every language.
- A plain loan **with a loan term** whose monthly instalment is at or below its first
  month's interest is now refused in the mortgage form and in a `mortgages.csv` import, as
  a loan without a term already was, with the same message on the instalment (ADR 0264,
  #597). A loan like that saved before still loads, restores and projects as before; the
  Data check lists it under "Needs attention", and it can be saved again once its
  instalment is raised. No figure changes.

### Fixed

- A request a page never handled (⌘N's Add form, a Guide term, a Data check target) no
  longer fires on a later visit to that page: it ends with the visit (ADR 0269, #468).
- The Russian line on the read-back error screen that introduces the changes not saved now
  agrees with its plural subject (ADR 0255, #564 review). The English and Czech texts are
  unchanged.
- The projection years' month range ("Jul – Jun") in the Projections subtitle and the
  property page's projection hint no longer wraps at the spaces around the dash (#529
  review, wording log 2026-11-18). No figure changes.
- A database that has lost its assumptions row is no longer repaired with the sample's
  assumptions at launch, which replaced your own without telling you. The app now stops at
  startup on the existing error screen, naming the missing record, and offers Restore a
  backup… (ADR 0252, #444). The row is created on the very first run only. No figure
  changes.
- Wording (#441): a rate field's range message reads "Must be from 0 to 100 %" instead
  of asking for a fraction; the CSV preview shows a changed garage flag as Yes / No in the
  app's language instead of English "true" / "false"; the crash presets read "−10,0 %",
  "−20,0 %" and "−35,0 %" like every other percentage, on the buttons and in the name a
  new preset saves. The recast, Data check and IRR texts take their limits from the code,
  so they cannot drift from it; the "no IRR" note reads "+1 000 %" (ADR 0250). No figure
  changes.
- A restored loan with an invalid start date and a recast to a new maturity no longer
  freezes the app: the loan reports its invalid start date, and the recast's maturity is
  checked once the start is fixed (ADR 0247, #543). No figure changes.
- On restored data the app refuses, the Scenarios page shows its invalid-data notice
  without a rate-shock note. A loan with a recast to an invalid maturity no longer freezes
  the page, and a loan with an invalid start no longer leaves a note computed from the
  other loans (ADR 0247, #543).

### Accessibility

- The Projections entity dropdown is named by its purpose and the value it shows
  ("Entity Portfolio"), so its name contains its visible text (WCAG 2.5.3; ADR 0197,
  #395).
- Row-action tooltips can be hovered, stay while the button is hovered or focused, and
  Escape hides them (WCAG 1.4.13); the buttons are 28 × 28 px (ADR 0199, #374). Show/hide
  toggles are buttons with an expanded state instead of `<details>` (ADR 0203, #381).
- An import file's error table is named by its file type ("Valuations: 4 errors") (ADR
  0225, #424).
- After a failed save, focus goes back to the form's Save button, so a keyboard user keeps
  their place; it used to fall to the top of the page. This applies to the record forms
  (valuations, leases, mortgages, holding costs), the scenario form and the property form.
  Focus the user moved during the save stays where it is (ADR 0246, #538).
- After any other action that disables its button while it runs, focus no longer falls
  to the top of the page. A failed delete, deactivate, Clear sample or Restore puts focus
  on Cancel. Excel export, the scenario presets and Duplicate, Import, Activate, Export
  backup and Load sample give focus back to their button. Where that button is gone, focus
  goes to the nearest stable place: the Import report heading after an import, Choose file
  after a restore, the sample panel heading after a sample load. A failed Assumptions save
  that shows only in the banner puts focus back on Save. Focus the user moved stays where
  it is (ADR 0248, #549).
- The sidebar stays in place when you move to another page: it keeps its scroll position
  in a short window, and it stays on screen while a page opens for the first time (the
  window used to go blank for a moment). When a page cannot be shown and its notice
  replaces it, focus on a sidebar button stays there; it used to fall to the top of the
  window. After a page change, focus still moves to the new page's content (ADR 0263,
  #601).

### Security

- The app bundles SQLite 3.54.1, which fixes RUSTSEC-2026-0459 (CVE-2026-119375), through
  a vendored copy of sqlx-sqlite 0.8.6 with one widened version bound; CI checks the
  vendored copy against the published crate. The database file format is unchanged
  (ADR 0196, #395).
- A database upgrade that stops at startup no longer writes **raw numbers from stored
  data** to the local error log: its detail is masked like every other free-text line,
  for example `bad value '#'` instead of `bad value '7500000.50'`. An SQLite error code
  stays. The startup screen is unchanged (ADR 0277).

## [1.5.0] - 2026-10-14

### Highlights

- Loans can carry one-off prepayments and maturity changes; a prepayment lowers the
  instalment or shortens the term. Prepayments count in cumulative cash flow and the IRR,
  and the property page shows the interest they save.
- A Data check on the Dashboard and on each property lists stale, missing or default inputs
  behind the figures, each with a link to fix it.
- The Dashboard has a Financing & upcoming panel: the next rate reset, the debt resetting
  in the next 1, 3 or 5 years and the total interest over the horizon.
- The property form can record how a purchase was funded (own cash, costs, initial works),
  and Assumptions can take selling costs at the horizon off the IRR's end value.
- Development (construction) loans have their own loan type and a drawdown schedule, and a
  flat under construction no longer inflates the returns.
- Management is now charged on the rent collected (after vacancy), maintenance still on the
  contracted rent, which changes the sample's figures slightly.
- CSV import previews what it will add, update and leave unchanged before writing anything,
  and leases of one flat can no longer overlap.
- Many fixes to future purchases, deactivated properties, the As-of date, backup and
  restore, and keyboard and screen-reader use.

### Added

- The projection grid and its Excel export have a **Purchases & construction** column
  after Value (ADR 0194, #317): a property bought after the projection start shows its
  value in its purchase year, and a development flat the tranches drawn to build it, as the
  Dashboard's equity-change chart stacks them. So a rise in Value that is not growth reads
  in the grid. The column appears only when the horizon holds a purchase or construction.
- Scenario compare names the properties a scenario's growth level does not reach (ADR
  0190, #166): when a scenario sets the appreciation or rent-indexation level, a line under
  the key figures lists the active properties that keep their own rate, for example "Low
  growth – level not applied to: Javorová, Lesní (own growth rate)". The Excel export
  carries the same lines in its Key figures notes.
- Settings → Assumptions has a **Selling costs at horizon** rate (ADR 0183, #148). It
  takes agent and legal fees on a sale at the end of the horizon off the levered IRR's end
  value only; net worth, the multiple and CAGR stay value minus debt. It is 0 % unless set,
  so no figure changes on upgrade. The sample portfolio's IRR at 4 % is 6.08 % instead of
  6.20 %. The database moves to schema v11 (one new column; a verified copy is saved
  first), and backups carry the rate; an older backup restores with 0 %. The Guide's IRR
  entry says why income tax is left out (it depends on the expense method).

- Settings → Backup has a **Show data folder** button and says that the safety copies
  saved before a restore, Clear sample or an app upgrade are in the `backups` folder there
  (ADR 0175, #151). Nothing is listed or deleted.

- The property form has an optional **Acquisition** section to record how a purchase was
  funded: own cash, transaction costs, initial works and a note (ADR 0119, #33). A blank
  amount is unknown; clearing every field clears the record. Each property page gets an
  **Acquisition** section with the purchase's sources and uses (price, costs and works
  against own cash and the loan that funded it) and a warning when they differ by 1 Kč or
  more, never a blocker. The Dashboard KPI list shows **Cash invested**, the total own
  cash, once every active property has it.

- `properties.csv` takes three optional columns for how a purchase was funded: `own_cash`,
  `transaction_costs` and `initial_works`, in the same money format as `purchase_price`
  (ADR 0119, #33). An empty cell means unknown. A re-import keeps an amount already stored,
  so a CSV never erases a recorded figure; clear one in the property form. The template
  and the CSV guide show them.

- A **Data check** shows which inputs behind the numbers are stale, missing or left at a
  default, at the snapshot date (ADR 0118, #35). A panel on the Dashboard and a section on
  each property list, with their effect:
  - under **Needs attention**: a valuation more than 12 months old, no valuation (the
    purchase price stands in), a lease that ended with no next lease (no rent in the
    snapshot; the projection assumes it is renewed), no lease in force (rent counts as 0),
    a lease ending within 3 months with no next lease, and a fixation that ended with no
    follow-on block;
  - under **Using portfolio defaults**: the portfolio appreciation and rent indexation, and
    blank holding-cost fields.
  - Each row links to the section that fixes it, or to the property form. The Dashboard
    panel opens when something needs attention. No figure changes.

- The Data check lists a property whose **own cash at purchase is not recorded** under
  "Using portfolio defaults" (ADR 0118, #178): Cash invested is then unknown, and for a
  property bought after the projection start the down payment is derived. A future purchase
  shows it before its purchase date too. Its link, **Record funding**, opens the property
  form with the Acquisition section open.

- The property page's **Loan outlook** shows the loan's remaining term ("24 yrs 8 months")
  and lists every loan block, oldest first, with its fixation end, the balance that moves
  to the new rate (nominal) and a status: next rate reset, upcoming, passed, replaced by a later
  loan, repaid before the reset, or floating rate. The dates are modelled, not deadlines
  from your lender (ADR 0117, #31).

- Settings → Backup can load the sample portfolio again. While the portfolio has no
  properties, a **Load sample portfolio** button adds the three fictional apartments with
  their mortgages, valuations, leases and costs in one step, and the sample banner shows
  again. It never adds to existing properties, and your assumptions and scenarios stay as
  they are (ADR 0112, #74).

- Loans can carry **one-off prepayments** and **maturity changes**, entered in a row
  editor in each mortgage block's form (#32b). A prepayment either lowers the instalment or shortens the
  term; a maturity change sets a new last-payment date or a new instalment, up to 50 years
  from the loan start. Prepayments and their fees count in cumulative cash flow and the IRR,
  not in net cash flow or DSCR. Existing figures do not change (ADR 0109, #32).
  - The property page shows the loan's modelled payoff date and the interest its
    prepayments save over the loan's remaining life; the Dashboard financing panel shows
    the total and each property's figure.
  - A prepayment larger than the balance, or one that falls after payoff, shows as a loan
    warning. Saving is never refused for it.
  - The amortization table, the projection grid and their Excel exports add Prepaid,
    Prepayment fee and Drawn columns when a row has a value.
  - The Guide explains prepayments and maturity changes (ADR 0116).

- Settings → Backup says when the last backup was exported ("Last backup: 12.09.2026
  (3 weeks ago)" or "No backup exported yet") and to keep a copy somewhere other than this
  Mac. When the data changed and there is no backup or the last one is over 30 days old,
  a quiet reminder in the sidebar footer opens Settings → Backup; it can be hidden for the
  session. Only exports count, not the automatic safety backups, and a restore never
  brings back the restored file's backup date (ADR 0110, #36).

- Properties and Projections say what their amounts are. The Properties subtitle reads
  "3 apartments · as of 03.10.2026 · amounts in Kč, flows per year"; the Projections
  subtitle adds "flows per year, balances at year end", and in Real mode names the base
  date ("real terms (Kč at projection start 07.06.2026)"). Column headers are unchanged.
  The Excel export button now shows "Export to Excel" next to its icon, everywhere it
  appears. No figure changes (ADR 0111, #21).

- Scenario compare exports to Excel. The button in the Key figures header saves one
  workbook in the current lens: the key figures (one column per scenario, always the
  values, money in whole Kč) and one sheet each for net worth, net cash flow and LTV by
  year. The lens, the rebased-returns footnote and the reason for an n/a IRR are notes
  under the key figures. No computed figure changes (ADR 0108, #56).

- Property detail has a section nav in its header: Overview · Records · Financing ·
  Holding costs · Projection · Amortization. A link jumps to the section and moves focus
  to its heading; the section in view is marked. The amortization schedule is collapsed
  by default behind "Show amortization schedule (N payments)" and stays open for the app
  session once opened; its Excel export works while collapsed. The loan warnings now sit
  under the mortgage blocks. No figure changes (ADR 0107, #23).

- About and the Guide say what the language setting changes: the interface text only.
  Amounts are always in Czech crowns (Kč) with Czech number and date formats (ADR 0105,
  #22).

- Stress presets have a **Combined** group. **Mild** saves rates +2 pp for 3 years and a
  −10 % price crash in one scenario; **Severe** saves rates +4 pp and inflation +3 pp for
  3 years and a −20 % price crash. The crash uses the "When" timing, the scenario name
  lists the parts, and a preset that is already saved is not added twice. No computed
  figure changes (ADR 0104, #55).

- The Dashboard has a **Financing & upcoming** panel. It shows the next modelled rate reset
  (date, property and the debt that moves to the reset rate), the debt resetting within 1,
  3 or 5 years, the total interest over the horizon (real or nominal, by lens) and the
  next 12 months' fixation ends, modelled loan payoffs, development completions and lease
  ends with no next lease entered, each linking to its property. The dates are modelled
  from your data, not lender deadlines. No existing figure changes (ADR 0103, #31).

- Scenarios say which loans a rate shock hits. The list summary and the compare column
  header (as a tooltip) add "hits N of M loans (refix 2029, 2031)", or say that no loan
  refixes inside the shock window, so the shock has no effect. Each property's mortgage
  chain counts as one loan. The rate-shock help says the shock starts at each loan's
  fixation end. No computed figure changes (ADR 0100, #47).

- Adding a valuation or a lease after one that has no end date asks whether to end that
  record on the day before the new one starts. **End previous** saves both in one write;
  **Keep as is** adds only the new record; closing the dialog adds nothing and keeps your
  input. Editing a record never asks. No computed figure changes (ADR 0099).

- The mortgage form starts with a **Loan type** switch: **Standard** or **Development
  (construction)**. Standard hides the development draws and the interest-only completion
  date; an existing block opens in the type its data shows, and switching a development
  block back to Standard asks before clearing those fields. When the property already has a
  block, the Add form says a new block replaces the current one from its start date (refix or
  refinance) and links to the Guide. No stored data or computed figure changes (ADR 0098,
  #20).

- Settings → Assumptions keeps **Discard changes** and **Save changes** in a row that stays in
  view at the bottom of the window. The row says whether there are unsaved changes, all
  changes are saved, or a save failed (your input is kept); both buttons are disabled while
  nothing changed. A save with invalid fields lists them above the row as links that jump to
  each field. Property record forms say "Unsaved changes" next to their buttons. Saving stays
  explicit — there is no autosave (ADR 0095, #19).

- The first-run sample portfolio is labelled as fictional. A banner on Dashboard and
  Properties offers **Clear sample and start my own** and **Keep exploring** (which hides it
  for good); while the sample is in place, Settings → Backup offers the same action. Clearing
  saves a safety backup first, then deletes the three sample apartments and everything under
  them in one step. Properties you added, assumptions and scenarios are kept, and the sample
  is never reseeded. The empty Properties page now offers Add property and Import CSV, and the
  empty Dashboard lists the first steps (ADR 0094, #18).

- CSV import previews what it will do before writing anything: per file, the records it will
  add, update (with each changed column as before → after) and leave unchanged. Overwriting
  existing records needs a confirmation, an import whose data changed since the preview
  writes nothing, and the import report stays on the page with links to each property
  (ADR 0096, #34).

### Changed

- Outcome banners and pending purchases (ADR 0189, #274, #278, #282, #174): a kept
  "restored" or "sample cleared" notice and a kept failure are read aloud once, where they
  first appear, and stay silent on later pages until dismissed; a toast outlives a page
  change in one region; a new failure banner scrolls into view. A pending purchase's
  "Not owned yet" panel shows the purchase date and a link to its funding instead of
  repeating the price and loan, and its empty Properties cells say "not owned yet" to a
  screen reader. A two-line LTV or DSCR badge has soft corners. A prepayment or recast
  row with an error marks all its inputs invalid, in red.
- The Dashboard LTV chart marks the hovered year with the same small dot as every other
  line chart (ADR 0188). The app no longer deletes the `ui.currency` browser-storage key
  left by the currency picker removed in 1.2; it is unused either way.
- Czech and Russian wording (ADR 0187, #169, #152): one name per concept. Russian says
  "основной долг" for principal, "Выбрано" for drawn, "страховочная копия" for the
  pre-restore copy, "Номинальные / Реальные", "конец фиксации" and "График платежей";
  Czech says "konec fixace", "začátek" for a loan's start, "Výstavba", "Náklady na držbu",
  "Daň z nemovitých věcí" and "Splátkový kalendář". English drops "refix" ("Rate shock at
  fixation end"). Count words follow the plural rules (CSV row length, Russian filter
  subtitle). A duplicated scenario is named "… (kopie)" / "… (копия)" in Czech and Russian.
  The Guide says that only
  fixed costs grow with CPI (management and maintenance follow rent) and that the
  base-date snapshot equals year 0 for value, debt and equity, with flows starting in year 1.
  A test now fails on a Czech or Russian string identical to English or using a retired term.

- Wording (ADR 0186, #155, #251, #242, #156, #173, #330): Scenario compare's Δ net worth
  row says it leaves out cash, and the price-crash footnote points to cumulative cash to
  owner too. The property page's interest saved names its window, a loan-event amount
  error says to put a space between thousands, the Dashboard's upcoming list is headed
  "Rate, loan and lease dates in the next 12 months" (it still lists only rate resets,
  payoffs, completions and lease ends). In English, the prepayment help and Guide say the
  fee is paid from your own funds, and the loan outlook says "maturity change" instead of
  "recast". In all three languages the Guide says a prepayment applies right after the next
  payment due on or after its date, and that the property page warns when a prepayment
  cannot shorten the term. No figure changes.
- CSV import (ADR 0185, #142, #143): an optional column missing from a file now keeps the
  stored value on an update, so re-importing a trimmed export changes only the columns it
  holds. A header name that appears twice rejects the file. The preview shows an update
  whose values look the same at full precision (`7 908,00 Kč → 7 908,40 Kč`), a file with
  no data rows gets a neutral "No data rows" badge instead of "0 rows ready", and a
  duplicate key behind an invalid row is reported in the first round. A problem found only
  at import time is shown in the preview's table, not in a second one.

- The **management** percentage is charged on the rent collected (after the vacancy
  allowance), not on the full contracted rent; **maintenance** stays on the contracted
  rent (ADR 0182, #150). The rule is the same for today's figures and every projection
  year. Rent lost to the vacancy allowance no longer pays the manager: on the sample
  portfolio holding costs fall from 215,220 to 208,870.5 Kč, NOI rises from 589,050 to
  595,399.5 Kč, DSCR from 0.91 to 0.92, the levered IRR from 6.18 % to 6.20 %, and cash
  flow turns positive in 2029 instead of 2031. The labels read "Management (% of collected
  rent)" and "Maintenance (% of contracted rent)", and the Guide's examples follow the new
  rule.

- A property with no valuation at all now grows its purchase price to the projection start
  (ADR 0181, #157). Before, the price stood in unchanged, so the value stayed flat when the
  base date moved and jumped when a valuation was entered: a flat bought in June 2015 for
  4,080,000 Kč now reads 6,280,973 Kč on 7 June 2026 at 4 % a year, and one year later it
  reads a year's growth more. The price grows at the property's own appreciation, else the Base rate, so today's
  value is the same in every scenario. Recorded valuations and future purchases are
  unchanged. The Data check says a stale valuation is used as entered, not grown, and that
  a missing one is replaced by the grown purchase price; the Guide's Value entry says the
  same. Parity targets are unchanged.

- A **Shorten the term** prepayment keeps the instalment and works out the new term at the
  next payment's rate (ADR 0179, #164, #235). At a fixation end
  the term is now sized at the new rate instead of the old one: Javorová's 500,000 Kč
  prepayment on its 2031 refix ends the loan in April 2046 at 6,701.93 Kč a month, not in
  March 2043 at 7,893.90 Kč. After a maturity change, a capped instalment change, a
  lower-the-instalment prepayment or a tranche on an agreed instalment's payment, the kept
  instalment is the one the next payment re-amortizes to, so the result no longer depends
  on the as-of date's day. When the kept instalment cannot repay the loan by its maturity
  at the new rate, the maturity stays and the property page warns that the prepayment does
  not shorten the term. Parity targets are unchanged.

- Settings → Backup counts a backup older than 60 days in months ("13 months ago" instead
  of "57 weeks ago") (ADR 0178, #146).

- A development loan's draws are entered as a **Drawdown schedule** (ADR 0167, #75). Its
  first row is the amount drawn on the start date (the initial principal, now labelled
  **Drawn at start**); each later tranche is a row with a date and an amount, added and
  removed with buttons. A line under the rows shows the **total loan**. An error the
  engine finds in a tranche shows on that row. A tranche dated after the interest-only end,
  or two tranches on one date, get a warning that does not block the save. The mortgage
  table's Development column labels the total as **Total loan**. Adding or removing a row
  in any loan row list now moves focus to the row. Stored data and every number are
  unchanged.

- A development loan's **Loan outlook** on the property page shows its **Drawdown**
  (ADR 0167, #75): a bar and "Drawn X of Y (Z %)", or **Fully drawn**, and a table of
  every draw with its date, amount and status: **Drawn** when dated on or before the as-of
  date, **Not drawn yet**, or **Not drawn — replaced** for a tranche dated after a later
  block's start. The status is an icon plus text. The as-of control moves it.

- The amortization table on a property page, and its Excel export, now date each row by
  the payment's due date, under the heading **Due date** (ADR 0164, #112). Before, the
  column showed the app's monthly grid date, which could be up to a month off the date on
  the bank statement (21 days for the sample's Javorova loan). A row with no payment due
  (before the loan is drawn, the draw itself, after payoff, or the month a new loan replaces the old one) shows "—", and an empty cell in
  Excel. The rows now match the Financing section's payoff date. No amount changes.

- Leases of one apartment can no longer overlap (ADR 0163, #121). Adding a lease ends the
  open-ended lease before it on the day before the new one starts, with no dialog; this
  also holds for a lease with an end date. A lease save or a `rents.csv` import that would
  overlap another lease is refused with a message, and nothing is written. A database or
  backup that already holds overlapping leases still opens and restores; the Data check
  lists each pair under **Needs attention**. Before, the Dashboard cards and the charts
  read such a pair differently. Valuations keep the "end previous" dialog.

- After a restore, the name of the safety backup (your undo copy) now stays on screen until
  you dismiss it, as it does after Clear sample (ADR 0154, #136). Before, it went away
  after 2.4 seconds. The outcome of a restore, Load sample, import or export now shows
  at the top of whichever page you are on, so it is not lost when you leave
  Settings → Backup while the action runs. A refused backup still lists its records.
  Restoring, clearing or loading the sample clears the old "Sample cleared" notice and
  the last import report, which described the old data. While a restore runs, the other
  Backup buttons wait. Short confirmations use one toast duration, 4 seconds. A restore
  from the startup error screen keeps naming the safety copy after Continue.

- Every form now uses the same messages for a blank or mistyped field (ADR 0140, #125). The
  property and scenario forms used their own short messages ("Invalid number", "Invalid %",
  "≥ 1"); they now say what to type, e.g. "Enter a percentage, e.g. 4,5". The property form
  refuses a negative purchase price or funding amount itself instead of passing it to the
  engine. A scenario shock lasts 1–100 years and the price crash lands at year 0–100, the
  longest horizon; a scenario stored with more must have its years lowered to save.
- A money field refuses an amount written with an English thousands separator, such as
  `450,000`, `450.000` or `1,250` (ADR 0140, #125). Before, it was read as a decimal and saved
  as 450 Kč or 1.25 Kč. Group thousands with a space: `450 000`. Amounts like `1 250 000`,
  `25 000,50` and `1000.005` are unaffected, and so are percentages. An amount saved that way
  earlier (e.g. `850.125`) must be retyped before its form saves.

- Properties are listed by name in Czech alphabetical order, with numbers by value ("Byt 2"
  before "Byt 10"), wherever the app lists them (ADR 0127). Before, the order followed an
  internal id, which only roughly matched the names.

- The down payment of a property bought after the projection start now starts from its
  **purchase price**, not its valuation, and subtracts the whole loan that funded the
  purchase, every development tranche included. Before, a development loan's later
  tranches were charged to the owner as own cash. The loan that funded the purchase is the
  property's first loan, when it starts no later than 90 days after the purchase; a first
  loan that starts later counts as cash paid to the owner in the year it is drawn. A
  property can now store how its purchase was funded (own cash, transaction costs, initial
  works and a note; the form follows in a later release); recorded own cash replaces the
  derived down payment. This changes levered IRR and cumulative cash flow only for
  properties bought after the projection start, so the sample portfolio's figures do not
  change. The database upgrades to version 10 (ADR 0119, #33, #103, #140).

- Stored loan prepayments and maturity changes are checked more strictly. An entry with an
  unknown field (for example a misspelt `fees`) makes the loan invalid instead of losing
  the value silently, so a hand-edited backup with extra fields no longer restores. A
  maturity change on a development loan must fall after the payment its completion lands
  on (ADR 0116, #32).

- The CSV import error for a yes/no column now lists every accepted value: `true`/`false`,
  `yes`/`no` or `1`/`0`. SPEC §6 now matches the importer: header rules, all-or-nothing
  import across the whole batch of files, and which empty cells keep or clear a stored
  value on re-import (ADR 0113, #61).

- Accessibility: the first Tab on any page shows **Skip to content**, which moves focus
  past the sidebar and topbar to the page. Each chart is announced by its title, with a
  pointer to its Table button. Chart axis labels take the intended 11 px size and a
  colour with at least 4.5:1 contrast, and the value axis fits its labels, so "−300 k"
  no longer breaks onto two lines. Tooltip labels are text-coloured with a line swatch,
  as in the legend. On the scenario compare charts each line also has its own dash
  pattern (ADR 0114, #24, #25).

- The app uses one name, "Real Estate Tracker", everywhere. The sidebar brand, the logo
  title and the loading screen said "Real Estate Portfolio"; the name is not translated
  (ADR 0105, #22).

- Scenarios: the **Stress presets** panel opens collapsed when at least one scenario is
  saved, so the compare starts higher on the page. A **Show presets / Hide presets** button
  opens and closes it; your choice lasts until the app closes. Saving your first preset
  does not close the panel; it opens collapsed on your next visit (ADR 0106, #54).

- The scenario form groups its fields under **Permanent levels**, **Temporary shocks** and
  **One-off price crash**, each with one line of help, so an absolute level (reset rate 6 %)
  no longer sits next to a temporary delta (+2 pp) without a visible difference. The levels
  help says a property with its own growth rate keeps it; SPEC no longer claims scenarios
  have per-property growth overrides. No computed figure changes (ADR 0102, #52).

- Scenarios keep the compare selection, the Base toggle and the price-crash timing when you
  leave the page and come back, for as long as the app is open. Deleting a ticked scenario
  removes it from the compare (ADR 0101, #50).

- The price-crash timing in Stress presets is a labelled **When** toggle (Start · +5y ·
  +10y) instead of action-style buttons, and each level button shows the timing it uses,
  for example "−20% @ +5y". Preset names are unchanged (ADR 0101, #51).

- Scenario compare can show every key figure as the difference to Base. A "Values | Δ vs
  Base" switch in the Key figures header (shown when Base is ticked) turns each scenario cell
  into its value minus Base's: M Kč for money, percentage points for CAGR and IRR, the
  multiple, and years for the first cash-flow-positive and debt-free years (ADR 0097, #53).
- Scenarios: clicking a stress preset that is already saved no longer adds a second row with
  the same name; it ticks the saved one and says "Already saved". A scenario added from a
  preset, the "New scenario" form or Duplicate is ticked for compare straight away while fewer
  than 3 are ticked; at the limit the selection stays and the message says why (ADR 0093,
  #48, #49).

- Scenario compare shows what a scenario does to your wealth, not only its returns. Two new
  rows lead the key figures: starting equity and Δ net worth vs Base (in the chosen lens). A
  price crash at Today lowers starting equity, so its multiple, CAGR and IRR can read higher
  than Base's while net worth ends lower; those cells are marked and a footnote explains it.
  The Guide's value-crash entry says the same (ADR 0089, #14).

### Fixed

- The stale-data and edit-error banners are read aloud by a screen reader only on the page
  where they first appear, not again on every page change (ADR 0194, #350). A new error, or
  the data turning stale again, is announced.
- A failed Excel export or CSV template save shows the system's reason without an English
  "Could not save the file" inside the Czech or Russian sentence (ADR 0193, #169). A crash
  log message cut at 500 characters ends with "…" (#323).
- The app renders once its bundled fonts have loaded (ADR 0192, #269), so chart axes are
  measured with the final font and the last tick label no longer lands 1 px off.
- Small state fixes (ADR 0191): a stress preset already saved under another name, or in
  another language, is found by its settings: it is ticked again and the "Already saved"
  toast names it, and a scenario that kept a preset's name but has other settings no longer
  blocks that preset (#162). On Projections, a property made from the name "Portfolio"
  before random ids is its own choice, not the whole portfolio (#210). A scenario added,
  saved, duplicated or removed while the screen could not reload is counted when the
  assumptions are saved (#215).
- Data-layer write guards (ADR 0184, #144): ending the previous open valuation or lease
  writes only its end date, so a correction saved meanwhile is kept. The Edit property form
  keeps Save disabled until the address and garage have loaded, and shows an error if they
  cannot be loaded, so Save can no longer erase them. A stored mortgage draw with an unknown
  key now stops the app at the startup error screen, like prepayments and recasts (only a
  hand-edited database has one). The form's duplicate-name check
  ignores surrounding spaces, like CSV import.
- Data check, restore and as-of polish (ADR 0180, #263, #260, #265, #276): the restore table
  names the stored column (`interest_only_until`, `default_property_tax_yr`); a stored size
  that is not a whole number is listed in the Data check with its decimals and asked about
  at restore; an early mortgage date names its loan; Czech and Russian out-of-range rows say
  the year word. Typing or leaving the As-of date that is already shown no longer stores a
  pick, so the page keeps following Today, and the text is reformatted. The Dashboard stores
  its filter without deactivated properties, so a reactivated property no longer brings an
  old filter back.

- Amounts that round to "0 Kč" are no longer red or green, and an optional table column
  (Drawn, Prepaid, Prepayment fee, Refinance difference, Undrawn) appears only once a value
  rounds to at least 1 Kč, on screen and in both Excel exports (ADR 0178, #186, #220). A
  refinance a few tenths of a crown off the bank's payoff balance no longer shows a column
  of "0 Kč".

- Compare "Δ vs Base" no longer shows "+0,0 M Kč" for a gain that rounds to zero, and the
  scenario list no longer reads "rates +−1,0 pp" for a rate cut (ADR 0178, #146). The Czech
  summary declines the year word ("na 3 roky"); preset names are unchanged.

- Dates show a four-digit year, such as 01.01.0850 for an early stored date (ADR 0178, #263).

- On the Import page, the message that the files could not be checked against your saved
  data can no longer be closed (ADR 0175, #258). It stays until you choose the files again
  or the data changes, so a greyed-out Import button always shows why.

- The error log keeps OS and SQLite error codes, such as `os error 13` or `(code: 2067)`,
  so a pasted log line says what failed (ADR 0175, #258). Every other number is still
  masked. A Rust panic's message in the log is cut to 500 characters.

- A safety backup written before a restore or Clear sample never replaces an existing one
  of the same name (ADR 0175, #151). If two were made in the same second, the second action
  stops with a message instead of overwriting the first copy.

- Upcoming financing events on the same day, such as two flats' lease ends, now show in the
  portfolio's property order (by name) instead of a random order (ADR 0176, #207).

- A development loan that refinances an earlier loan and draws a tranche in its first month
  no longer counts that tranche as cash paid to you (ADR 0176, #288). Refinance cash is the
  new loan's principal less the balance it pays off; every tranche is new debt, as in later
  months. Cash to owner and levered IRR fall by the tranche in the handover year.

- A development loan that starts more than 90 days after the purchase date now counts as
  the loan that funded the purchase (ADR 0168). The Acquisition check no longer shows the
  whole loan as a gap. The "Value vs debt vs equity" chart shows the debt in the purchase
  year, beside the value. The loan's first draw is no longer counted as cash to you.

- A development flat under construction no longer inflates the returns (ADR 0166, #120). It
  now counts at its completed value, and its debt includes the loan tranches the bank has
  not paid yet ("incl. … not drawn yet" on the debt tiles). Interest and payments still run
  on the drawn part only, and LTV is unchanged. Bank draws no longer add equity, so the
  net-worth multiple, CAGR and levered IRR match a finished flat with the same loan (the
  review's probe: 13.9x down to about 6.1x).
  A development loan that starts after the projection start on a flat you already own now
  counts as debt from the start and is no longer booked as cash paid to you. The projection
  grid's Draws column is now **New debt**.

- Future purchases (ADR 0165, #126):
  - The Dashboard's equity-change chart shows a flat bought during the projection as
    **Purchases**, no longer as appreciation in its purchase year. The stack appears only
    when a purchase falls inside the projection.
  - A future purchase's fixed holding costs (tax, insurance, SVJ, other) are entered at
    today's prices and now inflate from today, as for every other property, instead of
    starting at today's prices in the purchase year. Its costs are a little higher, and
    cash flow and IRR a little lower.
  - A property not bought yet whose loan is already drawn (an off-plan loan drawn at
    contract) now counts that debt in total debt, net worth, LTV and the average rate.
    Its value still counts only from the purchase. Its row on Properties shows that debt.
  - The equity-change chart's subtitle reads "appreciation, purchases and debt".

- Keyboard and screen-reader gaps (ADR 0157, #128):
  - With more than five properties, the property selector on the Dashboard and Projections
    now moves focus into its list when opened. Arrow keys, Home, End, Space and Enter work,
    the list is one Tab stop, and Escape puts focus back on the selector. A multiple
    selection is named in the interface language.
  - One Escape closes only the top-most dialog, and About no longer opens over another
    dialog from the app menu.
  - Every page has one level-one heading (its title), and the headings below it no longer
    skip a level. The Settings tabs follow the tab pattern: arrow keys move between them,
    Enter or Space switches.
  - The edit/delete columns have a name for screen readers, and the loan warnings on a
    property's page are no longer announced as alerts on each visit.
  - Dark-mode red text and badges, and the N/A dash in totals rows, now meet 4.5:1 contrast
    on every row background, including a row under the pointer.
  - The accessibility scan now also checks axe's best-practice rules.

- A property not yet purchased no longer shows figures as if it were owned (ADR 0156,
  #126). Before, Properties and its page showed its whole value as equity, an LTV of 0 %
  "Conservative" and a negative NOI. Its Properties row now shows "—" with the purchase
  date under the name, and its page shows a **Not owned yet** panel (purchase date, price,
  acquisition loan) in place of the tiles until the as-of date, or the projection year it
  reads, reaches the purchase.

- Deactivated properties no longer mislead (ADR 0155, #127):
  - With every property deactivated, the Dashboard and Projections say "All N properties
    are deactivated" with a link to Properties. Before, the Dashboard said "No portfolio
    yet" and offered the first-run steps, and Projections showed a table of zeros.
    Scenarios shows the same note in place of the comparison; saved scenarios stay
    editable. Projections and Scenarios with no property at all show the empty-portfolio
    note instead of zeros.
  - A deactivated property's page no longer asks for refix terms or shows a Data check,
    and its note says the figures on the page show it as if it were still active.
  - A Dashboard filter that keeps every active property no longer reads "1 of 1
    properties" or "n of n properties".

- The **Could not open the database** screen says what happened and offers a step that works
  (ADR 0153, #115):
  - An upgrade that stops after some of its steps were saved says which version the database
    reached and names the pre-migration copy. Before, it said nothing was changed and that
    the previous app version still opens the database, but that version refuses it.
  - **Try again** appears only where a retry can succeed.
  - **Show data folder** opens the app folder in Finder.
  - For an unreadable record, **Restore a backup…** restores a JSON backup from the screen,
    after a safety copy, as in Settings.
  - Details are listed as "Records involved" only when they are records.
  - [docs/data-safety.md](docs/data-safety.md) explains how to start with a new database and
    restore a backup.
- The **As of** field, the **Today** button and the page subtitles show the date the figures
  are computed for (ADR 0150, #113). With a projection start in the future, the field showed
  today and Today was selected while every figure was for the projection start; a date
  picked before a change of the projection start or the horizon kept showing although the
  figures had moved to the nearest date in the window.
- **Properties** shows the same figures as **Property detail** at Today (ADR 0150, #113).
  Once the projection start is six months or more in the past, Property detail shows
  projection year Y1, while the Properties table showed the records in force today: the
  same flat had a different value, debt and LTV on the two screens. The Properties context
  line now names the projection year and its period, e.g. "as of 15.01.2027 (projection
  year Y1 · 2027, Jul 2026 – Jun 2027)".
- A projection start on the 29th–31st maps an **As of** date to the right projection year
  (ADR 0150, #113): with 31.08.2026, 28.02.2027 now shows year 1, as value growth and
  inflation count it, instead of the records in force.
- When the **As of** date shows the projection year a property is bought in, Property
  detail reads "purchased", not "pending", above that year's figures, and Properties drops
  its **Pending** badge (ADR 0150, #113).
- The restore confirm step dates a backup by the local calendar day, like its file name and
  the "Last backup" line (ADR 0149, #119). A backup made just after midnight (before 02:00
  in Prague in summer) showed the previous day.
- The **As of** field follows the day when the app stays open over midnight (ADR 0149,
  #119). At Today it kept showing yesterday, and leaving the field saved yesterday as a
  picked date.
- Dates before 01.01.1900 follow one rule (ADR 0149, #119). CSV import now refuses them,
  as the form already did, so a typo such as `1026-09-01` no longer imports as the earliest
  lease; the message names the earliest accepted date, in the form too. A database that
  already holds such a date keeps loading: a restore lists it and asks to **Restore
  anyway**, and the Data check lists it under **Needs attention** with a link to the
  record. A year below 100 is no longer read as 19xx anywhere.
- A backup with a value outside the ranges the forms accept, such as a 60-year fixation
  from an older version, is no longer refused (ADR 0148, #133). The confirm step lists the
  values and asks to **Restore anyway**. Before, the app refused its own exports and the
  safety copy it saved before a restore or Clear sample, so a restore could not be undone.
  A value above ten times the range (for example a 2 000-year horizon) is still refused.
- Restore checks a property's garage and active flags before anything is changed (ADR 0148,
  #133). A bad flag passed the confirm step, and the restore then failed with "A yes/no
  value is not valid" after the safety copy was saved; the issue table now names the
  record and column.
- A backup holding two property names that differ only in case or surrounding spaces
  ("Byt A", "byt a") is refused as a duplicate (ADR 0148, #133), as CSV import and the
  property form already match names. Before, it restored, and later CSV rows for either
  name went to one of them.
- A saved amount or rate is read only in the app's own decimal notation (ADR 0148, #133).
  Forms such as `0x10`, `1_000`, `+5` or `1e3` in a hand-edited backup are refused, as in
  CSV import; the very small or large values the app writes as `1e-7` still read.
- The Data check lists a saved value outside the range the forms accept, under **Needs
  attention**, with the value, the range and a link to fix it (ADR 0148, #133): a
  property's size, a mortgage's fixation or loan term, and on the Dashboard the projection
  horizon. Such values could come from an older version and were not shown anywhere.
- A crash in the app's core, including a failure to set up the window menu at start, is
  now written to the error log (ADR 0147, #122). Before, it reached only the terminal,
  which is not shown when the app is opened from Finder.
- The error log's folder is now private to your user (`0700`, files `0600`), as the
  README said (ADR 0147, #122). Only the app's data folder was restricted before.
- The error log masks every number, not only those of four or more digits, so a short
  amount such as `850 Kč` is not recorded (ADR 0147, #122). The bug form names what to
  replace in a pasted log excerpt: property and scenario names, record ids built from
  them, and folder paths.
- When Import cannot check the chosen files against your saved data, an error says so
  (ADR 0147, #122). Before, the Import button stayed greyed out with no reason.
- A backup file that cannot be read (an unplugged disk, a file not yet downloaded from
  iCloud) now says "The file could not be read" (ADR 0147, #122). It said the file was not
  a valid backup of this app, which could make you throw away a good backup. A failure to
  read your current data for the safety backup before a restore or Clear sample now says
  that the safety backup could not be saved, not that the action failed and was rolled
  back.
- The error log names where a failure happened (ADR 0147, #122). A failed reload after a
  save was logged as a failed save, and failures to restore a backup, load the sample or
  clear it were all logged as `BACKUP_FAILED`. They are now `RELOAD_FAILED`,
  `RESTORE_FAILED` and `SAMPLE_FAILED`.
- After moving to another page from the sidebar or the menu, keyboard focus is on the new
  page's content (ADR 0146, #131). Before, it fell back to the start of the window, so the
  next Tab went to "Skip to content" again and a screen reader was not told the page
  changed. Focus is not moved at startup, and focus a page sets itself (a dialog, a
  glossary term, a section) is kept.
- With saved data that breaks a calculation rule, the sidebar stays (ADR 0146, #131).
  Dashboard, Properties and Projections showed the invalid-data notice in place of the
  whole window, sidebar included, so Settings (to restore a backup) and Import could not
  be opened from the sidebar. The notice now shows inside the page, under its title. This
  holds for any page that fails to render.
- Moving to another page clears a crash notice (ADR 0146, #131). Before, the notice that
  replaced the window stayed when a menu shortcut (⌘1–⌘5, ⌘,) changed the page; only its
  own button cleared it.
- With saved data that breaks a calculation rule, Import opens again (ADR 0146, #131). It
  ran the full calculation only to list the property names, so it showed the invalid-data
  notice instead of the page that can load a corrected CSV. It now reads the names from
  the saved properties.
- Excel exports show text exactly as typed: a scenario named `+2 % rates` was exported as
  `'+2 % rates` (ADR 0145, #139). Text that starts with `=`, `+`, `-`, `@`, a tab or a
  carriage return now gets the Text cell format instead of an apostrophe, so re-entering
  it in Excel keeps it as text. A figure with no finite value (`NaN` or Infinity, for
  example a CAGR that cannot be computed) is an empty cell; before, it was written as
  `NaN`, which is not a valid number in the file.
- The Dashboard's financing panel names the period of its interest-saved figure: "Interest
  saved by prepayments over the loans' remaining life (nominal)" (ADR 0144, #172). Before,
  "Interest saved by prepayments (nominal)" next to "Total interest (Yrs 1–N)" read as the same N years.
  The figure is unchanged.
- Adding a valuation or lease with an end date no longer asks to end the previous
  open-ended record (ADR 0144, #121). For a lease, ending the previous one removed its
  rent from the months after the new lease ends. Adding an open-ended record still asks,
  as before (ADR 0099).
- A delete confirm in a property's valuations, leases and mortgages names the row, for
  example "Delete the valuation from 01.01.2026?" (ADR 0143, #132). Before, it asked only
  "Delete this record?". Every inline confirm (delete a property, a record or a scenario,
  deactivate a property) now moves focus to its Cancel button, and Cancel puts focus back
  on the button that opened it; a screen reader reads the question with the button. A
  failed scenario delete keeps the confirm open with the reason next to the buttons, as the
  other confirms do; before, it closed before the delete ran.
- In a property's valuations, leases, mortgages and holding costs, a click on another row's
  Edit or Delete while the form holds typed edits now asks first (Keep editing / Discard),
  as leaving the page does (ADR 0142, #132). Before, the edits were lost without a word.
  A form with unsaved edits in another panel does not make it ask, and keeps its edits.
- While Clear sample, the property form or the scenario form is writing, ✕ is disabled, and
  Esc and a click outside do not close the dialog (ADR 0142, #132). Before, ✕ could close it
  mid-write, so a failure had nowhere to show.
- A form save refused by an input rule shows its message once, in the form (ADR 0141,
  #125). Before, the banner at the top of the page repeated it and stayed after Cancel. The
  Assumptions form lists a rule on a field it does not show in its error summary. Adding a
  preset or duplicating a scenario, with no form open, still shows the banner.
- Editing a field clears its error in the record forms, Assumptions and the scenario form,
  as the property form already did (ADR 0141, #125). Before, the error stayed until the next
  save. The scenario Name is marked required, like the other required fields.
- A first loan taken out after the projection start on a property you already own now
  counts its principal as cash paid to you, in the year it is drawn (ADR 0134, #181). Its
  debt was already counted, but its money was not, so cumulative net cash flow and levered
  IRR were too low by the loan's principal. A development loan's tranches still do not
  count: they pay the builder.
- A future purchase whose loan was drawn before the projection start (an off-plan loan)
  now pays the principal that loan repaid before the projection start, together with the
  down payment (ADR 0134, #193). It showed as equity you had not paid for, so cumulative
  net cash flow and levered IRR were too high. A loan already refinanced before the
  projection start is not traced.
- LTV and the yields read **n/a** when the value is 0, instead of 0 % (ADR 0133, #129). A
  100 % value crash in a scenario, or a 0 Kč valuation, showed LTV 0,0 % in the
  "Conservative" band with the debt still owed, and yields of 0 %. The Dashboard and
  property tiles, the Properties table, the projection grid and the LTV charts' tooltip and
  table now show "n/a" with no band badge; the LTV line leaves a gap and the Excel exports
  leave the cell blank. With no value and no debt, LTV stays 0 %.
- Interest saved and the refinance difference (ADR 0130, #172):
  - **Interest saved by prepayments** is shown only when a prepayment repaid some
    principal and saved something; a prepayment that a later block replaced, one after
    payoff, or one on the day a new block starts no longer shows 0 Kč. When a maturity change takes effect only because of the prepayment, the
    figure would be negative: the property page and the Dashboard show "n/a: a recast
    depends on the prepayment" instead, and the Dashboard total leaves it out.
  - A planned refix (a later loan block) no longer makes the **Drawn** and **Draws**
    columns appear. The successor's principal less the balance it pays off shows in its
    own **Refinance difference** column, in the amortization table, the projection grid
    and both Excel exports. Optional columns appear from half a haléř, so a successor
    typed to the haléř shows no column.

- Loan schedule edge cases (ADR 0129, #135):
  - A prepayment or maturity change dated after the last payment due by the snapshot date
    now counts a development-loan tranche drawn earlier in that window. A 300,000 Kč
    prepayment was cut to the balance before the tranche, depending on the snapshot date's
    day.
  - A development loan's payment is interest-only when its due date is on or before the
    completion date, in the projection as in the history. The projection read it on the
    grid date, so a payment due just before completion could amortize.
  - A tranche dated after the loan's last-but-one payment is refused: the final payment
    would have repaid it in one shot.
  - The "Fixation ended" warning (property page and Data check) also shows when the next
    loan block leaves at least one payment at the assumed reset rate, with "from … until
    …".
  - An error raised for an invalid stored prepayment or maturity change names its row.

- Saving a form no longer rounds a stored rate it did not change (ADR 0131, #208). A rate
  imported or restored with more than six decimals (e.g. interest rate `0.03591234`) was
  rewritten to six (`0.035912`) by any edit of the same record. Forms now show and save the
  stored rate in full, as a percentage (`3.591234`).

- Assumptions that broke the maths are refused instead of showing `Infinity`, `NaN` or
  negative interest (ADR 0128, #114). The Assumptions page, the scenario form, the property
  form, CSV import and restore now check that:
  - the post-fixation reset rate lies within 0–100 %, like a loan's own rate;
  - growth, rent indexation, inflation and a property's growth overrides are above −100 %
    (an inflation of −100 % gave an infinite real net worth);
  - a scenario's rate shock keeps the reset rate within 0–100 %, and its inflation shock
    keeps inflation above −100 %; the scenario form shows this on the shock's field;
  - a value crash percentage is a finite number.

  Saving the assumptions is refused when the new value would break a saved scenario's
  shock; the message names the scenario. A scenario that broke the rule before the edit
  does not block it. Stored values are not changed: a value already outside these bounds
  shows the invalid-input message until it is corrected.

- A backup exported while a change was being saved could mix the data from before and
  after it: for example a new flat's valuation without the flat. Such a file could fail its
  own restore check, or restore with records missing, and the export still reported
  success. The export, and the safety backup before a restore or Clear sample, now read the
  whole database at one moment (ADR 0132, #138). A backup file now lists each record's
  fields in alphabetical order; every backup, old or new, restores as before.
- The **Reload** button on the "change may not be shown yet" banner could finish after a
  save made while it ran and put the older data back on screen, with the banner gone: the
  saved record seemed to vanish until the next change. Reload now waits for pending saves
  and shows what they wrote (ADR 0132, #138, #199).
- A property whose name has no Latin letters or digits (for example a Cyrillic name) was
  saved with an empty internal id. It showed in the list, but its page, its edit form, its
  "Open property" link and the Dashboard filter treated it as "no property", and a CSV file
  could not add its loans, valuations or rents. Such a property now works like any other
  (ADR 0127, #105).
- A new property gets a random internal id, from the property form and from a CSV import,
  instead of one made from its name (ADR 0127, #105). A Cyrillic name no longer gets an
  empty id. Names that differ only in punctuation or accents ("Byt 1" and "Byt-1",
  "Lipová 2" and "Lipova 2") no longer fail with "a record with the same internal id
  already exists".
- **Clear sample** deleted any property whose internal id was a sample one, so it could
  delete your own flat named after a sample street (for example "Dubová") with all its
  loans, leases and valuations. It now deletes a property only while it still has both the
  sample's id and its name ("Byt Javorova", "Byt Lipova", "Byt Dubova"). A sample flat you
  renamed counts as yours and is kept. The sample banner follows the same rule (ADR 0127,
  #101).
- After a restore, the sample banner no longer comes back over your own data. On a new Mac,
  the first launch fills in the sample; restoring your backup then kept the sample label,
  and **Clear sample** could delete your own flat if its internal id matched a sample one
  (for example a flat named "Lipová"). A restore now clears the sample label (ADR 0127,
  #101).
- Saving a form no longer rounds a stored amount it did not change (ADR 0131, #201). An
  amount imported, restored or typed with more than two decimals (e.g. own cash `1000.005`) was
  rewritten to two (`1000.01`) by any edit of the same record, such as a rename. Forms now
  show and save the stored amount in full.
- Headline KPIs no longer contradict their inputs in edge cases (ADR 0126, #129):
  - The net-worth multiple shows "—" when equity at the projection start is zero or less,
    instead of "0,00x" or a negative multiple (−31,19x after a deep crash at Today).
  - CAGR shows "—" when net worth at the horizon is zero or less, instead of "NaN %".
  - "Debt fully repaid" is the year from which debt stays repaid; debt drawn later moves it
    on, and it shows "—" while debt is still owed at the horizon.
  - A property or portfolio with no debt shows DSCR "—" with no "Shortfall" badge.
- A restore, Clear sample, Load sample or CSV import that went through but whose screen
  could not reload said it had failed and been rolled back, with the data unchanged. It now
  reports success, naming the safety backup, and the banner asks you to reload. A form save
  in the same case closes instead of refusing a retry as a duplicate, and the Assumptions
  page shows the values just saved (ADR 0125, #106).
- Scenarios now follow the same rules as the assumptions (ADR 0123, #107, #108):
  - The scenario form refuses a vacancy or a value crash outside 0–100 % and shows why on
    the field. A crash is entered as a positive number (20 = values fall by 20 %); "-20"
    used to be saved and then broke the whole Scenarios page until a restart.
  - A saved scenario that breaks a rule is left out of the compare and named above it,
    instead of breaking the page.
  - A fast double Return in the scenario form no longer saves the scenario twice.
- A scenario with an invalid creation date, restored from a hand-edited backup, stopped
  the app from starting. The app no longer reads that date, and restore now checks that
  every scenario in the backup can be read before it changes anything. A scenario that
  breaks a rule still restores and is left out of the compare until it is fixed, so every
  backup the app writes can be restored (ADR 0123, #107).
- One scenario the app cannot read no longer stops startup: it is listed on the Scenarios
  page with a Delete button (ADR 0123, #107).
- A property bought in the future whose mortgage started earlier (an off-plan flat, the loan
  drawn at contract and the purchase date set to the handover) now pays the loan's
  instalments before the handover. Their interest and principal, and any prepayment and fee,
  lower the cumulative net cash flow and the levered IRR in the years they are paid, and the
  interest counts in total interest. Before, those years were left out. The projection rows
  before the purchase stay empty (ADR 0124, #104).
- A valuation's "Valid to" date no longer changes the property's value. Before, once it
  passed, the value fell back to the purchase price or to an older valuation. The latest
  valuation now keeps governing, grown by appreciation, until a newer one replaces it; in a
  gap between two valuations the earlier one governs. The purchase price stands in only when
  a property has no valuation, and the Data check then says "No valuation is recorded"
  (ADR 0122, #110).
- The levered IRR no longer reports "No IRR between −90 % and +1000 %" when the cash flows
  break even exactly at −90 % or at +1000 %. A break-even exactly on a search bound (−90 %,
  +100 % … +1000 %) is now that rate, not a value next to it, and cash flows that break even
  on a bound and at a second rate show "No unique IRR" (ADR 0121, #185).
- The "first cash-flow-positive year" no longer names a year that earned nothing. With only
  properties bought in the future (or a Dashboard filter on them), it showed the first
  projection year; it now shows the first year whose net cash flow is above zero, or "—"
  (ADR 0121, #102).
- A development tranche paid out in the month of an agreed new instalment no longer leaves
  the loan with too low an instalment and a large final payment. That month still pays the
  agreed instalment, and the next payment is recalculated for the higher balance (ADR 0120,
  #109).
- Stat lists (the property page's Loan outlook, the Dashboard financing panel, Backup) no
  longer draw a short line under their last label (ADR 0117).
- A development loan completed after its last payment before the projection start, with no
  tranche in the first projection month, stayed interest-only to maturity and repaid
  everything at the end. It now starts amortizing from the first projection month (ADR
  0116).
- Loan prepayments and maturity changes (engine, ahead of the form):
  - A development tranche that lands on the last payment of a shortened term restores the
    contract term instead of being repaid at once.
  - A refinance that pays two identical prepayments charges each its own fee.
  - The as-of snapshot shows the lowered instalment in the month of a prepayment.
  - The Scenarios rate-shock note reads the maturity in force, so a loan repaid by a
    prepayment before its refix no longer counts as hit (ADR 0116, #32).
- Settings → Backup: the **Sample portfolio** panel no longer says the apartments were
  added on first launch. Its hint now reads "Fictional apartments to explore the app",
  also when the sample was loaded later (ADR 0115, #97).

- Guide and About explain the figures the way the model computes them. The net-worth
  multiple and IRR start from equity at the projection start, and the IRR ends with projected
  equity at the horizon (no selling costs or tax), not "the money you put in" and "the sale
  at the end". The principal check holds when every loan is repaid within the horizon and
  includes later draws. Net cash flow is a modelled estimate, not a bank-account record.
  Projected rent follows leases: gaps earn nothing and the last lease is treated as renewed.
  IRR and net cash flow say what they do not mean, and the Guide and the deactivate dialog
  say deactivating does not record a sale. About states the ±1 Kč test tolerance in every
  language instead of "to the cent" (ADR 0091, #16).
- Scenarios wording matches the model. The stress-preset hint says rate and inflation shocks
  revert after 3 years while a price crash is permanent. Shock inputs and the scenario list
  use percentage points ("pp", "p. b.", "п. п.") with a worked example (+2 pp turns 4.5 % into
  6.5 %). Crash timing 0 reads "Start" with the projection start date, and the form says
  "0 = projection start (date)". The compare hint says Base does not count toward the 3
  scenarios. The Nominal/Real lens toggle is now on the Scenarios page (ADR 0090, #15).
- Dashboard and Property detail labels say what the tiles show. With a future As-of date
  they name the projection year and its period ("Monthly equivalent — projection year
  Y5 · 2031 (Jul 2030 – Jun 2031)") instead of "current" or "today's lease". The As-of picker
  explains how the date maps to a projection year, or that past the horizon it shows the
  records in force on that date. The horizon tile names its end year ("Net worth in 2056
  (30-yr horizon)") (ADR 0088, #13).
- Real lens: the net-worth multiple and the cumulative net cash flow are now computed in real
  terms (base-date Kč) on the Dashboard and in Scenario compare, instead of staying nominal.
  The cumulative cash flow deflates each year by its own CPI. The hero tile reads "×N from
  projection start", Σ principal repaid is labelled "(nominal)" in the Real lens, and the
  Guide explains why a later Today snapshot reads slightly below nominal (ADR 0087, #11).
- Labels that depend on the projection horizon (Dashboard trajectory heading, cumulative net
  cash flow and principal-repaid KPI rows, Property detail projection title) show the
  configured horizon instead of a fixed 30 years; Czech and Russian year counts use the right
  plural form (ADR 0084, #12).
- Properties list: long property names are cut with an ellipsis (full name on hover and for
  screen readers). LTV, Net cash flow and DSCR now come right after the name. In narrow windows,
  Edit and Delete show as icons. Pinned columns show an edge shadow when the table scrolls
  sideways (ADR 0085, #17).
- Backup restore refuses a projection horizon, fixation, loan term or property size outside
  the range the forms and CSV import allow (1–100, 0–50, 1–50 years, 1–10 000 m²). Nothing is
  changed, and the issue table names the record, column and allowed range (ADR 0086, #38).

## [1.4.0] - 2026-10-03

First public release. Versions before 1.4.0 were developed in a private repository, so their
headings below have no tag links.

### Added

- The macOS release workflow attaches the signed `.dmg` to the GitHub release of each `v*` tag.

### Changed

- The built-in sample portfolio is fictional: new property names, addresses and sizes, and
  every money figure re-based. A fresh install seeds the new sample; existing databases are
  untouched (ADR 0081).
- Documentation, roadmap and contribution guide prepared for the public repository.
- The About dialog shows where to give feedback (GitHub issues) instead of an e-mail
  address (ADR 0082).

## [1.3.0] - 2026-10-02

### Added

- Every chart has a Table button that shows its values as a table, readable with the
  keyboard and a screen reader (ADR 0078).
- CI fails on any accessibility (axe) violation in the captured screens (ADR 0078).

### Changed

- Projected rent follows the leases month by month: a new lease's rent applies from its
  start, a gap between two leases earns no rent, and the last lease is treated as renewed
  (ADR 0080). Seed portfolio: cumulative cash flow 14,330,330 → 14,705,700 Kč, levered IRR
  6.15 % → 6.18 %.
- The Excel export's sheet names follow the UI language (ADR 0080).
- The database, its backups and the window-state file are private to your user: the app
  folder is `0700` and its files `0600`, fixed at every start (ADR 0080).

- The app's own menu items (About, Settings…, New Property…, View pages) follow the UI
  language (ADR 0078).

- CSV import refuses a fixation outside 0–50 years, a loan term above 50 years or a size
  outside 1–10 000 m², the same bounds as the forms (ADR 0076).
- The window title and the About page read "Real Estate Tracker", the app's name in the Dock
  and menu bar (ADR 0076).

- ⌘, (Settings) does nothing while a dialog is open, like ⌘N and ⌘1–⌘5 (ADR 0077).

- A loan draw dated on or after the loan's final payment date (start + term) is refused
  instead of being repaid in one go in the last month (ADR 0079).
- A scenario rate shock changes only payments due after the base date; a loan's past
  payments and today's balance stay as they are (ADR 0079).
- Levered IRR is found up to 1000 %, and shows "n/a" with the reason when the cash flows
  have no unique IRR, instead of a blank (ADR 0079).

### Fixed

- With the base date on a month end (e.g. 29 February), real-terms values count months on
  the same month-end grid as the projection, so the real snapshot matches the real
  projection row (ADR 0080).
- The Compare page's key figures are a real table with row and column headers for screen
  readers (ADR 0080).
- Scenarios created on the same day keep their creation order (ADR 0080).
- With the base date or a valuation on a month end (e.g. 29 February), the market value at a
  later date counts the clamped month end as a whole month, so it matches the projection
  (ADR 0079).
- At a refinance, a construction draw dated after the new loan's start is no longer paid
  off by the new loan (ADR 0079).
- Leaving a property page with an edited valuation, lease, mortgage or holding-costs form
  asks "Keep editing / Discard" instead of dropping the edit (ADR 0077).
- The About dialog can be scrolled with the keyboard (ADR 0077).
- The property form's required fields are announced as required to screen readers
  (ADR 0077).
- The Garage checkbox in the property form is visible and tickable in the app (ADR 0071).
- Adding a property saves its address and garage (ADR 0071).
- Editing an inactive property no longer re-activates it (ADR 0071).

## [1.2.0] - 2026-10-02

Hardening release from the 2026 refactor programme. Decisions are recorded in `docs/adr/`;
calculation changes are listed in the target change log (`.claude/rules/engine-parity.md`).

### Added

- **Contract maturity date** (optional) on a mortgage block, in the form and as a
  `contract_maturity_date` CSV column; the loan panel warns when the instalment implies a
  maturity more than a month away, when a fixation ended with no follow-on block, and checks
  every block of a refinance chain (ADR 0029, ADR 0030).
- **Year labels** show the projection year with its calendar year, "Y5 · 2031", in the grid and
  chart tooltips; the projection Excel export gains a Period column and localized headers
  (ADR 0022).
- **Startup error screen** with a translated explanation, the records involved, the log
  location, "Try again" and what to do next.
- **Pre-migration backups** — a verified copy of the database is written to the `backups`
  folder before every schema upgrade; a rotating error log (`~/Library/Logs/…/app.log`) with
  error codes and record ids, no financial values.
- **Menu shortcuts** — File ▸ New Property… (⌘N); View ▸ Dashboard / Properties / Projections /
  Scenarios / Import (⌘1–⌘5). ⌘W and the close button hide the window; the Dock icon shows it
  again; ⌘Q quits.
- **Window position remembered** — the window reopens at its last size and position.
- Glossary tooltips on LTV, DSCR, NOI and Effective income that open the Guide at that entry.
- "Discard unsaved changes?" when leaving Assumptions or closing a form modal with unsaved input.

### Changed

- **Mortgage calendar** — the fixed rate applies to the payment due on the fixation-end date
  and the reset applies from the next payment, keyed on each loan's own due dates; the final
  payment clears the balance (ADR 0021). The sample portfolio's cumulative net cash flow moves
  from 14,321,938.00 to 14,330,329.67 Kč.
- **Real terms** use a cumulative CPI index everywhere, so a temporary inflation shock deflates
  correctly — also in Scenario compare, which now honours the Nominal/Real toggle (ADR 0023).
- **Property value** grows by whole months from its latest valuation or purchase date, the
  same way in the snapshot and the projection (ADR 0032).
- **Development loans** — the instalment is derived from the required loan term (the field is
  read-only); tranches re-amortize in the month they land (ADR 0024, ADR 0031).
- **Refinancing** — a later mortgage block replaces its predecessor from its start date; net
  refinance cash counts in cumulative cash flow and IRR (ADR 0027).
- **As-of picker** offers only dates from the Projection start to the end of the horizon; a
  future as-of date shows the matching projection year on both Dashboard and Property detail
  (ADR 0019).
- Equity CAGR shows "—" when starting equity is zero or negative (ADR 0034); DSCR above 99×
  shows as ">99,00x" (ADR 0035).
- The Settings → Currency tab is removed; amounts always show in Kč (ADR 0058).
- Excel export cells hold the values the app displays (ADR 0010); exports and CSV templates use
  a native save dialog with saved / cancelled / failed outcomes.
- Backup files carry the database schema version; older backups still restore. The backup file
  name uses the local date.
- Amounts are coloured only where the sign carries meaning; LTV and DSCR pills show the band
  word next to the number; charts no longer plot year-0 flows as 0.
- About shows the source and e-mail addresses as plain text.
- The app targets Apple Silicon Macs with macOS 13 or later (ADR 0063).

### Fixed

- **Invalid inputs are rejected everywhere** — forms, CSV import and restore refuse rows the
  engine cannot compute (negative amounts, rates out of range, an instalment below the monthly
  interest, a draw on or before the loan start, two loans starting the same day…) with a
  translated message naming the field, instead of producing NaN or hanging (ADR 0017,
  ADR 0036–0038).
- **Database rules** — duplicate names, overlapping records, negative amounts and broken
  references are refused by the database itself, with a translated message instead of
  SQLite's raw text; an upgrade aborts, leaving the database unchanged, if existing data breaks
  the new rules.
- **Writes are transactional** — CSV import, restore and other multi-step writes either fully
  happen or not at all (ADR 0014).
- **Restore** checks the whole file first (size ≤ 20 MB, schema version, every row, unknown
  columns) and changes nothing on failure; the confirm step shows the backup date and row
  counts; a verified safety backup is written first and the restore aborts if it fails
  (ADR 0052). A crafted backup can no longer run SQL.
- **CSV import** is all-or-nothing, rejects files over 2 MB / 5,000 rows, Czech-Excel files
  (`;`, decimal comma, Windows-1250) and malformed values with messages naming row and column;
  property names match case-insensitively (ADR 0049, ADR 0053). After a successful import the
  files are cleared.
- **Exports are atomic** — a file is written to a temporary name and moved into place, so a
  failed save never leaves a partial file. Cancelling the backup save dialog no longer reports
  "Backup downloaded".
- **Sample portfolio only on first run** — deleting every property or restoring an empty
  backup no longer brings the sample flats back (ADR 0016).
- Saving holding costs for a property without a holding-costs row now saves them.
- Form dates reject impossible dates and years before 1900.
- Renaming a scenario updates Scenario compare at once.
- A value that rounds to zero shows without a minus sign.

### Accessibility

- Every form field has a programmatic label, `aria-invalid` and linked error text; required
  fields are marked and messages state the expected format.
- Modals trap focus and return it on close; Return saves a form; scrolling tables are
  keyboard-focusable regions; property names are buttons.
- Text colours meet 4.5:1 contrast; charts skip their entry animation with "Reduce motion".
- Translation sweep across en/cs/ru, including plural forms.

### Security

- Least-privilege permissions (file dialogs and writes moved into Rust; no fs/dialog access from
  the webview), strict Content Security Policy, a navigation guard, and an ad-hoc-signed Apple
  Silicon build with the hardened runtime (ADR 0009, ADR 0063, ADR 0064). See
  `docs/release.md`.
- `exceljs` dependency advisories resolved by pinned overrides (ADR 0015).

## [1.1.0] - 2026-07-02

### Added

- **Drag-and-drop CSV import** — drop a CSV file directly onto the Import page pickers.

### Changed

- Consolidated dialog UI into a shared `Modal` component, used by `PropertyFormModal` and
  `ScenarioForm`.
- Internal refactor: extracted pure form/validation logic to `src/ui/model`, Tauri IO
  orchestration to `src/data/backup.ts`, and split oversized page/engine functions into named
  helpers. No behavior change — verified byte-identical against the parity suite.

### Fixed

- Scroll position now retained across route/property changes.
- Dashboard `+1y`/`+5y` presets step from today instead of a stale base date.

## [1.0.0] - 2026-06-30

First stable release. A local-first, offline macOS desktop app: a rental-apartment portfolio
tracker with 30-year nominal/real projections, charts, KPIs, and what-if scenarios.

### Added

- **Financial engine** — pure, deterministic amortization, projections, metrics, growth, and
  scenario logic, with parity tests to the cent (±1 Kč / ±0.0001).\*
- **Data layer** — SQLite persistence with migrations, mappers, seed data, effective-dated
  valuations and leases, and dynamic 1..N properties.
- **CSV importer** for four entity types (canonical import path).
- **JSON backup / restore** — full database export and versioned restore.
- **Excel export.**
- **Dashboard** — KPI tiles, charts, and an as-of-date lens.
- **Properties** — list and per-property detail views.
- **Projections** — dense 30-year projection tables.
- **Scenarios** — scenario table, compare view, and stress presets (override Assumptions only).
- **Settings** — Assumptions, Currency, and Backup/Restore tabs.
- **Guide** — built-in domain glossary.
- **Multi-language UI** — English, Czech, and Russian.
- **Theming** — light, dark, and system themes.

### Notes

- The macOS `.dmg` is **unsigned / not notarized**. On first launch, right-click the app and
  choose **Open** to bypass Gatekeeper.
- Offline only — no network calls, analytics, or cloud services.

\* _"To the cent" meant within the ±1 Kč parity tolerance (±0.0001 for ratios), not to the
haléř. Note added 2026-10 (#30)._

[Unreleased]: https://github.com/vlastimilbures/real-estate-tracker/compare/v1.6.0...HEAD
[1.6.0]: https://github.com/vlastimilbures/real-estate-tracker/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/vlastimilbures/real-estate-tracker/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/vlastimilbures/real-estate-tracker/releases/tag/v1.4.0
