// Display formatting — Czech accounting conventions (CLAUDE.md §5). PURE and
// display-only: this is the boundary where Decimal precision becomes a human string.
// Rounding happens HERE and nowhere in the engine. Czech rendering throughout (the app
// is a Czech real-estate tracker: "Kč", dd.mm.yyyy dates) → space thousands separator,
// comma decimal separator, space before the unit.
import { D, Decimal, type Numeric } from "./money";

/** The display currency. Amounts are always CZK: the engine, the database and the parity
 *  targets are in CZK and are never converted, so there is no currency picker
 *  (ADR 0058). */
export const CZK = {
  /** Suffix appended to whole amounts. */
  symbol: "Kč",
  /** Axis/hero label for millions. */
  millionsLabel: "M Kč",
} as const;

const MINUS = "−"; // real minus sign, not a hyphen
const NBSP = "\u00A0";

/** What a cell or figure shows when it has no value. */
export const EMPTY = "—";

/** `fmt(value)`, or `EMPTY` when there is no value. */
export function orDash<T>(
  value: T | null | undefined,
  fmt: (value: T) => string,
): string {
  return value === null || value === undefined ? EMPTY : fmt(value);
}

/** Group a non-negative integer string into space-separated thousands: 28730000 → "28 730 000". */
function groupThousands(intDigits: string): string {
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/** Czech decimal: fixed dp, comma separator, grouped integer part. */
function fmtFixed(value: Numeric, dp: number): { neg: boolean; body: string } {
  const d = D(value);
  const fixed = d.abs().toFixed(dp); // round-half-up via Decimal
  // The sign follows the rounded value: −0.0004 shows as "0,0", not "−0,0".
  const neg = d.isNegative() && !D(fixed).isZero();
  const [int = "", frac] = fixed.split(".");
  const body = groupThousands(int) + (frac ? `,${frac}` : "");
  return { neg, body };
}

/** `text` with the minus sign in front when `neg`. */
function signed(neg: boolean, text: string): string {
  return neg ? `${MINUS}${text}` : text;
}

// Display-only number helpers. They live here, not in lib/money, so the engine (which may
// import only lib/money and lib/rules, ADR 0244) cannot reach a float conversion
// (CLAUDE.md §5).

/** Round a Decimal to whole CZK (display helper). */
export function roundCzk(value: Numeric): Decimal {
  return D(value).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
}

/** Convert a Decimal to a plain number at the display boundary only. The one route from
 *  Decimal to number: the chart rows, the spreadsheet cells and the export all use it. */
export function toNumber(value: Numeric): number {
  return D(value).toNumber();
}

export interface MoneyOpts {
  /** Wrap negatives in parentheses instead of a leading minus (accounting style). */
  parens?: boolean;
  /** Append the " Kč" suffix (default true). */
  suffix?: boolean;
  /** Decimal places (default 0: whole CZK). */
  decimals?: number;
}

/** `#,##0 "Kč"` — whole CZK, space-grouped. Negatives: parens (accounting) or leading minus. */
export function fmtCzk(value: Numeric, opts: MoneyOpts = {}): string {
  const { parens = false, suffix = true, decimals = 0 } = opts;
  const { neg, body } = fmtFixed(
    decimals === 0 ? roundCzk(value) : value,
    decimals,
  );
  const withUnit = suffix ? `${body} ${CZK.symbol}` : body;
  return neg && parens ? `(${withUnit})` : signed(neg, withUnit);
}

/** A whole number, space-grouped, with a leading minus: 28730000 → "28 730 000". */
export function fmtInt(value: Numeric): string {
  const { neg, body } = fmtFixed(roundCzk(value), 0);
  return signed(neg, body);
}

/** A stored number as written (ADR 0180 §2): grouped thousands, a comma decimal and every
 *  decimal kept — 10000.4 → "10 000,4", where `fmtCzk` would round it to "10 000". */
export function fmtNumber(value: Numeric): string {
  const d = D(value);
  if (!d.isFinite()) return d.toString(); // "NaN" / "Infinity", never a render crash
  const { neg, body } = fmtFixed(d, d.decimalPlaces());
  return signed(neg, body);
}

/** `M Kč` — millions with `dp` decimals, for hero tiles and chart axes. */
export function fmtCzkM(value: Numeric, dp = 1): string {
  const millions = D(value).div(1_000_000);
  const { neg, body } = fmtFixed(millions, dp);
  return signed(neg, `${body} ${CZK.millionsLabel}`);
}

/** `M` — millions with `dp` decimals and no "Kč": the first amount of a pair that
 *  prints its unit once, after the second (the KPI band's assets · debt, ADR 0282 §2). */
export function fmtM(value: Numeric, dp = 1): string {
  const millions = D(value).div(1_000_000);
  const { neg, body } = fmtFixed(millions, dp);
  return signed(neg, `${body} M`);
}

/** A CZK axis-unit choice for a chart, driven by the max absolute value in its data. */
export interface CzkAxisUnit {
  divisor: number;
  dp: number;
  /** Human label for the unit subtitle on ChartCard, e.g. "M Kč" / "tis. Kč" / "Kč". */
  label: string;
  /** Compact suffix appended to each tick label, e.g. "M" / "tis." / "" (plain Kč). */
  shortLabel: string;
}

/** The axis units by the largest value they take, largest first (Kč below 1 000). */
const AXIS_UNITS = [
  { from: 10_000_000, divisor: 1_000_000, dp: 0 },
  { from: 1_000_000, divisor: 1_000_000, dp: 1 },
  { from: 10_000, divisor: 1_000, dp: 0 },
  { from: 1_000, divisor: 1_000, dp: 1 },
] as const;
const PLAIN_KC = { from: 0, divisor: 1, dp: 0 } as const;

/** A unit's labels: M Kč, the language's thousands word, or plain Kč. */
function axisUnit(
  { divisor, dp }: { divisor: number; dp: number },
  thousands: string,
): CzkAxisUnit {
  if (divisor === 1_000_000)
    return { divisor, dp, label: CZK.millionsLabel, shortLabel: "M" };
  if (divisor === 1_000)
    return {
      divisor,
      dp,
      label: `${thousands} ${CZK.symbol}`,
      shortLabel: thousands,
    };
  return { divisor, dp, label: CZK.symbol, shortLabel: "" };
}

/**
 * Pick axis units (M Kč / tis. Kč / Kč) and decimals from a set of numeric values.
 * Looks at the max absolute value and chooses the divisor that keeps ticks readable.
 * Empty / all-zero input falls back to millions (the historical default).
 */
export function pickCzkAxisUnit(
  values: readonly number[],
  /** The UI language's short word for thousands; Czech "tis." by default. */
  thousands = "tis.",
): CzkAxisUnit {
  let maxAbs = 0;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    const a = Math.abs(v);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs === 0) return axisUnit(AXIS_UNITS[0], thousands);
  const pick = AXIS_UNITS.find((u) => maxAbs >= u.from) ?? PLAIN_KC;
  return axisUnit(pick, thousands);
}

/** Format a value for a chart axis using a pre-picked unit (no unit suffix — that's the subtitle). */
export function fmtCzkAxisValue(value: Numeric, unit: CzkAxisUnit): string {
  const scaled = D(value).div(unit.divisor);
  const { neg, body } = fmtFixed(scaled, unit.dp);
  return signed(neg, body);
}

/** The text with every space non-breaking, so an amount and its unit stay together
 *  ("9,4 M Kč" never breaks before "Kč"). */
export function noBreak(text: string): string {
  return text.replace(/ /g, NBSP);
}

/** Format a value for a chart Y-axis tick, appending a compact unit suffix (e.g. "120 M").
 *  Non-breaking spaces throughout, so a tick never wraps (ADR 0114). Zero reads "0", with
 *  no decimals and no unit (ADR 0280). */
export function fmtCzkAxisTick(value: Numeric, unit: CzkAxisUnit): string {
  if (D(value).isZero()) return "0";
  const num = fmtCzkAxisValue(value, unit);
  const tick = unit.shortLabel ? `${num} ${unit.shortLabel}` : num;
  return noBreak(tick);
}

/** `0.0%` — ratio (0.331) → "33,1 %". */
export function fmtPct(value: Numeric, dp = 1): string {
  const { neg, body } = fmtFixed(D(value).times(100), dp);
  return signed(neg, `${body} %`);
}

/** Percentage points, bare — ratio (0.02) → "2,0"; the caller adds the localised unit. */
export function fmtPp(value: Numeric, dp = 1): string {
  const { neg, body } = fmtFixed(D(value).times(100), dp);
  return signed(neg, body);
}

/** A difference with "+" on a gain, by any formatter above. The sign follows the printed
 *  value: a gain whose text equals the formatted zero stays bare, and a loss is signed by
 *  `fmt` itself (ADR 0178). */
export function fmtSigned(
  value: Numeric,
  fmt: (value: Decimal) => string,
): string {
  const d = D(value);
  const text = fmt(d);
  return d.greaterThan(0) && text !== fmt(D(0)) ? `+${text}` : text;
}

/** `0.00x` — multiple → "4,85x". */
export function fmtMultiple(value: Numeric, dp = 2): string {
  const { neg, body } = fmtFixed(value, dp);
  return signed(neg, `${body}x`);
}

/** DSCR display cap (SPEC, ADR 0035): above 99× a tiny debt service would show an absurd
 *  multiple, so it reads ">99,00x". Display only; the engine value is unchanged. */
const DSCR_CAP = 99;
export function fmtDscr(value: Numeric): string {
  return D(value).greaterThan(DSCR_CAP)
    ? `>${fmtMultiple(DSCR_CAP)}`
    : fmtMultiple(value);
}

// --- spreadsheet cells (ADR 0010) ---------------------------------------------------
// The number an exported cell holds is rounded exactly as the matching fmt* helper
// rounds it for the screen, and stays a number so Excel can still sum it.

/** A value shown with `fmtCzk`: whole units. */
export function cellMoney(value: Numeric): number {
  return toNumber(roundCzk(value));
}

/** A value shown with `fmtPct(value, dp)`: the fraction, to `dp + 2` decimals. */
export function cellPct(value: Numeric, dp = 1): number {
  return toNumber(D(value).toDecimalPlaces(dp + 2));
}

/** A value shown with `fmtMultiple(value, dp)`. */
export function cellMultiple(value: Numeric, dp = 2): number {
  return toNumber(D(value).toDecimalPlaces(dp));
}

/** `dd.mm.yyyy` from a UTC Date; a year below 1000 is padded (ADR 0178). */
export function fmtDate(date: Date): string {
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = String(date.getUTCFullYear()).padStart(4, "0");
  return `${dd}.${mm}.${yyyy}`;
}

export type Tone = "positive" | "negative" | "neutral";

/** Sign → tone, for red/green text. Zero is neutral. */
export function signTone(value: Numeric): Tone {
  const d = D(value);
  if (d.isZero()) return "neutral";
  return d.isNegative() ? "negative" : "positive";
}
