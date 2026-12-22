# 0300. The three dictionaries load with the app

- Status: Accepted
- Date: 2026-12-22
- Source: issue #798 item 7; owner decision 2026-12-22 (yes, if a measured cold start stays
  inside the budget of ADR 0066)
- Amends: [0066](0066-performance-budgets.md) (the DR-009 note on the UI dictionaries: no
  loading on demand), [0291](0291-segmented-radio-groups-and-menu-additions.md) (§2: a
  language applies at once), [0293](0293-document-language.md) (§2: a switch has no loading
  state)
- Related: [0192](0192-startup-waits-for-fonts.md) (the first render still waits for the
  fonts), [0233](0233-release-timing-on-request.md) (how cold start is measured)
- Topic: UI: dictionaries
- Trigger: a dictionary chunk fails to load, or two language switches overlap
- Likelihood: practically never (the chunks were files inside the app bundle)

## Context

Since the DR-009 note in ADR 0066 each language was its own chunk, loaded before the first
render and on a switch, to keep the startup bundle small. The code therefore modelled a load
that can be pending or fail: a guard for loads that finish out of order, a startup fallback to
English, a `getDict` that threw for a language not loaded yet, a layer rule and a test preload.
The chunks are local files, so neither case happens in practice.

## Decision

1. `src/i18n/index.ts` imports the three dictionaries statically. `getDict` returns any of them
   at once.
2. `setLanguage` applies and saves the language in the same call. Startup shows the saved
   language and has no dictionary to wait for.
3. The loader, its fallback, the out-of-order guard, the layer rule `i18n-dictionaries-lazy`
   and the test preload are removed.

The budgets of ADR 0066 stay: cold start is at most 2 s.

## Consequences

- The startup bundle grows by two dictionaries: for an English user from 957 kB (293 kB gzip)
  to 1,139 kB (347 kB gzip). That is above the 288.5 kB gzip accepted in ADR 0066 (D-67 item
  2), which says to revisit the bundle only if cold start misses 2 s; the same test applies
  here.
- A language switch looks the same, without a wait. No text, figure, stored data or export
  changes.
