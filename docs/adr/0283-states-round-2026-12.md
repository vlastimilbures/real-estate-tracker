# 0283. States round, 2026-12

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-21
- Source: issue #776 (unit U13 of the 2026-12 design review, tracking #744; findings G25,
  G26). Decided by the orchestrator of the 2026-12-20 night run under the owner's delegation.
- Amended by: [0290](0290-csv-import-preview-current-rule.md) (item 2: Restore now takes the
  shared `.btn.danger.filled`, whose hover fill is the `--negative-strong` token)
- Related: [0272](0272-current-rule-likelihood-ui-rounds.md) (a UI round shares one record
  with numbered items), [0153](0153-honest-startup-failures.md),
  [0231](0231-unreadable-scenario-invalid.md) and
  [0252](0252-missing-assumptions-startup-error.md) (what the startup screens say and offer;
  unchanged), [0157](0157-accessibility-batch.md) (the startup screen's main landmark and
  h1; unchanged), [0112](0112-load-sample-on-demand.md) (Load sample needs an empty
  portfolio), [0094](0094-sample-portfolio-clear.md) (Getting started, no wizard),
  [0201](0201-button-roles.md) (button roles), [0248](0248-focus-after-busy-actions.md)
  (focus after a busy action)
- Topic: UI: startup and empty states
- Trigger: item 6: the owner cleared the sample and wants it back, or opens the app on an
  empty portfolio and wants to look around first; items 1–5 add no handling
- Likelihood: plausible for item 6 (occasional: the first weeks of use, or after Clear
  sample); items 1–5 n/a

## Context

The 2026-12 design review captured the startup screens and the empty pages at
1280 × 800 and found:

- **G25.** The startup error screen (`00b`, `00c`), its restore confirm (`00d`) and the
  restored screen (`00e`) have no composition: centred paragraphs, then a left-aligned list
  of record counts, then left-aligned buttons under centred text. The confirm starts at the
  top of the window while the first screen is vertically centred, so the content jumps when
  the owner picks a file. "Restore now" is red text on a near-invisible outline beside an
  outlined "Cancel": the decisive action is the weakest control. This is the screen the
  owner sees on their worst day with the app.
- **G26.** The empty Dashboard's Getting started steps are ghost buttons: bold black text
  with no link affordance, in a list left-aligned under a centred block. After Clear sample
  the only way back to the sample is Settings ▸ Backup & Restore.

Items 1–5 change no rule, limit, stored data or export. Item 6 adds a second place for an
existing action; the action itself is unchanged.

## Decision

1. **The startup error screen is one card.** A `--surface` card with a `--hairline`
   border, `--r-md` corners and `--shadow-tile`, 560 px wide (`min(560px, 100%)`), centred
   in the window, everything inside left-aligned: the title with a warning icon on one line
   (the former eyebrow text, still the page's `h1`, ADR 0157), then the explanation, the
   "Records involved" box and the log path, then the actions right-aligned at the card's
   foot: "Show data folder" (default) first, then "Try again" or "Restore a backup…"
   (primary) last. The card keeps `role="alert"` and the `.error-screen` class; the main
   landmark around it centres it. An error line in the card (a failed pick, restore or
   Show data folder, and the confirm's overwrite warning) is in the error colour, as in
   Settings; the card's paragraph colour had overridden it.
2. **The restore confirm replaces the card's body**, in the same card and position: the
   file name and export date, the record counts as a two-column list, the overwrite warning
   with a warning icon, then "Cancel" (default) and "Restore now" (or "Restore anyway") at
   the foot. The confirm's "Restore now" is a filled danger button (`--negative` fill,
   `--on-accent` text), also in Settings ▸ Backup & Restore, which shares the confirm. A
   failed pick or restore still shows above the confirm. The confirmation step and its
   wording stay; the overwrite warning loses its leading "⚠" character in en, cs and ru
   (wording log, 2026-12-21): the icon carries it. The warning sits inside the alert, so
   assistive technology announces the text without the character.
3. **The card fits the window.** The card is at most the window's height less its padding;
   its body scrolls and its actions stay visible at its foot (the confirm at 900 × 600).
   In the confirm only the file, its counts and its out-of-range table scroll: the
   overwrite warning sits outside the scrolling body, directly above Cancel and Restore
   now, so it is always in view with them (in Settings too, where nothing scrolls). The
   scrolling body keeps 4 px inside its edge so a focus ring is not clipped. In the startup
   card the confirm's body is a region keyboard users can Tab to and scroll, as a table's
   scrolling wrapper is: `role="region"`, `tabIndex=0`, and named by its own first line
   (`backup.restoreFrom`, "Restore from {file}?") through `aria-labelledby`, so no new copy.
   In Settings nothing scrolls, so the body there is neither a region nor a tab stop. On the screen
   after a restore, the screen-reader `h1` is the main landmark's first child, outside the
   alert.
4. **The same card serves every startup screen**: a database from a newer app (`00c`), a
   failed read-back, and the screen after a restore done here (`00e`), whose `h1` stays
   for screen readers only and whose primary "Continue" is its last action.
5. **Getting started is a 360 px column** centred under the empty Dashboard's empty state;
   each step reads as a link in `--accent` with a trailing chevron. The steps stay buttons
   in the markup (they open a page or a dialog, not a URL).
6. **Load sample portfolio on the empty pages.** The empty Dashboard and the empty
   Properties page show a third, ghost action "Load sample portfolio" after "Add property"
   and "Import CSV", while the portfolio has no property. It runs the store's `loadSample`
   exactly as Settings ▸ Backup & Restore does (ADR 0112): the same busy text, the same
   toast on success, the same failure notice, and it waits while whole-database work runs
   (ADR 0154). Focus after a failure returns to the button; after a success, which
   removes the empty state and the button with it, the page title takes the focus the
   button had (ADR 0248 §3). The actions wrap as whole buttons, centred, when the window is
   too narrow for one row (Russian at 900 px). The three places share one hook, `useLoadSample`. It reuses the
   existing button text; no new copy.

## Consequences

- The startup screens no longer move when the owner picks a backup; the action that
  overwrites the data is the strongest control on the confirm.
- While the confirm is open, the error's explanation and record list are not shown;
  Cancel brings them back. A failed pick or restore and its records still show.
- Every behaviour of the startup screens stays: Show data folder, Try again, Restore a
  backup…, the error details, the log path and the logging (ADR 0153, 0231, 0252).
- Tests: `src/ui/__tests__/BootCard.test.tsx` (card parts, heading, action order, the
  confirm in the card, the danger button, the warning icon and text),
  `src/ui/styles/__tests__/statesRound.test.ts` (card box, no centred text, scrolling body,
  filled danger, the Getting started column and links), the contrast of the filled danger
  button in `src/ui/styles/__tests__/contrast.test.ts`, and
  `src/ui/pages/__tests__/EmptyLoadSample.test.tsx` (the third action on both pages, its
  success and refusal, the link steps).
