# Documentation map

Where each document lives, who it is for, and which one owns which topic. Each topic has one
owner, so a change has one obvious place to be described.

## By audience

**Using the app**

- [README](../README.md): what the app is, install, first steps, privacy in brief.
- [Model assumptions & limitations](model-limitations.md): what the figures mean and what
  the model leaves out.
- [Data safety & recovery](data-safety.md): where the data lives, backup, restore, recovery
  after a failed upgrade.
- [CSV import](csv-import.md): columns, examples, matching and all-or-nothing rules.
- [CHANGELOG](../CHANGELOG.md): what changed in each release.
- [Security policy](../SECURITY.md): how to report a vulnerability.

**Contributing**

- [CONTRIBUTING](../CONTRIBUTING.md): setup, checks, commit style, decision process.
- [SPEC](../SPEC.md): current behaviour, domain model, formulas, screens.
- [ADRs](adr/README.md): why each decision was made.
- [Wording decisions](decisions/wording.md): approved copy-only changes to dictionary text.
- [Design notes](design/czech-mortgage-extensions.md): Czech mortgage features designed but
  not built.
- [Roadmap](roadmap.md): planned work and the engineering backlog.
- [UX capture](../ux-capture/README.md): the screenshot and axe harness.

**AI agents**

- [AGENTS.md](../AGENTS.md): the read order for any agent.
- [CLAUDE.md](../CLAUDE.md): engineering rules, binding for every agent.
- [Engine parity targets](../.claude/rules/engine-parity.md): the sample portfolio and the
  numbers the engine must reproduce.

**Maintainer**

- [Releasing the macOS app](release.md): build, sign, Gatekeeper, security posture.
- [Review records](reviews/): past external reviews, kept as history.

## Who owns what

| Document                                                   | Owns                                                                |
| ---------------------------------------------------------- | ------------------------------------------------------------------- |
| [README](../README.md)                                     | Discovery and onboarding: what it is, install, first steps          |
| [SPEC](../SPEC.md)                                         | Current behaviour: domain model, formulas, screens                  |
| Guide (`src/i18n`, in the app)                             | In-app explanations of terms and figures                            |
| [CHANGELOG](../CHANGELOG.md)                               | What changed in each release                                        |
| [Model limitations](model-limitations.md)                  | User docs: what the figures mean and leave out                      |
| [Data safety](data-safety.md)                              | User docs: data locations and file modes, backup, restore, recovery |
| [CSV import](csv-import.md)                                | User docs: the CSV format (its tables are test-guarded)             |
| [Roadmap](roadmap.md)                                      | Planned work, backlog, known limitations of the code                |
| [ADRs](adr/README.md)                                      | Why a decision was made (append-only history)                       |
| [Wording decisions](decisions/wording.md)                  | Approved copy-only dictionary changes (append-only history)         |
| [Design notes](design/czech-mortgage-extensions.md)        | Designs for features not built yet                                  |
| [Review records](reviews/)                                 | Past reviews (append-only history)                                  |
| [CONTRIBUTING](../CONTRIBUTING.md)                         | Setup, checks, commit style, decision process                       |
| [Release guide](release.md)                                | Releasing, signing, Gatekeeper, security posture                    |
| [SECURITY](../SECURITY.md)                                 | Vulnerability reporting                                             |
| [CLAUDE.md](../CLAUDE.md), [AGENTS.md](../AGENTS.md)       | Rules and entry points for AI agents (CLAUDE.md is owner-only)      |
| [Engine parity targets](../.claude/rules/engine-parity.md) | Parity targets, sample portfolio, target change log                 |
| [UX capture](../ux-capture/README.md)                      | The screenshot and axe harness                                      |

## Docs impact checklist

A change is done only when the docs still describe it. If it touches formulas, presets,
limits, data formats or UI text, check SPEC, the Guide strings (`src/i18n`), README, the
user docs ([model limitations](model-limitations.md), [data safety](data-safety.md),
[CSV import](csv-import.md)) and the [roadmap](roadmap.md), and update them in the same
change. A release checks the same list for everything since the last release.
