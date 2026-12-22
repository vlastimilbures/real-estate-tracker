# Tooling

How the lint and changelog tooling behind the [checks](../../CONTRIBUTING.md#checks)
works. The test setup is in [testing.md](testing.md).

## Stylesheets

`pnpm lint:css` runs stylelint (`stylelint.config.mjs`: no selector defined twice in one
context, no duplicate property except a consecutive fallback, no `!important`, no hex colour
outside `tokens.css`, `z-index` only from a `--z-*` token, `font-size` only one of the
seven `--fs-*` sizes (ADR 0292), `font` only `inherit`) and `scripts/css-dead-classes.mjs` (every class in a `src/ui`
stylesheet occurs in a `.ts` / `.tsx` file, and every custom property is both defined and
used). A class built at run time goes in its `RUNTIME_PREFIXES` (a prefix whose classes are
all built) or `RUNTIME_CLASSES` (one built class), with the file that builds it; never add
one to silence a dead class. Text in comments does not count as a use. The `--rdp-*`
properties are exempt from "used": we only set them, and react-day-picker's own stylesheet
reads them. A needed `!important` gets a `stylelint-disable-next-line … -- reason` comment.

## Comments

A comment states today's rule and why it holds. It does not say what the code replaced or
which change moved it: that history is in git and in the ADR.

## ADR cites

Comments cite decisions as `ADR nnnn` only; `pnpm adr:check` rejects an `ADR nnnn` with no
file in `docs/adr`. It is a plain text search (`scripts/adr-cites.mjs`) over `src`,
`src-tauri/src`, `ux-capture` and the living docs: the top-level Markdown files but the
changelog, `docs/**/*.md`, `ux-capture/README.md`, `.claude/rules/*.md` and
`.claude/skills/**/SKILL.md`. Whether a comment cites a closed issue or a retired id is for
the review.

Two more rules hold in the living docs. They do not cite an ADR whose status is "Superseded
by NNNN", even split across a line break: cite the superseding record (an ADR superseded only
in part stays citable). And a `Decisions:` paragraph (up to the next blank line) lists ADRs as
bare numbers (`ADR 0003, 0058 and 0081`), so every four-digit number in it is a cite, except
one in a path, file name or date. The append-only history is not read: the ADRs,
`docs/decisions/`, `docs/reviews/` and `CHANGELOG.md`.

## The changelog check

User-visible changes go in the `[Unreleased]` section of [CHANGELOG.md](../../CHANGELOG.md).
The "Changelog (ADR entries)" check on pull requests (`scripts/check-changelog.mjs`, run from
the base branch's copy, so a PR that edits the script is still checked by the base copy)
fails when:

- the PR adds an accepted ADR, or changes an ADR's Status to Accepted, and
  `[Unreleased]` does not cite it. Each number is cited on its own as `ADR NNNN`
  ("ADR 0201, ADR 0202"); a range ("ADR 0201–0205") or a list after one "ADR"
  ("ADR 0201, 0202") does not count for the numbers after the first. A renamed ADR
  counts as added under its new number;
- the PR adds lines to `docs/decisions/wording.md` without changing `[Unreleased]`.

A PR with nothing user-visible to record (say, an ADR about CI, or a wording entry that
only fixes a typo in the log) opts out of both rules with a line
`Changelog: none (reason)` in its body; the reason is required. Locally:
`PR_BODY="…" pnpm changelog:check --base origin/main`.

## The layer map

`.dependency-cruiser.cjs` encodes the layer map and forbids runtime import cycles; the rules
are in [architecture.md §1](../architecture.md#1-layers-and-data-flow). ESLint narrows the
engine rule: the engine takes `Decimal` from `src/lib/money.ts`, never `decimal.js` directly.

There is no known-violations baseline (ADR 0294): every violation fails `pnpm depcruise`, on
your machine and in CI. Fix the import.
