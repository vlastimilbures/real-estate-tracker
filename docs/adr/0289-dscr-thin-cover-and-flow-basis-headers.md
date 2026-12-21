# 0289. DSCR has a word for each band; the Properties flow headers name their basis

- Status: Accepted (owner-delegated, night run 2026-12-20; owner review pending)
- Date: 2026-12-21
- Source: issue #775 (unit U12 of the 2026-12 design review, findings G11 and G12;
  tracking #744). Decided by the orchestrator of the 2026-12-20 night run under the
  owner's delegation.
- Amends: [0195](0195-health-marker.md) (§1: the DSCR words change; the bands, thresholds
  and shapes do not), [0205](0205-properties-list-fits.md) (§2: the legend lists three DSCR
  entries) and the column labels (the Net cash flow and NOI headers carry "/yr")
- Related: [0282](0282-pages-style-round-2026-12.md) §8 (the same issue's undrawn note on
  one line), [0126](0126-degenerate-kpis.md) (no debt, no word),
  [0111](0111-table-context-line.md) (the page's context line says "flows per year")
- Topic: Health marker: DSCR words
- Trigger: every look at a DSCR between 1,0 and 1,2 (the Dashboard tile, the Property
  detail tile, a Properties row or total), and every look at the Properties list
- Likelihood: routine (the sample portfolio's DSCR is 1,02x at Today and 1,03x five
  years on)

## Context

- `dscrBand` has three bands: good from 1,2, warn from 1,0 to below 1,2, bad below 1,0
  (`src/ui/model/health.ts`). `dscrBandWord` had two words, "Covers debt" for good and
  warn alike and "Shortfall" for bad, so an amber warning triangle sat beside a
  reassuring word ("1,03x ▲ Covers debt"), and the Properties legend merged two markers
  under one word ("● ▲ Covers debt ◆ Shortfall").
- The Properties list shows flows per year, the tiles of Property detail per month
  ("(6 433 Kč)/mo"). Only the page's context line said "flows per year"; the column
  headers did not.

## Decision

1. **A third DSCR word.** `dscrBandWord` follows `dscrBand`: good reads
   `dashboard.badgeCoversDebt`, warn reads the new `dashboard.badgeThinCover`, bad reads
   `dashboard.badgeShortfall`. Thresholds, shapes and colours are unchanged. The word is
   the marker's tooltip and screen-reader text (ADR 0195 §2) and the visible word in the
   tiles' feet (ADR 0195 §3), so every place follows: the Dashboard DSCR tile, the
   Property detail DSCR tile, the Properties rows and total.

   | Key                        | en         | cs          | ru          |
   | -------------------------- | ---------- | ----------- | ----------- |
   | `dashboard.badgeThinCover` | Thin cover | Těsné krytí | Малый запас |

2. **The legend lists one entry per DSCR band:** "DSCR ● Covers debt ▲ Thin cover
   ◆ Shortfall" (`bandLegend`, `src/ui/model/properties.ts`). Amends ADR 0205 §2.
3. **The two flow headers of the Properties list name their basis.** The keys are used
   only by that list, so their text changes; no new keys. The headers are the columns'
   accessible names.

   | Key                         | en                | cs                   | ru                         |
   | --------------------------- | ----------------- | -------------------- | -------------------------- |
   | `properties.colNetCashFlow` | Net cash flow /yr | Čistý cash flow /rok | Чистый денежный поток /год |
   | `properties.colNoi`         | NOI /yr           | NOI /rok             | NOI /год                   |

   The cs Net cash flow header has a no-break space inside the compound
   (`Čistý cash\u00a0flow /rok`), so when the header wraps it breaks after "Čistý" and
   never inside "cash flow". The ru Net cash flow header has two
   (`Чистый\u00a0денежный поток\u00a0/год`), so its one break is after "денежный": it
   reads "Чистый денежный / поток /год" and never takes three lines. Without them, the
   Linux fonts of CI's capture wrapped it to three lines beside a long property name
   (`14-properties-long-name`), over ADR 0158's limit of two. The context line keeps
   "flows per year".

4. **Unchanged:** the DSCR info tip and the Guide ("Above 1 = rent covers the
   mortgage") stay true for the warn band, so their text does not change; LTV's words;
   the column order; no computed number.

## Consequences

- The cs and ru texts were drafted in the design review; the owner may reword them
  (a wording change to an accessible name needs an ADR, CLAUDE.md §8).
- At 1280 × 800 every column of the Properties list stays in view in en, cs and ru, and
  at the 900 px minimum the first four columns stay clear of the pinned actions
  (`expectPropertiesFit`, ADR 0205).
- Tests: `health.test.ts` (the word at 1,00, 1,19, 1,20 and 0,99), `properties.test.ts`
  (three legend items, one band each), `Properties.test.tsx` (the headers carry the
  basis in en, cs and ru).
