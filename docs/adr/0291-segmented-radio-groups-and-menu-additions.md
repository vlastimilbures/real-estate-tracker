# 0291. Segmented controls are radio groups; File, View and Help menu items

- Status: Accepted
- Date: 2026-12-21
- Source: issue #782 (unit U15 of the 2026-12 design review, findings G29 and G31;
  tracking #744). Decided by the orchestrator of the 2026-12-20 night run under the
  owner's delegation.
- Amended by: [0300](0300-dictionaries-load-with-the-app.md) (§2: a language
  applies at once)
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

Done (the second PR of #782). Each item sends its own webview event (`menu://import-csv`,
`menu://export-backup`, `menu://toggle-sidebar`, `menu://toggle-lens`, `menu://guide`),
which `useNativeMenu` maps to an action the app already has. No item opens a URL.

| Menu | Item (en)                              | Shortcut | Action                                                                          |
| ---- | -------------------------------------- | -------- | ------------------------------------------------------------------------------- |
| File | Import CSV…                            | none     | `navigate("import")`, the Import page                                           |
| File | Export Backup…                         | ⇧⌘E      | Settings ▸ Backup & Restore, which runs its own Export backup… handler once     |
| View | Hide Sidebar / Show Sidebar            | ⌃⌘S      | `toggleSidebar`, the left bar's collapse button; the label follows the state    |
| View | Show Real Values / Show Nominal Values | ⇧⌘R      | `setMode` to the other lens, as the top-bar toggle; the label follows the state |
| Help | Real Estate Tracker Guide              | none     | `navigate("guide")`, the Guide page                                             |

7. **Placement.** File: New Property…, Import CSV…, Export Backup…, then Close Window.
   View: the sidebar and lens items, a separator, the five pages (⌘1–⌘5), a separator,
   Toggle Full Screen. Help: the Guide item (macOS adds its search field).
8. **Shortcuts.** ⌃⌘S is the usual macOS key for showing and hiding a sidebar. ⇧⌘E and
   ⇧⌘R clash with no accelerator in `menu.rs` (⌘, ⌘N ⌘1–⌘5) or in the standard menus
   the app builds (⌘Q ⌘H ⌥⌘H ⌘W ⌘Z ⇧⌘Z ⌘X ⌘C ⌘V ⌘A ⌘M ⌃⌘F), and with no system-wide
   macOS shortcut. All three are kept as the issue proposed.
9. **Export Backup…** reuses the page's handler instead of copying it. The menu goes to
   Settings ▸ Backup & Restore with a one-off request (`requestBackupExport`, the
   pattern ⌘N uses for the Add form, ADR 0269). The panel runs its own export once, as
   if its button had been pressed. A request that finds an export already running (the
   save sheet open) is used up and runs nothing. One that finds whole-database work in
   progress waits for it (ADR 0154), unless the owner switches the Settings tab first:
   another tab is another visit and drops the request (ADR 0269 §1, `setSettingsTab`).
   The save dialog, toast, failure notice and last-backup line are the button's.
10. **Guards.** Like the existing items, none acts while a dialog is open or the app is
    not ready (ADR 0157, 0228). Import CSV…, Export Backup… and the Guide leave the page,
    so with an unsaved form they wait for the leave guard (ADR 0142); Discard carries the
    move out, the export included. The sidebar and lens items do not leave the page.
11. **Labels follow the state.** The webview sends the sidebar and lens labels for the
    current state, at start and whenever the language, the sidebar or the lens changes.
    `MenuLabels` gains `importCsv`, `exportBackup`, `sidebar`, `lens` and `guide`; each
    is checked like the others and an invalid one is refused by name. The lens item also
    works on a page that hides the toggle (ADR 0265); the lens is kept for the next page.
    The sidebar item uses Apple's menu term, Hide / Show Sidebar; the app's own button
    for the same action reads Collapse / Expand sidebar.
12. **Checked:** the Rust table, events, labels and the built macOS menu
    (`tests/menu.rs`, `tests/menu_built.rs`), `MenuRoutesInSync.test.ts` (events and
    label fields match the Rust side), `menu.test.ts`, `MenuLanguage.test.tsx` and
    `MenuShortcuts.test.tsx` (each event runs its action; the dialog and leave-guard
    paths). Native menus have no capture: the owner checks them by hand.

The labels are accessible names, so they are recorded here (dictionary `menu.*`):

| Item              | en                        | cs                                    | ru                              |
| ----------------- | ------------------------- | ------------------------------------- | ------------------------------- |
| Import            | Import CSV…               | Importovat CSV…                       | Импортировать CSV…              |
| Export            | Export Backup…            | Exportovat zálohu…                    | Экспортировать резервную копию… |
| Sidebar (shown)   | Hide Sidebar              | Skrýt boční panel                     | Скрыть боковое меню             |
| Sidebar (hidden)  | Show Sidebar              | Zobrazit boční panel                  | Показать боковое меню           |
| Lens (in Nominal) | Show Real Values          | Zobrazit reálné hodnoty               | Показать реальные значения      |
| Lens (in Real)    | Show Nominal Values       | Zobrazit nominální hodnoty            | Показать номинальные значения   |
| Guide             | Real Estate Tracker Guide | Průvodce aplikací Real Estate Tracker | Справка Real Estate Tracker     |

Changed from the issue's drafts:

- cs "boční panel", not "postranní panel": the term macOS uses in Czech for
  "Sidebar".
- ru "Скрыть / Показать боковое меню", not "боковую панель": the term macOS uses in
  Russian for "Sidebar".
- ru "Справка Real Estate Tracker", not "Руководство …": the app's Guide page is
  "Справка" in Russian, and macOS names its Help items this way ("Справка Finder").

## Consequences

- From page load, 12 Tab stops come before the page's first control instead of 17.
- A screen reader announces each segmented control as a radio group with its checked
  option; arrow keys change the choice without Tab.
- Arrow keys select at once: moving through the language or appearance group switches
  the language or theme at each step, as a native radio group does.
- Tests and capture flows that found an option as a pressed button find it as a radio.
- File, View and Help now hold the app's import, backup, sidebar, lens and guide
  actions, with ⇧⌘E, ⌃⌘S and ⇧⌘R. ⇧⌘E leaves the current page for Settings ▸ Backup &
  Restore, where the result shows.
