# 0284. The calendar starts on Monday in every language and is compact

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-21
- Source: issue #781 (2026-12 design review, unit U5, finding G32; tracking #744)
- Topic: UI: date picker
- Trigger: every time the owner opens the calendar beside a date field
- Likelihood: routine (every date field in the forms)

## Context

The calendar beside each date field started its week on Sunday in English and on Monday in
Czech and Russian, from a `calendar.weekStartsOn` key in each dictionary. The calendar
already uses the British date-fns locale in English, and dates always follow the Czech
format (`dd.mm.yyyy`, CLAUDE.md §5) whatever the language, so a Sunday-first week was the
one place where English broke that rule.

The popover measured about 325 × 310 px and covered half a chart. `forms.css` asked for
34 px day cells, but react-day-picker sizes the day button with its own
`--rdp-day_button-width` / `--rdp-day_button-height` (42 px), which kept each cell at 44 px.

## Decision

A round of UI adjustments (ADR 0272 point 3):

1. **Monday first in every language.** `DateCalendar` passes `weekStartsOn={1}` itself. The
   `calendar.weekStartsOn` key leaves the en, cs and ru dictionaries; the weekday names stay
   in the dictionaries, indexed by `getDay()`.
2. **Compact grid.** Day cells are 34 px and day buttons 32 px, set through the library's
   variables in the date-popover block of `src/ui/components/forms.css`, so the popover is
   about 260 px wide. The selected-day circle, today's marker, the focus ring and the
   disabled days keep their look.
3. **Unchanged.** Typing a date, the date bounds and keyboard navigation in the grid do not
   change. The popover still sits above a modal.

## Consequences

- English weekday headers read Mo … Su; Czech and Russian keep their order.
- Tests: `src/ui/components/__tests__/DateInput.test.tsx` (the weekday row starts on Monday
  in en, cs and ru), `src/i18n/__tests__/dictionaries.test.ts` (no `calendar.weekStartsOn`
  key) and `src/ui/styles/__tests__/datePopoverSize.test.ts` (34 px cells, 32 px buttons).
- No engine, parity, golden, stored-data or export change. No copy change, so no
  `docs/decisions/wording.md` entry.
