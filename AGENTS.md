# AGENTS.md

Instructions for AI coding agents working in this repository. The same rules apply to every
agent and every human contributor (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## Read order

1. [CLAUDE.md](CLAUDE.md): stack, architecture rules, money rules, testing and the change
   process. It is binding for every agent, not only Claude Code.
2. Before any work in `src/engine/**`, `src/data/seed.ts` or `src/data/__tests__/e2e.test.ts`:
   [.claude/rules/engine-parity.md](.claude/rules/engine-parity.md) (the parity targets and
   the sample portfolio).
3. [.claude/skills/domain-glossary/SKILL.md](.claude/skills/domain-glossary/SKILL.md): the
   finance and domain terms, each with its engine name and SPEC section.
4. [SPEC.md](SPEC.md): the functional and engine spec; read the § a glossary entry cites
   before changing behaviour.
5. [CONTRIBUTING.md#checks](CONTRIBUTING.md#checks): the gates; `pnpm check` runs them.
6. [docs/architecture.md](docs/architecture.md): data flow, startup, the write path and
   the error model, with the current rule per area.
7. [docs/adr/README.md](docs/adr/README.md): the index of decisions and the decision process
   ([Writing a new ADR](docs/adr/README.md#writing-a-new-adr)).

## Not auto-loaded outside Claude Code

Claude Code loads the parity rules by their `paths:` frontmatter and the glossary as a
skill. Other agents (Codex, GPT reviewers and the like) get neither automatically: read
them yourself, as in steps 2 and 3.

## Two notes on CLAUDE.md

- §9 (model routing) applies to Claude Code only.
- CLAUDE.md is owner-only: propose a change to it in your report or PR, never edit it.
