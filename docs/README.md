# Documentation map

Where each document lives, who it is for, and which one owns which topic. Each topic has one
owner, so a change has one obvious place to be described.

## By audience

The [table below](#who-owns-what) says what each document covers.

- **Using the app:** [README](../README.md), [model limitations](model-limitations.md),
  [data safety](data-safety.md), [CSV import](csv-import.md),
  [CHANGELOG](../CHANGELOG.md), [security policy](../SECURITY.md).
- **Contributing:** [CONTRIBUTING](../CONTRIBUTING.md), [testing](dev/testing.md),
  [tooling](dev/tooling.md), [SPEC](../SPEC.md), [architecture](architecture.md), [ADRs](adr/README.md), [wording decisions](decisions/wording.md),
  [design notes](design/czech-mortgage-extensions.md), [roadmap](roadmap.md),
  [UX capture](../ux-capture/README.md).
- **AI agents:** [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md),
  [engine parity targets](../.claude/rules/engine-parity.md).
- **Maintainer:** [release guide](release.md), [review records](reviews/).

## Who owns what

| Document                                                   | Owns                                                                 |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| [README](../README.md)                                     | Discovery and onboarding: what it is, install, first steps           |
| [SPEC](../SPEC.md)                                         | Current behaviour: domain model, formulas, screens                   |
| Guide (`src/i18n`, in the app)                             | In-app explanations of terms and figures                             |
| [CHANGELOG](../CHANGELOG.md)                               | What changed in each release                                         |
| [Model limitations](model-limitations.md)                  | User docs: what the figures mean and leave out                       |
| [Data safety](data-safety.md)                              | User docs: data locations and file modes, backup, restore, recovery  |
| [CSV import](csv-import.md)                                | User docs: the CSV format (its tables are test-guarded)              |
| [Roadmap](roadmap.md)                                      | Planned work, backlog, known limitations of the code                 |
| [ADRs](adr/README.md)                                      | Why a decision was made (append-only history); the decision process  |
| [Wording decisions](decisions/wording.md)                  | Approved copy-only dictionary changes (append-only history)          |
| [Design notes](design/czech-mortgage-extensions.md)        | Designs for features not built yet                                   |
| [Review records](reviews/)                                 | Past reviews (append-only history)                                   |
| [CONTRIBUTING](../CONTRIBUTING.md)                         | Setup, checks, commit style, decision summary                        |
| [Testing](dev/testing.md)                                  | How the test suites work: coverage, audits, clock, nightly, mutation |
| [Tooling](dev/tooling.md)                                  | Lint, changelog and baseline tooling behind the checks               |
| [Architecture](architecture.md)                            | How the app works end to end: layers, startup, write path, errors    |
| [Release guide](release.md)                                | Releasing, signing, Gatekeeper, security posture                     |
| [SECURITY](../SECURITY.md)                                 | Vulnerability reporting                                              |
| [CLAUDE.md](../CLAUDE.md), [AGENTS.md](../AGENTS.md)       | Rules and entry points for AI agents (CLAUDE.md is owner-only)       |
| [Engine parity targets](../.claude/rules/engine-parity.md) | Parity targets, sample portfolio, target change log                  |
| [UX capture](../ux-capture/README.md)                      | The screenshot and axe harness                                       |

## Docs impact checklist

A change is done only when the docs still describe it. If it touches formulas, presets,
limits, data formats or UI text, check SPEC, the Guide strings (`src/i18n`), README, the
user docs ([model limitations](model-limitations.md), [data safety](data-safety.md),
[CSV import](csv-import.md)) and the [roadmap](roadmap.md), and update them in the same
change. A release checks the same list for everything since the last release.
