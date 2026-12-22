# Architecture

How the app works end to end: where data comes from, how it starts, how an edit reaches the
disk, and what happens when something fails. It names files and symbols so you can jump to
the code; the code and the ADRs it cites are the authority. For the rules themselves see
[CLAUDE.md](../CLAUDE.md) §4–§5; for the product see [SPEC.md](../SPEC.md).

## 1. Layers and data flow

The layer diagram is in [README.md#architecture](../README.md#architecture). Data flows one
way: **SQLite → data (mappers) → state → engine → state → ui/model → ui**, and edits flow
back as store actions. `.dependency-cruiser.cjs` enforces the layer map (ADR 0072, amended by
ADR 0171, ADR 0244 and ADR 0294; `pnpm depcruise`); the rule names below are its own.

- **`src/engine/`**: pure finance. Typed, branded inputs (`Portfolio`, `Assumptions`,
  `Scenario` in `src/engine/types.ts`) in, outputs out; no IO, no clock. It imports only
  `src/lib/money.ts` and `src/lib/rules.ts` (`engine-pure-layers`, `engine-pure-packages`,
  `engine-no-platform`, `lib-rules-pure`).
- **`src/data/`**: SQLite access behind one interface, `Sql` (`src/data/sql.ts`):
  repositories, migrations, seed, backup, the load (`loadState.ts`) and the mappers
  (`mappers.ts`, with shape guards in `guards.ts`) that turn rows into engine inputs. It
  never imports state, ui, import or React (`data-no-upper-layers`, `data-no-ui-lib`); old
  migration steps are frozen (`migrations-frozen`).
- **`src/import/`**: CSV parse (`csv.ts`) and the pure import plan (`plan.ts`) on top of
  data; `csvImport.ts` reads and writes (`import-layer`).
- **`src/platform/`**: the only place that calls Tauri (`tauri-api-in-platform`): the typed
  command map (`commands.ts`), the DB commands (`dbCommands.ts`), `CommandError`
  (`commandError.ts`), file save, menu events, the log line. The SQL plugin's `load` and
  `select` stay in the data adapter `src/data/tauriSql.ts`.
- **`src/state/`**: the Zustand stores and the facades the UI uses
  (`portfolioStore.ts`, `backup.ts`, `csv.ts`, `platform.ts`, `diagnostics.ts`), plus the
  memoised engine (`useEngine.ts`, `engineModel.ts`). It never imports ui (`state-no-ui`).
- **`src/ui/model/`**: pure shaping of engine output for charts, tables and texts
  (`ui-model-pure`). **`src/ui/`** renders; it reaches data, import and platform only
  through `src/state` (`ui-no-data`). State and UI may import _types_ from any layer.
- **`src/lib/`**: decimal setup, shared input rules, day helpers and display formatting;
  it imports no app layer and no Tauri (`lib-no-app-layers`, `lib-no-tauri`).
- **`src/i18n/`**: the typed dictionaries, a leaf that imports only engine types; each
  dictionary loads on demand through `src/i18n/index.ts` (`i18n-leaf`, `i18n-engine-types-only`,
  `i18n-dictionaries-lazy`).

The Rust shell (`src-tauri/src/`) owns every write, every file dialog and every file the app
writes; its commands are listed once in `command_list.rs` and typed for the webview in
`src/platform/commands.ts`.

## 2. Startup

1. **Mount.** `App` (`src/ui/App.tsx`) calls the portfolio store's `init` in an effect and
   shows the loading screen while `status` is `idle` or `loading`.
2. **Open.** `init` (`lifecycleActions` in `src/state/portfolio/store.ts`) calls the
   injected opener, `defaultOpen` (`src/data/open.ts`): `openTauriSql()` loads
   `sqlite:portfolio.db` through the SQL plugin. (A dev build with `VITE_E2E=1` outside
   Tauri opens an in-memory sql.js database instead, for Playwright and `ux:capture`; it is
   dead code in the shipped bundle.)
3. **Migrate.** `migrate` (`src/data/migrations/index.ts`):
   - `checkIntegrity` runs `PRAGMA integrity_check`; anything but `ok` is `DB_INTEGRITY`.
   - `refuseUnsupported` refuses, before writing, a database newer than `SCHEMA_HEAD`
     (`DB_NEWER`) or older than the version 8 baseline (`DB_TOO_OLD`, ADR 0230).
   - A new database gets the frozen version 8 schema in one step (`BASELINE`,
     `migrations/baseline.ts`), then steps 9 onwards (`migrations/steps.ts`).
   - An existing database with pending steps first gets a verified copy,
     `pre-migration-v<from>-to-v<to>-<stamp>.sqlite` (`safetyCopy` → `db_backup`,
     `src-tauri/src/db.rs`); without it nothing is migrated (`MIGRATION_BACKUP_FAILED`). What a user does with those
     copies: [docs/data-safety.md](data-safety.md).
   - Each step commits in one transaction with its `schema_migrations` row. A failed step
     throws `MIGRATION_FAILED` with `upgrade: { from, reached, stoppedAt, backupPath }`, so
     the screen can say how far it got (ADR 0153).
4. **Seed.** `seedIfEmpty` (`src/data/seed.ts`) writes the sample portfolio on the first run
   only, in one transaction with the `sample_seeded` and `sample_active` flags (ADR 0016).
   Once the flag is set, an empty portfolio stays empty; a lost assumptions row is not
   re-created (ADR 0252).
5. **Load and map.** `refresh` → `loadState` (`src/data/loadState.ts`) reads every table in
   one point-in-time snapshot (`selectSnapshot` → `db_select_snapshot`) and maps each row
   with `rowTo*` (`src/data/mappers.ts`). The guards (`src/data/guards.ts`, ADR 0048) check
   shape only (a finite decimal text, a real date, a number) and throw `ROW_INVALID` naming
   table, id and column; value rules stay with the engine. An unreadable scenario is
   `SCENARIO_INVALID` (ADR 0231).
6. **Ready.** `status` becomes `ready`; `App` renders the page inside `PageBoundary` and
   `ErrorBoundary` (ADR 0146).
7. **Compute.** Pages call `useEngine`, `useProjections`, `usePropertyEngineResult` and
   `useScenarioComparison` (`src/state/useEngine.ts`). `getEngineModel`
   (`src/state/engineModel.ts`) keeps one model per loaded `portfolio` and `assumptions`
   object. It builds each view on first read and keeps it per as-of date, filter and
   scenario set (up to 16 entries each), so unchanged data is not recomputed; a reload that
   replaces them starts a new model. The as-of date is the picked date or today, never before `baseDate`
   (`engineAsOf`, ADR 0019).

Any throw in steps 2–5 sets `status: startupFailed` with `toWriteError(e)` and
`toStartupError(e)` (`src/state/portfolio/startupError.ts`), logs it under `STARTUP`, and
`App` shows `BootFailure` (section 4).

## 3. The write path

```text
form / page ──store action──▶ write queue ──▶ op(sql) ──▶ execute / transaction ──▶ db_execute / db_transaction (Rust)
                                                 │
                                                 └─▶ markChanged ─▶ reloadAfter ─▶ refresh ─▶ new portfolio ─▶ engine recompute
```

- **Actions.** Every edit is a portfolio store action (`propertyActions.ts`,
  `entityActions.ts`, `scenarioActions.ts`, `wholeDb.ts` in `src/state/portfolio/`). Input
  rules run first, inside the queued op, against the loaded data with the edit in place
  (`src/state/portfolio/rules.ts`); a broken rule throws `EngineInputError` before anything
  is written.
- **One queue.** `createWriteRunner` (`src/state/portfolio/writeRunner.ts`) wraps one
  `createWriteQueue` (`writeQueue.ts`): each job starts after the previous one settled, so
  writes land in call order and a reload never interleaves with a write. `writesRunning`
  counts queued and running writes; row actions are disabled meanwhile (ADR 0253). The CSV
  preview and Try again wait in the same queue.
- **Three runners.** `mutate` (forms and row actions) never throws and returns a
  `MutationResult`; `exclusive` rethrows for callers with their own typed errors; and
  `replaceData` is `exclusive` for whole-database replacements (restore, load or clear
  sample).
- **Into SQLite.** The caller picks the call: `run` (`src/data/repositories.ts`) sends one
  statement through `Sql.execute` and several through `Sql.transaction`; migrations, the
  first-run seed, import and restore write through `transaction`. In the app, `tauriSql` maps `execute`
  to `db_execute` (ADR 0270) and `transaction` to `db_transaction` (ADR 0014). Both run in Rust on the SQL plugin's
  own pool (`src-tauri/src/db.rs`, `execute_one`, `run_atomic`): all statements commit or
  none does. The plugin itself is granted only load and select. `execute` refuses
  `BEGIN`/`COMMIT` text, because each plugin call may use another pooled connection.
- **After the write.** `markChanged` sets the "changed since backup" flag (best effort,
  ADR 0110), then `reloadAfter` re-runs `refresh`. A new `portfolio` object means a new
  engine model, so every screen recomputes. A failed write still reloads, so memory matches
  the disk.
- **Saved but not read back (ADR 0228).** If the reload after a committed write fails,
  status becomes `readBackFailed` and `App` stops on the error screen, which says the
  change was saved. Writes queued behind it are refused (`writesRefused`,
  `src/state/portfolio/status.ts`) and named on the screen (ADR 0255). Try again only
  re-reads; it does not migrate or seed.

**Import** (`importCsv` in `wholeDb.ts` → `src/import/csvImport.ts`): the stored rows are
read once, each CSV row is matched to a property by name (ADR 0049) and classed as add,
update or unchanged (ADR 0290), the merged result is checked against the engine rules, and
the plan built at the click is written in one transaction, or nothing is written
(ADR 0229).

**Backup and restore** (`src/data/backup/backupFiles.ts`): `exportBackup` writes the whole
database as JSON through the save dialog. `chooseRestoreFile` has Rust open the file and
refuse an oversized one, then parses and checks it completely before the confirm step.
`confirmRestore` writes a verified safety copy first (`writeSafetyBackup` →
`write_app_backup`; temp file, read back, rename: ADR 0052, ADR 0064, ADR 0175), then
replaces everything in one transaction. From the startup screen, restore is allowed only
after a read failure (`restoreAtStartupAction` in `wholeDb.ts`, ADR 0153, ADR 0231). Where
the files live and how a user restores: [docs/data-safety.md](data-safety.md).

## 4. Errors and logging

| Error                                                     | Raised by                                               | Carries                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AppError` → `{ code, detail }`                           | every Rust command (`src-tauri/src/error.rs`)           | a stable code; a constraint failure also sends `constraint` (its kind, with table and columns or the CHECK name; never values). ADR 0270                                                                                                                                                                                                                                             |
| `CommandError`                                            | `call` in `src/platform/commands.ts` (`toCommandError`) | `code` from `COMMAND_ERROR_CODES` (`src/platform/commandError.ts`, tested against `error.rs`), `detail`, `constraint`                                                                                                                                                                                                                                                                |
| `DataError`                                               | data layer (`src/data/errors.ts`)                       | `DataErrorCode`: `DB_INTEGRITY`, `DB_NEWER`, `DB_TOO_OLD`, `MIGRATION_BACKUP_FAILED`, `MIGRATION_FAILED`, `ROW_INVALID`, `ROW_MISSING`, `SCENARIO_INVALID`. `details`: table, id and column for the row codes; the versions for `DB_NEWER`; the check's lines for `DB_INTEGRITY`; the driver's or Rust's text for `MIGRATION_*`. `upgrade` (ADR 0153) and `failedCommand` (ADR 0271) |
| `EngineInputError`, `RangeRuleError`, `ScenarioRuleError` | engine rules and pre-write checks                       | the broken rules, for the form's fields (ADR 0141)                                                                                                                                                                                                                                                                                                                                   |

- **To the UI.** `toWriteError` (`src/state/writeError.ts`) folds any of these into a
  `WriteError`: `input`, `constraint`, `data` or `other`. The UI translates it with
  `describeWriteError` (`src/ui/model/writeError.ts`): a constraint failure is named by
  its table and columns or its CHECK name, never by SQLite's text; only an unclassified
  (`other`) failure shows its underlying text. Edit and whole-database actions never
  reject: they resolve with a `Result` (`refresh` does rethrow, to its callers in the
  store).
- **Startup screen.** `BootFailure` (`src/ui/components/BootFailure.tsx`) shows a
  `startupFailed` or `readBackFailed` status. `bootView` (`src/ui/model/bootFailure.ts`)
  decides what it offers: Try again only where a retry can succeed, Restore only for a read
  failure (`READ_FAILURES`: `ROW_INVALID`, `SCENARIO_INVALID`), and always Show data
  folder (ADR 0153).
- **Log.** `logFailure` (`src/data/errorLog.ts`) writes one line per failure through the
  `log_error` command to `app.log` (ADR 0147). The code is the `DataErrorCode` or
  `<SITE>_FAILED`; the context starts with the Rust code when there is one. Numbers in free
  text are masked by `maskNumbers`, except OS and SQLite error codes (ADR 0175, ADR 0277).
  Nothing leaves the machine.

## 5. UI conventions

Two conventions every component follows: what it reads, and where each outcome is shown
(ADR 0154, ADR 0261).

### What a component reads

How a component gets the dictionary, the lens and the stores (owner decision
2026-11-26):

1. **Dictionary.** A component calls `useT()`; `t` is never a component prop. A
   component that needs the UI language itself (`DateCalendar`'s locale) reads it with the
   language selector. A plain text-building function may take `t` (`startupText(t, e)`,
   `mortgageColumns(t)`).
2. **Lens.** The component that owns the lens toggle (`PageFrame`'s header) reads and sets
   `mode`; a page reads `mode` from the UI store once, and a child that needs it takes it
   as a prop. There is no `useMode()` hook.
3. **Stores.**
   - Display components (primitives, charts, tables, cells, inputs) take data and
     callbacks as props and do not read the stores.
   - A component that owns an app-wide interaction may read the stores with selectors and
     writes only through store actions: the shell and layout, error boundaries, app-wide
     dialogs and banners, navigation links, form modals, the export button, and shared
     controls wired to an app-wide action: the edit guard, the write queue, or opening the
     Guide (`EntityPanel`, `RowActions`, `MetricLabel`).
   - A new component is a display component unless it owns such an interaction.
   - Pages and `src/ui/hooks` read the stores with selectors and write through store
     actions.

### Where a result is shown

Each outcome is shown once, in one place (ADR 0141, ADR 0154, ADR 0261):

1. **On the field.** An input-rule refusal that names a field the form shows marks that
   field.
2. **Where it was started.** Any other failure of an edit shows in the control that started
   it: the form's line above its buttons, the confirm row, or next to Activate. In
   Assumptions, only an input-rule error that names no field shown there goes to its
   error summary; its other failures follow rule 3. The store puts nothing in the page
   banner. In a form, a field's message goes with an edit to that field, and the form's
   own line with the next edit to any field or the next Save (ADR 0262). Every form takes
   its submit state from `useFormSubmit` and registers unsaved input with `useLeaveGuard`.
3. **The banner when there is no such place.** An action with no place of its own (Keep
   exploring, a preset, Duplicate, an Assumptions save failing on no input rule) puts its
   failure in the page banner (PageFrame) with `showError`.
4. **The failure area for whole-database actions.** Import, restore, Load sample, Clear
   sample and backup export show their failure in the failure area under the banner
   (`OutcomeRegions`). Exceptions: the Clear sample dialog shows its own failure in the
   dialog, the CSV preview and a refused plan show in the import page, and a failure at
   start-up shows on the start-up screen.
5. **Success as a toast, notice or report.** An edit whose result is already on screen
   needs nothing; one that is not says so in a toast (an Assumptions save, a scenario
   added from a preset or deleted). A restore leaves a notice, an import its report.
6. **Store actions never throw.** Every store action that returns a promise resolves with a
   result (`Result<T, E>`, `MutationResult`); the caller branches on `ok` and needs no
   `catch` (`src/state/__tests__/portfolioStoreWrites.test.ts`, "no store action rejects").

## 6. Current rule per area

Where an area's rule is restated as one current record, read that record first; the
records it replaces are history.

| Area                           | Current rule                                                                                             |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Prepayments and recasts        | [ADR 0273](adr/0273-prepayments-and-recasts-current-rule.md)                                             |
| Sections (page layout)         | [ADR 0274](adr/0274-sections-current-rule.md)                                                            |
| Data check                     | [ADR 0275](adr/0275-data-check-current-rule.md)                                                          |
| App commands and error codes   | [ADR 0270](adr/0270-error-codes-from-rust.md)                                                            |
| Layer map                      | [ADR 0072](adr/0072-layer-map-platform-and-type-edges.md), amended by 0171, 0244 and 0294                |
| Atomic writes                  | [ADR 0014](adr/0014-rust-transaction-command.md)                                                         |
| Read-back failure              | [ADR 0228](adr/0228-read-back-failure-stops.md)                                                          |
| Startup failures               | [ADR 0153](adr/0153-honest-startup-failures.md)                                                          |
| Schema baseline                | [ADR 0230](adr/0230-schema-starts-at-version-8.md)                                                       |
| Decision gate and record rules | [ADR 0001](adr/0001-behaviour-change-gate.md), [ADR 0272](adr/0272-current-rule-likelihood-ui-rounds.md) |

Every other decision: [docs/adr/README.md](adr/README.md).
