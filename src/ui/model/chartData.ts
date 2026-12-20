// Pure chart-data helpers (kept out of the component file so fast-refresh stays happy).
// Engine Decimals → plain numbers happens HERE, the chart boundary.
import type { Decimal } from "../../lib/money";
import { toNumber } from "../../lib/format";
import { equityBridge } from "../../engine";
import { yearLabel, type SeriesRow } from "./projection";
import type { Dictionary } from "../../i18n";
import { at } from "../../lib/arrays";

// A type alias (not interface) so it's structurally assignable to Record<string, number>
// — the charts accept arbitrary string-keyed series for the Scenarios compare view.
export type ChartRow = {
  /** Projection year t (0 = opening), for the "Y5 · 2031" tooltip label. */
  year: number;
  calendarYear: number;
  value: number;
  balance: number;
  // ADR 0169: the drawn balance + the tranches not drawn yet, plotted dashed only while
  // a tranche is ahead and in the year after, so it ends on the drawn line; else null.
  committedDebt: number | null;
  equity: number;
  ltv: number | null; // null: debt on no value, a gap in the line (ADR 0133)
  // Flows are null in year 0 (the opening point has none), so the lines start at year 1
  // instead of rising from a plotted 0.
  grossRent: number | null;
  effectiveRent: number | null;
  noi: number | null;
  debtService: number | null;
  netCashFlow: number | null;
};

// Year-on-year equity change in the four stacks the chart draws: the engine's
// `equityBridge` (ADR 0165, 0170), converted to numbers at this chart boundary.
export type EquityChangeRow = {
  year: number;
  calendarYear: number;
  appreciation: number; // value[t] − value[t−1] − purchases  (negative in a crash year)
  purchases: number; // value bought in less its undrawn tranches + value drawn into a development flat (≥ 0, ADR 0165, 0170)
  paydown: number; // principal repaid in year t, prepaid included (≥ 0) (equity gained by repaying)
  drawdown: number; // −(new debt drawn or committed in year t) (equity lost to fresh borrowing)
};

/** Per-year equity change decomposed into appreciation + purchases + debt paydown + new
 *  draws, from year 1 (year 0 is the opening snapshot — no prior year). */
export function toEquityChangeRows(series: SeriesRow[]): EquityChangeRow[] {
  const n = (d: Decimal) => toNumber(d);
  return equityBridge(series).map((b) => ({
    year: b.year,
    calendarYear: b.calendarYear,
    appreciation: n(b.appreciation),
    purchases: n(b.purchases),
    paydown: n(b.paydown),
    drawdown: n(b.drawdown),
  }));
}

/** True when some year has a purchase or a development draw: the chart shows the
 *  Purchases stack only then (ADR 0165, ADR 0170), so a portfolio owned at baseDate
 *  without one keeps its three stacks. */
export function hasPurchases(rows: EquityChangeRow[]): boolean {
  return rows.some((r) => r.purchases !== 0);
}

/** True when some year has development tranches not drawn yet: the value and debt
 *  chart then adds the dashed committed-debt line (ADR 0169). */
export function hasUndrawn(rows: ChartRow[]): boolean {
  return rows.some((r) => r.committedDebt !== null);
}

/** Decimal series → plain-number rows for plotting. */
export function toChartRows(series: SeriesRow[]): ChartRow[] {
  const n = (d: Decimal) => toNumber(d);
  return series.map((r, i) => {
    const flow = (d: Decimal) => (r.year <= 0 ? null : n(d));
    const prev = i > 0 ? at(series, i - 1) : undefined;
    const drawing =
      !r.undrawnDebt.isZero() || (prev && !prev.undrawnDebt.isZero());
    return {
      year: r.year,
      calendarYear: r.calendarYear,
      // The drawn balance, and the value less the tranches not drawn yet, so
      // value − debt = equity (ADR 0169).
      value: n(r.reportedValue),
      balance: n(r.balance),
      committedDebt: drawing ? n(r.committedDebt) : null,
      equity: n(r.equity),
      ltv: r.ltv === null ? null : n(r.ltv),
      grossRent: flow(r.grossRent),
      effectiveRent: flow(r.effectiveRent),
      noi: flow(r.noi),
      debtService: flow(r.debtService),
      netCashFlow: flow(r.netCashFlow),
    };
  });
}

/** A hovered point's value for the tooltip: a gap (null, e.g. a year-0 flow) stays null. */
export function tipValue(v: unknown): number | null {
  return v === null || v === undefined ? null : Number(v);
}

/** One tooltip row: a series' label, value, colour and dash (ADR 0114). */
export interface TipItem {
  label: string;
  value: number | null; // null: not plotted (e.g. a year-0 flow) ⇒ "—"
  color: string;
  dash?: string | undefined;
  kind: "czk" | "pct";
}

/** Tooltip rows for keyed series. Name and dash come from `series`: Recharts' payload
 *  carries neither (ADR 0114). The colour comes from the payload. */
export function seriesTipItems(
  payload:
    | readonly { dataKey?: unknown; value?: unknown; color?: unknown }[]
    | undefined,
  series: readonly { key: string; name: string; dash?: string | undefined }[],
  kind: TipItem["kind"],
  value: (v: unknown) => number | null = tipValue,
): TipItem[] {
  // In the series' (legend) order, not the drawing order (ADR 0280 §7); a key not in
  // `series` goes last.
  const rank = (p: { dataKey?: unknown }) => {
    const i = series.findIndex((x) => x.key === p.dataKey);
    return i < 0 ? series.length : i;
  };
  return [...(payload ?? [])]
    .sort((a, b) => rank(a) - rank(b))
    .map((p) => {
      const s = series.find((x) => x.key === p.dataKey);
      return {
        label: s?.name ?? String(p.dataKey),
        value: value(p.value),
        color: String(p.color),
        dash: s?.dash,
        kind,
      };
    });
}

/** A line's width when its series names none, in px. */
export const LINE_WIDTH = 2;

/** The lines in drawing order: a thicker line is drawn later, on top, so Base stays
 *  visible over a scenario that runs along it; equal widths keep their order
 *  (ADR 0280 §7). */
export function lineDrawOrder<S extends { width?: number | undefined }>(
  series: readonly S[],
): S[] {
  const w = (s: S) => s.width ?? LINE_WIDTH;
  return [...series].sort((a, b) => w(a) - w(b));
}

/** A chart-table cell's value: a plotted number, or null for a gap. */
export function tableValue(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** A chart-table row's year cell: "Y5 · 2031" when the row carries the projection year,
 *  else its calendar year. */
export function tableYear(
  t: Pick<Dictionary, "projGrid">,
  row: Readonly<Record<string, unknown>>,
): string {
  const { year, calendarYear } = row;
  return typeof year === "number" && typeof calendarYear === "number"
    ? yearLabel(t, year, calendarYear)
    : String(calendarYear ?? "");
}

/** Total line of a stacked-bar tooltip: the sum of the hovered bars' plotted values. */
export function tooltipTotal(values: readonly number[]): number {
  return values.reduce((sum, v) => sum + v, 0);
}

/** Which side of the as-of marker's line its year label sits (ADR 0286): right of it in
 *  the first half of the plotted years, left of it after, so it stays inside the plot. */
export function asOfLabelSide(
  year: number,
  rows: readonly { calendarYear?: unknown }[],
): "left" | "right" {
  const first = Number(rows[0]?.calendarYear);
  const last = Number(rows.at(-1)?.calendarYear);
  return year > (first + last) / 2 ? "left" : "right";
}
