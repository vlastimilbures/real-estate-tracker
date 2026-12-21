# Testing

How the test suites are set up and the rules they follow. The gates that run them are in
[CONTRIBUTING.md](../../CONTRIBUTING.md#checks); the tooling behind `pnpm lint` and the
baselines is in [tooling.md](tooling.md).

## Never skip or weaken a test

Never use `.only` / `.skip` / `.todo`, and never weaken an assertion or widen a tolerance to
pass. Where today's behaviour is known to be wrong, assert today's output with a comment
citing the debt ID (the issue or roadmap item that tracks it); `it.fails` only with such an
ID.

## Git in tests

git sets `GIT_DIR` inside `git rebase --exec` run in a linked worktree and inside some hooks
(a commit hook can also get `GIT_INDEX_FILE`), and a test that inherits it runs its git on
the real repository (once: `core.bare=true` and a stray branch `pr`). A test that starts
git, or a script that runs git, does so with `scripts/__tests__/support/cleanGitEnv.mjs`;
`git-env-isolation.test.mjs` runs those suites against a sentinel repository and fails when
a test file under `scripts/`, `ux-capture/` or `src/` does either without being listed. So
`pnpm check` is guarded inside `git rebase --exec`, but prefer
`env -u GIT_DIR -u GIT_WORK_TREE -u GIT_INDEX_FILE pnpm check` there: the gates themselves
(the function-size baseline check) still read the repository git points them at.

## Coverage floors

Coverage floors live in `coverage-floors.json` (per folder, lines and branches), the one
place Vitest and `scripts/check-coverage-ratchet.mjs` read them from. Never lower one to
pass. On a PR, `pnpm test:coverage` and `pnpm coverage:ratchet` fail only when a folder's
coverage drops below its floor (or a floor's glob matches no file); a PR that raises
coverage passes as it is. The nightly run on main (`pnpm coverage:ratchet --raise`) lists
every floor more than the slack (`MAX_SLACK`, 3 points) below measured in one open issue
labelled `coverage-floors`, with each new value and the whole new file; it replaces that
issue's body on each run and closes it once nothing is left to raise. A new floor is
measured minus the headroom (`headroom()`: 2 points under `src/ui`, where new code lands
less covered, 1 elsewhere), rounded down, so the next small dip does not fail it. Raise the
floors from that issue in a PR of their own.

## Test refactors

A test refactor proves that no test was dropped or weakened. Run the suite in each checkout
(base and head), then compare from the head:

```bash
TEST_AUDIT=1 pnpm exec vitest run --maxWorkers=2 --includeTaskLocation --reporter=json --outputFile=<base|head>.json
node scripts/test-audit.mjs base.json head.json --base-dir <base checkout>
```

It requires every base test on the head, all passing, each with the same assertion count
(`src/__tests__/setup/audit.ts` records it). A `waitFor(() => expect(…))` counts every
retry, so its count can move with timing: every test that calls `waitFor` (retry-counted,
on either side) is re-run alone three times in each checkout, whether or not its count
differs, and the two sides compare by their lowest count. Any other test compares its
full-run count with no reruns, so any difference fails. Paste the summary into the PR. A
refactor that merges or renames suites adds `--moves <map.json>`, an object from each moved
test's base key to its head key (the keys as the summary prints them); the map is the PR's
list of test names before and after, and an entry that names no base test fails the audit.
The reviewer checks each pairing in the map: the audit compares only counts, so a map that
pairs a deleted test with an unrelated new one of the same count passes.

**Pin tests** that a refactor writes to prove it changes nothing (a snapshot of today's
output, or a source-reading pin) are removed in the pull request that completes the
refactor, once each thing they show is asserted by another test or kept as an explicit
assertion in the component's own test file.

## UI and state tests

UI and state tests start with both stores in their initial state
(`src/__tests__/setup/stores.ts`) and with `errorLog` and Tauri core replaced by spies over
the real functions (`setup/mocks.ts`); set only what differs, and change a spy's behaviour
with `vi.mocked(…)` rather than a file-level mock (lint rejects one). `mockReset()` on a
shared spy brings back the real pass-through, not a no-op. Render a page on a portfolio with
`renderWithPortfolio` (`src/__tests__/support/world.tsx`). Engine tests import neither
(depcruise).

## The test clock

Every test outside `src/engine` starts at local noon of `PINNED_DAY` (2026-10-01,
`src/__tests__/setup/clock.ts`), so no test depends on the day the suite runs; engine tests
keep the real `Date` (the engine never reads it), and the setup restores it for them even
when an earlier file's pin lingers (`--no-isolate`). A test whose expectations need a given
day names it with `setClock("YYYY-MM-DD")` (`src/__tests__/support/clock.ts`) in its
`beforeEach` or in the test; lint rejects a file-level mock of `lib/day`. The pin replaces
`Date` only and timers stay real, and the clock stands still: move it with `setClock`
between two writes that must differ in time. A test that needs an exact instant or fake
timers still uses `vi.setSystemTime` / `vi.useFakeTimers`; `vi.useRealTimers()` brings back
the real clock, so a test that calls it mid-test calls `setClock(PINNED_DAY)` right after.

## Engine tests and the golden master

The parity targets, the three regression layers and how a target changes are in
[engine-parity.md](../../.claude/rules/engine-parity.md).

A new engine output field shows in the golden master's v2 snapshot as added lines only:
update it in the field's own commit (`vitest -u`) and check the diff has no changed or
removed line (no tool checks this; the reviewer does). A changed line is a moved number and
needs an approved behaviour change (ADR 0001).

## Property tests

Every fast-check test takes its seed and run count from `fcRuns`
(`src/engine/__tests__/support/fcRuns.ts`), so PR CI runs a fixed seed per file (for example
`loan-event-invariants.test.ts` 200 runs). A new property file gets its own
`fcRuns(<seed>, <runs>)`; nothing else to register. The nightly run repeats the whole suite
with them all at 2000 runs, every night, with the run's UTC date (`YYYYMMDD`) as the seed,
and prints that seed; "Re-run failed jobs" replays it. Reproduce a failure with
`FC_SEED=<seed> FC_RUNS=2000 pnpm exec vitest run <file>`. A failure there is an engine or
harness bug: fix it, or file it and exclude its shape with the issue ID (`fc.pre`). Never
lower the runs to pass.

## Mutation testing

`pnpm mutation` runs Stryker on `src/engine` (ADR 0026, ADR 0239, ADR 0249, ADR 0299). Runs are
incremental: only mutants in changed code or tests are retested against the last result
(`reports/mutation/stryker-incremental.json`); `pnpm mutation --force` retests every mutant.
The score is reported, not gated: there is no `thresholds.break`, and a surviving mutant is a
prompt to look, not a defect. Add a test for one only when it shows a behaviour no test
asserts. CI runs it weekly (Sunday 03:47 UTC) when main changed in the last 7 days, and on a
manual run of `nightly.yml`, in seven shards (`scripts/mutation-shards.mjs`):
`schedule-a`/`schedule-b` share the `loan/*` files and split `loan/opening.ts` and
`loan/pay.ts` at a named top-level function each, `validate-a`/`validate-b` take the
`validate/` files in two halves, and `projections`, `kpis` and `rest` (every other engine
file) take whole files. Each shard has its own cached result file.
The `mutation-score` job merges the shards' reports and fails only when one is missing or
incomplete. A complete run on main writes the combined score and the surviving mutants to one
open issue labelled `mutation`, replacing its body; a failed run leaves that issue as it was.
Reproduce one shard with
`STRYKER_SHARD=<name> pnpm mutation:shard`; a manual run with `mutation_cold` skips the
cache.

## Performance budgets

`pnpm bench` times the engine (ADR 0066, ADR 0073, ADR 0172); 20 properties p99 ≤ 150 ms for
one recompute, ≤ 450 ms for a 3-scenario compare and ≤ 80 ms for a schedule build with a
recast or a prepayment on every loan. The nightly run fails when a p99 exceeds twice its
budget or the recast build's median exceeds 1.40 × the plain build's (`pnpm bench:check`);
check the budgets themselves locally after an engine change.

## Nightly failures

A nightly run with a failed, timed-out or cancelled job opens one issue labelled
`nightly-failure`, or comments on the open one, with the run link, each job's result and,
when the property job failed or timed out, the seed and the reproduce line. The body always
names the ref; a new issue opened by a run on another branch also names it in the title, and
later runs, from any branch, comment on the open issue. Close the issue once the cause is
fixed.

## Accessibility

CI's `axe` job (ADR 0078) runs `pnpm ux:capture` (English, light + dark, 1280×800 + minimum
window) and `pnpm ux:axe-check ci`, which fails on any axe violation. It also captures the
layout screens (`ux-capture/layoutScreens.ts`, tag `@layout-i18n`) in Czech and Russian,
which fail when a string is clipped or covered (ADR 0158). On CI a failed capture is retried
once: one that fails twice fails the job; one that passes on the retry is flaky, shown as a
warning and in the job summary. Run the same locally after UI work; a new screen or state
gets a `defineScreen` entry in its area's file under `ux-capture/screens/`.

## E2E

E2E (`pnpm test:e2e`, Playwright) is optional (ADR 0006): keep the existing tests green; CI
runs them nightly and on manual dispatch, never as a merge check. They start their own Vite
server on port 1440 (`E2E_PORT`), so a running `pnpm tauri dev` does not interfere.

## Rust integration tests

Rust integration tests (`cargo test`) run in CI, locally and in `scripts/release-macos.sh`
when run without `--skip-checks`. One timing-dependent pool probe (ADR 0014) is `#[ignore]`d
(ADR 0068); `cargo test -- --ignored` runs it.
