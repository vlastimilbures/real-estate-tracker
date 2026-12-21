# 0291. Segmented controls are radio groups; File, View and Help menu items

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-21
- Source: issue #782 (unit U15 of the 2026-12 design review, findings G29 and G31;
  tracking #744). Decided by the orchestrator of the 2026-12-20 night run under the
  owner's delegation.
- Related: [0114](0114-a11y-skip-link-charts.md) (the keyboard focus order and
  the skip link), [0285](0285-real-lens-names-price-base-year.md) (the Real segment's
  year suffix and brass wash), [0157](0157-accessibility-batch.md) (accessibility batch)
- Topic: Shell: keyboard and native menu
- Trigger: every Tab walk through the left bar and the top bar; every segmented control
  (language, appearance, Nominal / Real, the financing window, Values / Δ vs Base, the
  price-crash timing, the loan type); the macOS menu bar
- Likelihood: routine

## Context

Every segmented control was a `role="group"` of `aria-pressed` buttons, each its own tab
stop (`SegmentedToggle`, `src/ui/components/Button.tsx`). From page load a keyboard user
pressed Tab 17 times before the page's first control: the skip link, the collapse
button, seven pages, three languages, three appearances and both halves of Nominal /
Real. A screen reader announced a set of toggle buttons, not one choice among several.

The native menu covers navigation only (`src-tauri/src/menu.rs`, `ITEMS`); a Mac user
looks in File for import and export, in View for the sidebar, and in Help for the guide.

## Decision

### Part (a), segmented controls are radio groups

1. **`SegmentedToggle` renders a radio group.** The capsule is `role="radiogroup"`, named
   by its existing label; each option is a `role="radio"` button with `aria-checked`. The
   checked option keeps the `on` class (and its `onClass`, ADR 0285), so the styles and
   the contrast checks that key on `.on` are unchanged.
2. **One tab stop per group** (roving `tabindex`): the checked option has `tabindex="0"`,
   the others `-1`. Left / Up and Right / Down move to the previous / next option and
   select it, wrapping at the ends; Home and End go to the first and last option. The key
   logic is `radioKeyTarget` (`src/ui/model/rovingKeys.ts`), which shares its rule with
   the tab strip's `tabKeyTarget`. A click still selects. Focus follows the checked
   option once a change lands, so a change the caller refuses (the loan type's
   Development → Standard confirm, ADR 0098) leaves focus and the one tab stop on the
   option that stays checked; a language moves focus once its dictionary has loaded.
   Every group must have a name (`ariaLabel` is required).
3. **Names are unchanged.** A text option's name is its text (the Real segment's year
   suffix included, ADR 0285); an icon-only option (appearance) keeps its label as name
   and tooltip. No dictionary entry changes.
4. **Every use** of `SegmentedToggle` changes: language and appearance in the left bar,
   Nominal / Real in the top bar, the Dashboard's financing window, Scenario compare's
   Values / Δ vs Base, the price-crash timing on Scenarios, and the mortgage form's loan
   type. The property filter chips, the single-property pills and the As-of presets are
   separate controls and keep their pressed buttons.
5. **Looks do not change**, except the keyboard focus ring: it sits inside the option
   (`outline-offset: -2px`, pill radius), because the capsule clips what overflows it
   (`.segmented[role="radiogroup"] button:focus-visible`, `controls.css`).
6. **Checked:** `SegmentedToggle.test.tsx` and `rovingKeys.test.ts`; the capture screen
   `90-keyboard-focus` asserts exactly 12 stops before the page's first control (the
   skip link, collapse, seven pages, then the checked radio of language, appearance and
   Nominal / Real).

### Part (b), menu additions

Coming in a follow-up PR under this record. Each item sends an event the webview maps to
an action that already exists; no new logic. A menu action that would leave an unsaved
form goes through the existing leave guard, as the ⌘1–⌘5 items do; no item opens a URL.
The labels are sent from the webview (`set_menu_labels`) and are accessible names, so
they are recorded here:

| Menu | Item (en)                              | Shortcut | Action                                                           |
| ---- | -------------------------------------- | -------- | ---------------------------------------------------------------- |
| File | Import CSV…                            | none     | open the Import page                                             |
| File | Export Backup…                         | ⇧⌘E      | the same handler as Settings ▸ Backup & Restore ▸ Export backup… |
| View | Hide Sidebar / Show Sidebar            | ⌃⌘S      | the sidebar collapse toggle; the label follows the state         |
| View | Show Real Values / Show Nominal Values | ⇧⌘R      | the Nominal / Real toggle; the label follows the state           |
| Help | Real Estate Tracker Guide              | none     | open the Guide page                                              |

| Item              | en                        | cs                                    | ru                              |
| ----------------- | ------------------------- | ------------------------------------- | ------------------------------- |
| Import            | Import CSV…               | Importovat CSV…                       | Импортировать CSV…              |
| Export            | Export Backup…            | Exportovat zálohu…                    | Экспортировать резервную копию… |
| Sidebar (shown)   | Hide Sidebar              | Skrýt postranní panel                 | Скрыть боковую панель           |
| Sidebar (hidden)  | Show Sidebar              | Zobrazit postranní panel              | Показать боковую панель         |
| Lens (in Nominal) | Show Real Values          | Zobrazit reálné hodnoty               | Показать реальные значения      |
| Lens (in Real)    | Show Nominal Values       | Zobrazit nominální hodnoty            | Показать номинальные значения   |
| Guide             | Real Estate Tracker Guide | Průvodce aplikací Real Estate Tracker | Руководство Real Estate Tracker |

The cs and ru texts are the issue's drafts; the follow-up PR may refine them and will
update this table.

## Consequences

- From page load, 12 Tab stops come before the page's first control instead of 17.
- A screen reader announces each segmented control as a radio group with its checked
  option; arrow keys change the choice without Tab.
- Arrow keys select at once: moving through the language or appearance group switches
  the language or theme at each step, as a native radio group does.
- Tests and capture flows that found an option as a pressed button find it as a radio.
