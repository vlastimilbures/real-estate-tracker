# 0294. No layer-violation baseline: every violation fails

- Status: Accepted
- Date: 2026-12-22
- Source: issue #798 item 1; owner decision 2026-12-22
- Amends: [0072](0072-layer-map-platform-and-type-edges.md) (point 5 and the Consequences
  sentence on a regenerated baseline), [0171](0171-layer-map-corrections.md) (point 6)
- Topic: Architecture: layer rules
- Trigger: n/a
- Likelihood: n/a (adds no handling)

## Context

ADR 0072 emptied `.dependency-cruiser-known-violations.json` and added a check that a pull
request does not grow it; ADR 0171 kept both. The file has been empty since. With an empty
baseline, plain `pnpm depcruise` is already the strictest state, and the file and the
`--ignore-known` flag are the only way a violation could be accepted.

## Decision

1. There is no known-violations baseline. `pnpm depcruise` runs without `--ignore-known`, so
   every violation of a layer rule and every runtime import cycle fails.
2. The baseline file, `pnpm depcruise:baseline`, `pnpm depcruise:baseline-check`, its gate in
   `scripts/gates.mjs` and its CI step are removed.

The layer map and the rules in `.dependency-cruiser.cjs` are unchanged.

## Consequences

A violation is fixed, or the rule is changed by an ADR; it cannot be recorded and left. One
gate and one CI step fewer. Nothing user-visible changes.
