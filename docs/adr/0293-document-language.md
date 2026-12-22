# 0293. `<html lang>` follows the UI language

- Status: Accepted
- Date: 2026-12-21
- Source: issue #840 (found by the independent review of #838; tracking #744). Decided by
  the orchestrator of the 2026-12-20 night run under the owner's delegation.
- Amended by: [0300](0300-dictionaries-load-with-the-app.md) (§2: a switch has no
  loading state)
- Related: [0066](0066-performance-budgets.md) (the active language's dictionary loads
  before the first render), [0057](0057-ux-capture-tool.md) (the capture harness that
  checks it), [0114](0114-a11y-skip-link-charts.md) (an earlier accessibility round)
- Topic: UI: document language
- Trigger: every language switch, and every launch with a saved language
- Likelihood: routine

## Context

`index.html` declares `<html lang="en">` and nothing updated it. After a switch to Czech
or Russian, VoiceOver kept reading every label with English pronunciation, and spell-check
and `hyphens: auto` used English rules. That fails WCAG 3.1.1 (Language of Page).

## Decision

1. `<html lang>` is the applied UI language: `en`, `cs` or `ru`.
2. It is set at startup from the saved language, and on every switch once the new
   language applies. `setLanguage` applies a language only after its dictionary has
   loaded, so while it loads the attribute keeps the old language, matching the text on
   screen.
3. The DOM write lives in `src/ui` (`useDocumentLanguage`, mounted in `App` beside the
   theme sync), not in `src/state`, as the theme's `<html data-theme>` does.
4. The capture harness checks on every capture that `html[lang]` equals the capture's
   language.

## Consequences

- Screen readers, spell-check and hyphenation use the UI language. No visible text,
  layout, stored data, export or engine change; captures are unchanged.
