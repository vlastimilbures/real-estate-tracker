// Chart axes (ADR 0280 §1): the card picks its own ticks instead of leaving them to
// Recharts, so every Y label is the exact value of its gridline and every chart of one
// horizon shows the same years, whatever the card's width.
import { pickCzkAxisUnit, type CzkAxisUnit } from "../../lib/format";

/** The smallest and largest value a chart plots. */
export interface Extent {
  min: number;
  max: number;
}

/** Y ticks from the bottom up, `step` apart. */
export interface YTicks {
  step: number;
  ticks: number[];
}

const MANTISSAS = [1, 2, 2.5, 5] as const;
const MAX_INTERVALS = 6;
/** A percent axis steps by at least 5 points. */
const MIN_PCT_STEP = 0.05;
/** An empty or all-zero chart counts to one million Kč, or to 100 %. */
const EMPTY_TOP = { czk: 1_000_000, pct: 1 } as const;
/** Float noise allowed when a value sits on a tick. */
const EPS = 1e-9;

type Row = Readonly<Record<string, unknown>>;

/** The plotted extent: each value of `keys` for lines and bars, or, for a sign-stacked
 *  chart, each year's sum of its positive values and of its negative values. A gap (not a
 *  number) is skipped; with no value at all the extent is 0…0. */
export function plotExtent(
  rows: readonly Row[],
  keys: readonly string[],
  stacked: boolean,
): Extent {
  let min = 0;
  let max = 0;
  for (const row of rows) {
    let up = 0;
    let down = 0;
    for (const k of keys) {
      const v = row[k];
      if (typeof v !== "number" || !Number.isFinite(v)) continue;
      if (stacked) {
        if (v > 0) up += v;
        else down += v;
      } else {
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
    }
    min = Math.min(min, down);
    max = Math.max(max, up);
  }
  return { min, max };
}

/** `k × step` without the float tail (3 × 0.1 → 0.3). */
const tickAt = (k: number, step: number) => Number((k * step).toPrecision(12));

/** Y ticks for an extent: the smallest step of 1, 2, 2,5 or 5 × 10ⁿ (a percent axis: at
 *  least 5 points) that spans it in at most six intervals. The axis always includes 0, so
 *  it starts at 0 when nothing is negative (a percent axis, ADR 0133). */
export function yTicks(extent: Extent, kind: "czk" | "pct"): YTicks {
  const lo = Math.min(0, extent.min);
  const top =
    lo === 0 && extent.max <= 0 ? EMPTY_TOP[kind] : Math.max(0, extent.max);
  const minStep = kind === "pct" ? MIN_PCT_STEP : 0;
  for (let e = Math.floor(Math.log10((top - lo) / MAX_INTERVALS)); ; e++) {
    for (const m of MANTISSAS) {
      const step = tickAt(m, 10 ** e);
      if (step < minStep - EPS) continue;
      const from = Math.floor(lo / step + EPS);
      const to = Math.ceil(top / step - EPS);
      if (to - from > MAX_INTERVALS) continue;
      const ticks: number[] = [];
      for (let k = from; k <= to; k++) ticks.push(tickAt(k, step));
      return { step, ticks };
    }
  }
}

/** The decimals that print `x` exactly (0,5 → 1; 0,25 → 2; 25 → 0). */
function decimalsOf(x: number): number {
  let dp = 0;
  while (dp < 6 && Math.abs(x * 10 ** dp - Math.round(x * 10 ** dp)) > EPS)
    dp++;
  return dp;
}

/** A CZK axis unit by the top tick (one million reads 1,0 M, not 1 000 k), with the
 *  decimals of the step, so every label is exact. */
function czkUnit(y: YTicks, thousands: string): CzkAxisUnit {
  const unit = pickCzkAxisUnit(y.ticks, thousands);
  return { ...unit, dp: decimalsOf(y.step / unit.divisor) };
}

/** Year ticks: each year divisible by `step`, then the last year. A round year closer
 *  than 0,7 × step to the last is dropped (2050 beside 2056 crowds a narrow card); the first year leads only when it is at least
 *  0,6 × step before the first round year (or the last, with none between). */
export function yearTicks(years: readonly number[], step: number): number[] {
  const first = years[0];
  const last = years.at(-1);
  if (first === undefined || last === undefined) return [];
  const near = 0.6 * step;
  const round = years.filter((y) => y % step === 0 && last - y >= 0.7 * step);
  const next = round[0] ?? last;
  return next - first >= near ? [first, ...round, last] : [...round, last];
}

/** Both axes of a chart card: the Y ticks (and, for CZK, the unit they print in) and
 *  the X years. */
export function chartAxes(
  rows: readonly Row[],
  keys: readonly string[],
  opts: {
    kind: "czk" | "pct";
    stacked: boolean;
    /** 5, or 10 on a narrow card. */
    yearStep: number;
    /** The UI language's short word for thousands. */
    thousands: string;
  },
): { y: number[]; x: number[]; unit: CzkAxisUnit | undefined } {
  const y = yTicks(plotExtent(rows, keys, opts.stacked), opts.kind);
  const years = rows
    .map((r) => r.calendarYear)
    .filter((v): v is number => typeof v === "number");
  return {
    y: y.ticks,
    x: yearTicks(years, opts.yearStep),
    unit: opts.kind === "czk" ? czkUnit(y, opts.thousands) : undefined,
  };
}
