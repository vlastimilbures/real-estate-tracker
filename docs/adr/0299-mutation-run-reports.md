# 0299. Weekly mutation testing reports and does not gate

- Status: Accepted
- Date: 2026-12-22
- Source: issue #798 item 3, option 1; owner decision 2026-12-22 (decision text approved)
- Amends: [0239](0239-sharded-nightly-mutation.md) (§2: no break on the combined score),
  [0249](0249-weekly-mutation-required-checks.md) (§1: the combined-score gate becomes a
  report), [0068](0068-no-branch-protection.md) (item (3): there is no break threshold to
  ratchet up)
- Related: [0026](0026-mutation-testing.md) (Stryker on the engine),
  [0276](0276-coverage-floors-raised-nightly.md) (another scheduled run that keeps one issue)
- Topic: CI: mutation testing
- Trigger: n/a (CI record)
- Likelihood: n/a (adds no handling)

## Context

ADR 0239 §2 fails the run when the combined score is below 98 %. The weekly run of
2026-11-27 scored 97.88 %, and two pull requests followed that only added tests. One of them
asserts the exact text of an error the engine never produces. At 98 % nearly every surviving
mutant is an equivalent mutant or a message string, and a test that kills one pins wording or
iteration order and then resists refactoring. The engine has four other nets: the parity
targets, the golden master, the independent reference models and the property tests.

## Decision

The weekly mutation run reports and does not gate. It writes the combined score and the list
of surviving mutants to one issue labelled `mutation`, replacing the previous week's body,
and fails only when Stryker itself fails. `thresholds.break` is removed. A surviving mutant is
a prompt to look, not a defect: a test is added for it only when the mutant shows a behaviour
no test asserts.

In detail:

1. **"Stryker itself fails"** includes a report that is missing or incomplete, so that a dead
   shard never reads as a good score. The `mutation-score` job fails when a shard's report is
   missing or unreadable, has no valid mutant or has a mutant without a result, when two
   shards report the same mutant, and when a split file lacks a part. It then states no
   combined score.
2. **A failed run leaves the issue as it is.** The body names the run and commit it comes
   from, and the failure goes to the `nightly-failure` issue as before.
3. Only a run on main writes the issue. The job that writes it has `issues: write`, checks
   nothing out, and takes the text from a file.

The shards, their caches, the weekly schedule and the skip rule (ADR 0239 §1, §3 and §4, ADR
0249 §1) do not change.

## Consequences

- A real gap in the engine's tests is noticed from the weekly issue, not from a red run.
- `pnpm mutation` no longer fails on a low score either.
- The list in the issue is cut to fit GitHub's limit on a body's length and says how many it
  left out; the run's `mutation-report` artifact has them all.
