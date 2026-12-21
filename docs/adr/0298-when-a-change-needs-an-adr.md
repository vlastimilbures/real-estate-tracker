# 0298. When a change needs an ADR, and when an ADR gets a test

- Status: Accepted
- Date: 2026-12-22
- Source: issue #798 item 5; owner decision 2026-12-22 (all three texts approved)
- Amends: [0001](0001-behaviour-change-gate.md) (a change with an empty capture diff and no
  changed rule is a refactor, also in CSS or markup; an ADR gets a behaviour test, not a
  source-reading one),
  [0272](0272-current-rule-likelihood-ui-rounds.md) (§3: a pixel-level adjustment has no
  record of its own)
- Related: [0152](0152-wording-log-and-generated-index.md) (what copy changes and the
  changelog need)
- Topic: Process: when a change needs a record
- Trigger: n/a (process record)
- Likelihood: n/a (adds no handling)

## Context

Refactors need no record (ADR 0001), and a round of layout adjustments shares one (ADR 0272
§3). In practice, anything that touched CSS or markup was still treated as a behaviour
change. ADR 0266 merges two class names and ends "No visible change, including focus"; it
still took a record, an approval, captures, a changelog entry and a 75-line test that parses
every stylesheet with regular expressions. Four more tests that read source text came about
the same way. Comments in the code also carry history that git and the ADRs already hold.

## Decision

1. **Refactor.** A change is a refactor, also when it edits CSS or markup, when it leaves
   `pnpm ux:diff` against the main baseline empty and changes no computed number, rule,
   limit, stored data, export, keyboard or focus behaviour, or accessible name. It needs no
   ADR and no changelog entry.
2. **Tests.** An ADR gets a behaviour test. It does not get a test that reads source text (a
   stylesheet, a component file) when a behaviour test or the capture diff shows the same
   thing.
3. **Pixel-level adjustments.** An adjustment of spacing, size or colour within the tokens
   that changes no rule is recorded in the changelog and, when a round has several, in that
   round's one record (ADR 0272). It does not get a record of its own.
4. **Comments.** A comment states today's rule and why it holds. It does not say what the
   code replaced or which change moved it: that history is in git and in the ADR.

## Consequences

- The texts are in CLAUDE.md §8, CONTRIBUTING.md "Decisions", `docs/dev/tooling.md`
  "Comments" and `docs/adr/README.md` "Writing a new ADR".
- Existing records, source-reading tests and comments stay as they are; this record deletes
  none.
- A small UI decision is traced through the changelog and its pull request, not a record.
