// Pure presentation model for Scenario compare: picks each scenario's nominal or real
// projection (the engine deflates with the scenario's own CPI, ADR 0023) and the
// key-figure rows for the lens.
import {
  fmtCzkM,
  fmtMultiple,
  fmtPct,
  fmtPp,
  fmtSigned,
  toNumber,
  EMPTY,
  orDash,
} from "../../lib/format";
import { ZERO, type Decimal } from "../../lib/money";
import type {
  PortfolioKPIs,
  ProjectionYear,
  Property,
  Scenario,
} from "../../engine";
import type { Dictionary } from "../../i18n";
import type { Mode } from "./lens";
import { irrReasonText } from "./irr";
import { lensKpis } from "./lensKpis";
import { at } from "../../lib/arrays";
import { BASE_SCENARIO_ID } from "./scenarios";
import { SERIES } from "./chartSeries";
import type { Cell, CellKind } from "./xlsxExport";

/** One compared scenario: its projection in both lenses and its KPIs. */
export interface CompareResult {
  id: string;
  name: string;
  projection: ProjectionYear[];
  realProjection: ProjectionYear[];
  kpis: PortfolioKPIs;
}

export interface CompareKpiRow {
  label: string;
  fmt: (r: CompareResult) => string;
  /** Why a cell has no value, shown as its tooltip. */
  note?: (r: CompareResult) => string | undefined;
  /** The cell points to the rebased-returns footnote (ADR 0089). */
  mark?: (r: CompareResult) => boolean;
  /** The Δ cell prints the formatted zero, so it reads secondary (ADR 0282 §6). */
  zero?: (r: CompareResult) => boolean;
}

/** A Values-view row with its typed cell for the Excel export (ADR 0108): `fmt` of the
 *  cell's value, rounded by `kind`, is the table's text. */
export interface CompareValueRow extends CompareKpiRow {
  kind: CellKind;
  value: (r: CompareResult) => Cell;
}

const pct = (d: Decimal | null) => orDash(d, fmtPct);
const mult = (d: Decimal | null) => orDash(d, fmtMultiple);

const rowsOf = (r: CompareResult, mode: Mode) =>
  mode === "real" ? r.realProjection : r.projection;

/** Equity in projection year 0 (CPI₀ = 1, so it is the same in both lenses). */
const startingEquity = (r: CompareResult) => at(r.projection, 0).equity;

/** A crash at Today lowers starting equity, so the returns are rebased (ADR 0089). */
const startsDifferently = (r: CompareResult, base: CompareResult) =>
  !startingEquity(r).eq(startingEquity(base));

interface LineStyle {
  color: string;
  dash?: string;
}

/** Up to four lines per chart (Base + 3 picks), each with its own colour and dash so
 *  they read in greyscale too; cycles if more are somehow selected (ADR 0114). */
const COMPARE_STYLES: readonly LineStyle[] = [
  { color: SERIES.petrol },
  { color: SERIES.clay, dash: "6 3" },
  { color: SERIES.brass, dash: "2 3" },
  { color: SERIES.slate, dash: "8 3 2 3" },
];

/** The line style of the i-th compared scenario; the first (Base, when shown) is solid. */
export function compareSeriesStyle(i: number): LineStyle {
  return at(COMPARE_STYLES, i % COMPARE_STYLES.length);
}

/** Base's line width and the scenarios', in px: Base is drawn thick and on top so a
 *  scenario along it does not hide it (ADR 0280 §7). */
const BASE_WIDTH = 2.5;
const SCENARIO_WIDTH = 1.5;

/** The compare charts' series: one line per result, keyed by position, with its colour,
 *  dash and width (ADR 0114, ADR 0280 §7). */
export function compareChartSeries(results: readonly CompareResult[]) {
  return results.map((r, i) => {
    const { color, dash } = compareSeriesStyle(i);
    return {
      key: `s${i}`,
      name: r.name,
      color,
      dash,
      width: r.id === BASE_SCENARIO_ID ? BASE_WIDTH : SCENARIO_WIDTH,
    };
  });
}

/** The Base scenario among the compared results, if it is selected. */
export function compareBase(
  results: CompareResult[],
): CompareResult | undefined {
  return results.find((r) => r.id === BASE_SCENARIO_ID);
}

/** How the key figures read: the values, or each scenario minus Base (ADR 0097). */
export type CompareView = "values" | "delta";

/** The key-figures table's metric column width for `n` scenario columns: the metric
 *  column takes 1.4 shares, each scenario one, as a plain percentage (table columns
 *  ignore calc() with %). */
export function metricColumnWidth(n: number): string {
  return `${(140 / (1.4 + n)).toFixed(2)}%`;
}

/** One Δ-vs-Base cell: its text, when it has no value why, and whether the text is the
 *  formatted zero (it follows the printed text, ADR 0178). */
interface DeltaCell {
  text: string;
  note?: string | undefined;
  zero?: boolean;
}

interface KpiRowSpec extends CompareValueRow {
  /** The scenario's value minus Base's, in the row's unit (ADR 0097). Rows without
   *  one are hidden in the Δ view. */
  delta?: (r: CompareResult, base: CompareResult) => DeltaCell;
}

/** Key-figure rows. Starting equity and Δ net worth vs Base lead (ADR 0089); net worth
 *  shows both lenses; the multiple, CAGR, cumulative cash flow and IRR follow the lens
 *  (ADR 0087). The Δ row needs Base in the comparison. In the Δ view (with Base) every
 *  cell shows the scenario minus Base and the Δ net worth row is dropped (ADR 0097). */
export function compareKpiRows(
  t: Dictionary,
  mode: Mode,
  base?: CompareResult,
  view: CompareView = "values",
): CompareKpiRow[] {
  const rows = kpiRowSpecs(t, mode, base);
  if (view === "values" || !base) return rows;
  return rows.flatMap(({ delta, ...row }) =>
    delta
      ? [
          {
            ...row,
            fmt: (r: CompareResult) =>
              r.id === base.id ? EMPTY : delta(r, base).text,
            note: (r: CompareResult) =>
              r.id === base.id ? undefined : delta(r, base).note,
            zero: (r: CompareResult) =>
              r.id !== base.id && delta(r, base).zero === true,
          },
        ]
      : [],
  );
}

/** The Values-view key figures with their typed cells, for the Excel export (ADR 0108). */
export function compareValueRows(
  t: Dictionary,
  mode: Mode,
  base?: CompareResult,
): CompareValueRow[] {
  return kpiRowSpecs(t, mode, base);
}

/** What every key-figure row reads: the dictionary, the lens and Base. */
interface KpiCtx {
  t: Dictionary;
  real: boolean;
  base: CompareResult | undefined;
  lens: (r: CompareResult) => ReturnType<typeof lensKpis>;
  rebased: (r: CompareResult) => boolean;
  /** The Δ cell when Base has no value. */
  missingBase: DeltaCell;
}

// Δ cells: "—" when either side has no value, with a note when Base is the one missing.
const decimalDelta =
  (
    missingBase: DeltaCell,
    pick: (r: CompareResult) => Decimal | null,
    fmt: (d: Decimal) => string,
  ) =>
  (r: CompareResult, b: CompareResult): DeltaCell => {
    const v = pick(r);
    const w = pick(b);
    if (v === null) return { text: EMPTY };
    if (w === null) return missingBase;
    const text = fmtSigned(v.minus(w), fmt);
    return { text, zero: text === fmt(ZERO) };
  };

const yearDelta =
  (ctx: KpiCtx, pick: (r: CompareResult) => number | null) =>
  (r: CompareResult, b: CompareResult): DeltaCell => {
    const v = pick(r);
    const w = pick(b);
    if (v === null) return { text: EMPTY };
    if (w === null) return ctx.missingBase;
    return { text: ctx.t.scenarios.deltaYears(v - w), zero: v === w };
  };

const ppFmt = (ctx: KpiCtx) => (d: Decimal) =>
  `${fmtPp(d)} ${ctx.t.scenarios.ppSuffix}`;

function kpiRowSpecs(
  t: Dictionary,
  mode: Mode,
  base: CompareResult | undefined,
): KpiRowSpec[] {
  const lens = (r: CompareResult) => lensKpis(r.kpis, mode);
  const ctx: KpiCtx = {
    t,
    real: mode === "real",
    base,
    lens,
    rebased: (r) => base !== undefined && startsDifferently(r, base),
    missingBase: { text: EMPTY, note: t.scenarios.deltaNoBaseValue },
  };
  return [...equityRows(ctx), ...wealthRows(ctx), ...cashRows(ctx)];
}

/** Starting equity, then Δ net worth vs Base when Base is in the comparison. */
function equityRows(ctx: KpiCtx): KpiRowSpec[] {
  const s = ctx.t.scenarios;
  const { base } = ctx;
  const netWorth = (r: CompareResult) => ctx.lens(r).netWorth;
  return [
    {
      label: s.kpiStartingEquity,
      fmt: (r) => fmtCzkM(startingEquity(r)),
      kind: "money",
      value: startingEquity,
      delta: decimalDelta(ctx.missingBase, startingEquity, fmtCzkM),
    },
    ...(base
      ? [
          {
            label: s.kpiNetWorthDeltaVsBase,
            fmt: (r: CompareResult) => {
              if (r.id === base.id) return EMPTY;
              return fmtSigned(netWorth(r).minus(netWorth(base)), fmtCzkM);
            },
            kind: "money" as const,
            value: (r: CompareResult) =>
              r.id === base.id ? null : netWorth(r).minus(netWorth(base)),
          },
        ]
      : []),
  ];
}

/** Net worth in both lenses, the multiple and the CAGR. */
function wealthRows(ctx: KpiCtx): KpiRowSpec[] {
  const s = ctx.t.scenarios;
  const { missingBase, rebased } = ctx;
  const multiple = (r: CompareResult) => ctx.lens(r).netWorthMultiple;
  const cagr = (r: CompareResult) => ctx.lens(r).cagr;
  return [
    {
      label: s.kpiNetWorthNominal,
      fmt: (r) => fmtCzkM(r.kpis.netWorthNominal),
      kind: "money",
      value: (r) => r.kpis.netWorthNominal,
      delta: decimalDelta(missingBase, (r) => r.kpis.netWorthNominal, fmtCzkM),
    },
    {
      label: s.kpiNetWorthReal,
      fmt: (r) => fmtCzkM(r.kpis.netWorthReal),
      kind: "money",
      value: (r) => r.kpis.netWorthReal,
      delta: decimalDelta(missingBase, (r) => r.kpis.netWorthReal, fmtCzkM),
    },
    {
      label: s.kpiNetWorthMultiple,
      fmt: (r) => mult(multiple(r)),
      kind: "multiple",
      value: multiple,
      mark: rebased,
      delta: decimalDelta(missingBase, multiple, fmtMultiple),
    },
    {
      label: ctx.real ? s.kpiCagrReal : s.kpiCagrNominal,
      fmt: (r) => pct(cagr(r)),
      kind: "percent",
      value: cagr,
      mark: rebased,
      delta: decimalDelta(missingBase, cagr, ppFmt(ctx)),
    },
  ];
}

/** Cumulative cash to owner, levered IRR and the two milestone years. */
function cashRows(ctx: KpiCtx): KpiRowSpec[] {
  const { t, lens } = ctx;
  const s = t.scenarios;
  const cumCf = (r: CompareResult) => lens(r).cumulativeNetCashFlow;
  const firstCfYear = (r: CompareResult) => r.kpis.firstCashFlowPositiveYear;
  const debtFreeYear = (r: CompareResult) => r.kpis.debtFreeYear;
  return [
    {
      label: s.kpiCumulativeCashToOwner,
      fmt: (r) => fmtCzkM(cumCf(r)),
      kind: "money",
      value: cumCf,
      delta: decimalDelta(ctx.missingBase, cumCf, fmtCzkM),
    },
    irrRow(ctx),
    {
      label: s.kpiFirstCfPositiveYear,
      fmt: (r) => orDash(firstCfYear(r), String),
      kind: "int",
      value: firstCfYear,
      delta: yearDelta(ctx, firstCfYear),
    },
    {
      label: s.kpiDebtFreeYear,
      fmt: (r) => orDash(debtFreeYear(r), String),
      kind: "int",
      value: debtFreeYear,
      delta: yearDelta(ctx, debtFreeYear),
    },
  ];
}

function irrRow(ctx: KpiCtx): KpiRowSpec {
  const { t, lens } = ctx;
  const s = t.scenarios;
  const irrRate = (r: CompareResult) => lens(r).leveredIrr.rate;
  const irrDelta = decimalDelta(ctx.missingBase, irrRate, ppFmt(ctx));
  return {
    label: ctx.real ? s.kpiLeveredIrrReal : s.kpiLeveredIrrNominal,
    fmt: (r) => {
      const rate = irrRate(r);
      return rate ? fmtPct(rate) : t.common.notApplicable;
    },
    kind: "percent",
    value: (r) => irrRate(r) ?? t.common.notApplicable,
    note: (r) => irrReasonText(t, lens(r).leveredIrr.reason),
    mark: ctx.rebased,
    // A scenario IRR without a value keeps its reason.
    delta: (r, b) =>
      irrRate(r) === null
        ? {
            text: EMPTY,
            note: irrReasonText(t, lens(r).leveredIrr.reason),
          }
        : irrDelta(r, b),
  };
}

/** Footnote for the marked returns: names each scenario whose starting equity differs
 *  from Base's; null without Base or when none differs (ADR 0089). */
export function compareFootnote(
  t: Pick<Dictionary, "scenarios">,
  results: CompareResult[],
): string | null {
  const base = compareBase(results);
  if (!base) return null;
  const names = results
    .filter((r) => startsDifferently(r, base))
    .map((r) => r.name);
  return names.length
    ? t.scenarios.rebasedReturnsFootnote(names.join(", "))
    : null;
}

/** One line per scenario naming the active properties whose own rate its appreciation or
 *  rent-indexation level does not replace (ADR 0102 §3, ADR 0190). */
export function ownRateNotes(
  t: Pick<Dictionary, "scenarios">,
  scenarios: Scenario[],
  properties: Property[],
): string[] {
  return scenarios.flatMap((s) => {
    const { appreciationPa, rentIndexationPa } = s.overrides;
    const names = properties
      .filter(
        (p) =>
          p.active &&
          ((appreciationPa !== undefined &&
            p.appreciationOverridePa !== undefined) ||
            (rentIndexationPa !== undefined &&
              p.rentIndexOverridePa !== undefined)),
      )
      .map((p) => p.name);
    return names.length
      ? [t.scenarios.levelNotApplied(s.name, names.join(", "))]
      : [];
  });
}

/** Key-figures panel hint for the lens. */
export function compareHint(
  t: Pick<Dictionary, "scenarios">,
  mode: Mode,
): string {
  return mode === "real"
    ? t.scenarios.keyFiguresHintReal
    : t.scenarios.keyFiguresHint;
}

/** One chart row per year with each scenario's metric under the lens, keyed s0, s1, …
 *  A null metric (LTV on no value, ADR 0133) stays null: a gap, not 0. A `flow` metric
 *  has no opening year, so year 0 is null too, as in the projection grid (ADR 0159). */
export function mergeCompareMetric(
  results: CompareResult[],
  mode: Mode,
  pick: (y: ProjectionYear) => Decimal | null,
  opts: { flow?: boolean } = {},
): Record<string, number | null>[] {
  return rowsOf(at(results, 0), mode).map((y, t) => {
    const row: Record<string, number | null> = {
      year: y.year,
      calendarYear: y.calendarYear,
    };
    results.forEach((r, i) => {
      const v = opts.flow && y.year <= 0 ? null : pick(at(rowsOf(r, mode), t));
      row[`s${i}`] = v === null ? null : toNumber(v);
    });
    return row;
  });
}
