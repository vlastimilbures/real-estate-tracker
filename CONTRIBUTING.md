# Contributing

Thanks for your interest! Bug reports, ideas and pull requests are welcome — please open an
[issue](https://github.com/vlastimilbures/real-estate-tracker/issues) first for anything larger
than a small fix, so we can agree on the approach. The project is maintained by one person,
so reviews may take a few days.

These notes cover setting up, the checks every change must pass, how commits are written and
how decisions are made. The hard engineering
rules (pure engine, decimal money, one-way data flow) are in [CLAUDE.md](CLAUDE.md) §4–§5 and
apply to human and AI-assisted changes alike.

## Setup

1. Install the Xcode Command Line Tools (`xcode-select --install`) and Rust via
   [rustup](https://rustup.rs). `rust-toolchain.toml` pins the Rust version and installs
   `rustfmt` and `clippy` on first use.
2. Use Node ≥ 24 and pnpm ≥ 11.5 (`package.json` → `engines`, `packageManager`;
   `corepack enable` provides the pinned pnpm).
3. `pnpm install --frozen-lockfile` — the lockfile is authoritative; `prepare` installs the
   husky git hooks.
4. `pnpm tauri dev` runs the app. It opens the real database in
   `~/Library/Application Support/com.bures.realestate-tracker/`: if you keep real data there,
   **export a backup first** (Settings → Backup & Restore). There is no separate development database.

For UI work without touching the real database, `pnpm ux:capture` renders every screen in
a plain browser against an in-memory, synthetic seed (sql.js, frozen clock) and runs an axe
scan; the Playwright smoke tests use the same in-memory adapter (`src/e2e/browserSql.ts`,
reached only through the `VITE_E2E` gate). A UI PR's before/after proof diffs one branch
capture against a shared, cached capture of main (`pnpm ux:baseline`, then `UX_AXE=0
pnpm ux:capture` and `pnpm ux:diff`; see [Proving a UI
change](ux-capture/README.md#proving-a-ui-change)).

## Checks

A change is done when `pnpm check` passes. It runs these gates in order and stops at the
first failure (the list is `scripts/gates.mjs`; `pnpm gates:docs` regenerates the tables
below, the scheduled runs included). CI runs the same commands on Linux, and the built-menu
test on a macOS runner, because the Linux run skips it.

<!-- gates:start -->

| `pnpm check` runs                                                                | What it checks                                                                                        |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `pnpm exec prettier --check .`                                                   | Prettier formatting                                                                                   |
| `pnpm typecheck`                                                                 | TypeScript strict: the app, the strict config, ux-capture and the Node config                         |
| `pnpm lint`                                                                      | ESLint with zero warnings (engine purity, function sizes); comment references; stylesheets (lint:css) |
| `pnpm depcruise`                                                                 | layer rules, no runtime cycles                                                                        |
| `pnpm depcruise:baseline-check`                                                  | the layer-violation baseline never grows against origin/main                                          |
| `pnpm lint:size:baseline-check`                                                  | the function-size baseline never grows against origin/main                                            |
| `pnpm knip`                                                                      | no unused files, exports or dependencies                                                              |
| `pnpm knip:prod`                                                                 | the shipped app only: an export only tests use is dead                                                |
| `pnpm adr:check`                                                                 | the ADR index is current, Amends / Supersedes links paired                                            |
| `pnpm test:coverage`                                                             | full suite + per-folder coverage floors (includes test:parity)                                        |
| `pnpm coverage:ratchet`                                                          | no folder's measured coverage below its floor                                                         |
| `cargo fmt --check --manifest-path src-tauri/Cargo.toml`                         | Rust formatting                                                                                       |
| `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` | Rust lints, warnings are errors                                                                       |
| `cargo test --manifest-path src-tauri/Cargo.toml`                                | Rust integration tests                                                                                |

`pnpm check:release` adds the dependency audits, which CI runs too:

| Command                                | What it checks                                                              | Why not in `pnpm check`                                                    |
| -------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm audit --prod --audit-level=high` | production dependencies have no high advisory                               | needs the network, and a new advisory fails a change that did not cause it |
| `(cd src-tauri && cargo audit)`        | Rust dependencies have no advisory (ignores in src-tauri/.cargo/audit.toml) | needs the network, and a new advisory fails a change that did not cause it |

CI also runs:

| Command                                                                                                                                             | What it checks                                                                                         | Why not in `pnpm check`                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `pnpm exec vite build`                                                                                                                              | the production frontend build                                                                          | slow; the release builds the app anyway                                  |
| `status=0; grep -rlE 'sql-wasm\|initSqlJs' dist/assets \|\| status=$?; [ $status = 1 ]`                                                             | sql.js stays out of the bundle (no match passes; a match or no dist/assets fails)                      | needs the build; scripts/release-macos.sh checks its own bundle          |
| `TZ=Pacific/Pago_Pago pnpm test`                                                                                                                    | the suite in UTC−11                                                                                    | a second full run of the suite                                           |
| `TZ=Pacific/Kiritimati pnpm vitest run src/lib src/ui src/state`                                                                                    | the layers that read local time, in UTC+14                                                             | a second run of those tests                                              |
| `UX_RUN_ID=ci UX_LANG=en UX_THEME=both UX_VIEWPORT=1280x800,min pnpm ux:capture && pnpm ux:axe-check ci`                                            | axe scan of every captured screen: English, light and dark, two window sizes (ADR 0078)                | slow (six CI shards); run it after UI work                               |
| `UX_RUN_ID=ci-i18n UX_LANG=cs,ru UX_THEME=light UX_VIEWPORT=1280x800,1200x800,min pnpm ux:capture --grep @layout-i18n && pnpm ux:axe-check ci-i18n` | the layout screens in Czech and Russian: nothing clipped or covered, axe clean (ADR 0158)              | slow (six CI shards); run it after UI work                               |
| `bash scripts/check-vendored-sqlx-sqlite.sh`                                                                                                        | Cargo.lock uses the vendored sqlx-sqlite, crates.io 0.8.6 plus one line (ADR 0196)                     | downloads the published crate                                            |
| `cargo build --manifest-path src-tauri/Cargo.toml`                                                                                                  | the Rust shell builds                                                                                  | the release builds the app anyway                                        |
| `cargo test --manifest-path src-tauri/Cargo.toml --test menu_built`                                                                                 | the AppKit menu as built matches src-tauri/tests/menu_built.txt, on a macOS runner (fails if it skips) | `pnpm check` runs it on a Mac (cargo test); the Linux CI runner skips it |

Scheduled runs (`nightly.yml`, `e2e.yml`):

| Command                                                             | What it checks                                                             | When    |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------- |
| `pnpm mutation`                                                     | Stryker mutation score on the engine                                       | Weekly  |
| `pnpm bench --outputJson bench.json && pnpm bench:check bench.json` | engine performance budgets (`pnpm bench:check`)                            | Nightly |
| `FC_RUNS=2000 pnpm exec vitest run`                                 | every fast-check property test with a new seed                             | Nightly |
| `pnpm coverage:ratchet --raise`                                     | lists, in one issue, each coverage floor more than 3 points below measured | Nightly |
| `pnpm test:e2e`                                                     | Playwright smoke tests (optional, ADR 0006; e2e.yml)                       | Nightly |

<!-- gates:end -->

The release (`scripts/release-macos.sh`) runs `pnpm check:release`.

A change is also done only when the [docs impact checklist](docs/README.md#docs-impact-checklist)
passes; which document owns what is in the [documentation map](docs/README.md#who-owns-what).

**Git hooks** (husky + lint-staged): on commit, staged files are formatted (`.mjs`, `.cjs`
and `.html` included), linted (`.mjs` and `.cjs` included, not `.html`; `.css` with
stylelint) and, for `.ts` / `.tsx` files under `src/`, their related Vitest tests run; on
push, the full typecheck, `pnpm depcruise`, `pnpm knip`, `pnpm knip:prod` and
`pnpm adr:check` run. A green CI run is required to merge — do not bypass the hooks. A test
or script that runs git needs the [git-in-tests](docs/dev/testing.md#git-in-tests) setup.

How the test suites work (coverage floors, test refactors, the test clock, property,
mutation, performance, accessibility, E2E and Rust tests) is in [testing](docs/dev/testing.md);
the lint and baseline tooling (stylesheets, comment references, layer map, function-size
baseline) is in [tooling](docs/dev/tooling.md).

### Function size and complexity

ESLint caps every function in `src` (tests excluded) by length (`max-lines-per-function`,
blank lines and comments not counted) and `complexity`. The limits live in
`scripts/size-limits.mjs`:

| Zone                          | Lines | Complexity |
| ----------------------------- | ----- | ---------- |
| Components (`src/**/*.tsx`)   | 150   | 15         |
| Other code (`src/**/*.ts`)    | 80    | 12         |
| Engine (`src/engine/**/*.ts`) | 60    | 10         |

Functions over a limit when the rules arrived are baselined in `function-size-baseline.json`
(and `eslint-suppressions.json`). `pnpm lint` fails when a function is new over a limit, a
listed one grew, or one shrank or is gone; for the last two, run `pnpm lint:size --update`,
which only lowers or removes entries. Never add to either file to get a change through: split the function. How
the baseline works (bags, moves and renames, the base-branch check):
[the function-size baseline](docs/dev/tooling.md#the-function-size-baseline).

## Engine and parity

- Write engine tests first. Engine changes keep the parity tests green: money within ±1 Kč,
  ratios within ±0.0001 of the targets in `.claude/rules/engine-parity.md`. A mismatch is an
  engine bug, not a target to adjust.
- The regression layers (ADR 0174) and how a target changes are in
  [engine-parity.md](.claude/rules/engine-parity.md); golden-master updates are in
  [testing.md](docs/dev/testing.md#engine-tests-and-the-golden-master), and the never-skip
  rule in [testing.md](docs/dev/testing.md#never-skip-or-weaken-a-test).

## Decisions

A change to a computed number or other user-visible behaviour needs an accepted ADR in
[`docs/adr/`](docs/adr/README.md) and a failing test written first (ADR 0001). A new runtime
dependency needs a written justification and the owner's approval (ADR 0002). A copy-only
change (dictionary text, except accessible names and live-region announcements) needs the
owner's OK, a failing test and a dated entry in
[`docs/decisions/wording.md`](docs/decisions/wording.md) instead (ADR 0152). Refactors need
none. The full process: [Writing a new ADR](docs/adr/README.md#writing-a-new-adr).

A pixel-level adjustment (spacing, size, colour within the tokens) that changes no rule is
recorded in the changelog and, when a round has several, in that round's one record (ADR
0272). It does not get a record of its own.

## Commits and pull requests

- [Conventional Commits](https://www.conventionalcommits.org/): `feat`, `fix`, `refactor`,
  `test`, `docs`, `ci`, `build`, `chore`, `style`, `perf`, with a scope
  (`fix(engine): …`).
- One logical change per commit. A refactor and a behaviour change never share a commit.
- Reference the decision in a footer: `Refs: ADR 0023` (programme-era commits use `D-nn`,
  `DR-nnn`, `UX-nnn`).
- Add user-visible changes to the `[Unreleased]` section of [CHANGELOG.md](CHANGELOG.md):
  every accepted ADR is cited there as `ADR NNNN`, and a wording-log entry changes it too. A
  PR with nothing user-visible to record says `Changelog: none (reason)` in its body. What
  the check refuses: [the changelog check](docs/dev/tooling.md#the-changelog-check).
- Open a PR against `main` as a **draft** (`gh pr create --draft`): CI skips draft PRs. Run
  the checks above locally, push review fixes, settle the ADR number and merge `main` while
  it is a draft, then mark it ready (`gh pr ready`) for one full CI run. Merge only when CI
  is green.
- Every ready PR gets the full CI run, a documentation-only one too: the gate tests
  (`scripts/__tests__/gates.test.mjs`) read CONTRIBUTING.md, README.md, CLAUDE.md, the PR
  template and `docs/release.md`, so a docs change can break them.

## Protecting real data

- Tests use synthetic fixtures only. Never copy the real database, bank statements or
  screenshots of real data into the repository.
- Before launching the app against the real database or running a migration, make sure a
  current backup exists. Migrations write a verified pre-migration copy automatically, but
  that is a safety net, not a substitute.

## More

Known limitations and planned work: [docs/roadmap.md](docs/roadmap.md); new findings go to
GitHub issues with `file:line` evidence and a one-line fix idea. Releasing:
[docs/release.md](docs/release.md).
