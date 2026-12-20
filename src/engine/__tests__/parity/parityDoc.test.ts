// The target tables in .claude/rules/engine-parity.md must equal PARITY in
// support/seed.ts, the numbers the parity tests run on, so the doc cannot drift from the
// tests. Exact equality: the doc states the targets, the tolerances apply to the engine.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PARITY, type PropertyId } from "../support/seed";

const DOC = readFileSync(
  join(
    __dirname,
    "..",
    "..",
    "..",
    "..",
    ".claude",
    "rules",
    "engine-parity.md",
  ),
  "utf8",
);

type Rows = string[][];

/** The body rows of the first table after the `### <heading>` line (header and rule dropped). */
function table(md: string, heading: string): Rows {
  const lines = md.split("\n");
  const at = lines.findIndex((l) => l.startsWith(`### ${heading}`));
  if (at < 0) throw new Error(`no "### ${heading}" table`);
  const start = lines.findIndex((l, i) => i > at && l.startsWith("|"));
  const end = lines.findIndex((l, i) => i > start && !l.startsWith("|"));
  return lines.slice(start + 2, end < 0 ? undefined : end).map((l) =>
    l
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim()),
  );
}

/** A doc number: `,` thousands, `−` minus, `**` bold, then anything after it (`×`, a note). */
function num(cell: string): number {
  const m = /^[−-]?[\d,]+(\.\d+)?/.exec(cell.replaceAll("**", ""));
  if (!m) return Number.NaN;
  return Number(m[0].replaceAll(",", "").replace("−", "-"));
}

const SNAPSHOT_LABELS: Record<string, keyof typeof PARITY.snapshot> = {
  "Total current market value": "totalValue",
  "Total outstanding debt": "totalDebt",
  "Total equity": "totalEquity",
  "Portfolio LTV": "ltv",
  "Annual rental income (gross)": "grossAnnualRent",
  "Effective gross income (after vacancy)": "effectiveGrossIncome",
  "Annual holding costs": "holdingCosts",
  "Net operating income (NOI)": "noi",
  "Annual debt service": "annualDebtService",
  "Annual net cash flow": "netCashFlow",
  "Gross yield": "grossYield",
  "Net yield (cap rate)": "netYield",
  "Portfolio DSCR": "dscr",
  "Weighted-avg interest rate": "weightedAvgRate",
};

const PROPERTY_NAMES: Record<string, PropertyId> = {
  "Byt Javorova": "javorova",
  "Byt Lipova": "lipova",
  "Byt Dubova": "dubova",
};

const PROPERTY_COLUMNS = [
  "value",
  "debt",
  "noi",
  "annualDebtService",
  "netCashFlow",
  "dscr",
] as const;

const AMORTIZATION_COLUMNS = ["interest", "principal", "endBalance"] as const;

const KPI_LABELS: Record<string, keyof typeof PARITY.kpis> = {
  "Net worth at horizon (nominal)": "netWorthNominal",
  "Net worth at horizon (real, ÷1.025^30)": "netWorthReal",
  "Net-worth multiple": "netWorthMultiple",
  "Net-worth CAGR (nominal)": "cagrNominal",
  "Net-worth CAGR (real)": "cagrReal",
  "Cumulative cash to owner (Yrs 1–30)": "cumulativeNetCashFlow",
  "First year net cash flow positive": "firstCashFlowPositiveYear",
  "Year portfolio debt fully repaid": "debtFreeYear",
  "Levered IRR (nominal)": "leveredIrrNominal",
  "Levered IRR (real)": "leveredIrrReal",
  "**Σ principal repaid, Yrs 1–30**": "totalPrincipalRepaid",
};

/** doc value (or undefined when the row is missing) per `table.key` path. */
type Found = Map<string, number>;

function labelled(
  rows: Rows,
  labels: Record<string, string>,
  prefix: string,
  found: Found,
) {
  for (const [label, value = ""] of rows) {
    const key = labels[label ?? ""];
    found.set(
      key ? `${prefix}.${key}` : `${prefix}.<unknown row "${label}">`,
      num(value),
    );
  }
}

function docValues(md: string): Found {
  const found: Found = new Map();
  labelled(
    table(md, "Current snapshot — portfolio"),
    SNAPSHOT_LABELS,
    "snapshot",
    found,
  );
  for (const [name = "", ...cells] of table(
    md,
    "Current snapshot — per property",
  )) {
    const id = PROPERTY_NAMES[name] ?? `<unknown property "${name}">`;
    PROPERTY_COLUMNS.forEach((c, i) =>
      found.set(`perProperty.${id}.${c}`, num(cells[i] ?? "")),
    );
  }
  for (const [month = "", ...cells] of table(md, "Amortization")) {
    AMORTIZATION_COLUMNS.forEach((c, i) =>
      found.set(`amortization.${month}.${c}`, num(cells[i] ?? "")),
    );
  }
  labelled(
    table(md, "30-year projection — portfolio"),
    KPI_LABELS,
    "kpis",
    found,
  );
  return found;
}

/** Every PARITY number by the same `table.key` paths. */
function parityValues(): Found {
  const want: Found = new Map();
  const walk = (prefix: string, node: object) => {
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === "number") want.set(`${prefix}.${k}`, v);
      else walk(`${prefix}.${k}`, v as object);
    }
  };
  for (const [section, node] of Object.entries(PARITY)) walk(section, node);
  return want;
}

/** One line per difference between the doc's tables and PARITY; empty when they agree. */
function mismatches(md: string): string[] {
  const doc = docValues(md);
  const want = parityValues();
  const out: string[] = [];
  for (const [path, value] of want) {
    if (!doc.has(path)) out.push(`${path}: missing from the doc`);
    else if (doc.get(path) !== value)
      out.push(`${path}: doc ${doc.get(path)} ≠ PARITY ${value}`);
  }
  for (const path of doc.keys())
    if (!want.has(path)) out.push(`${path}: not in PARITY`);
  return out;
}

describe("engine-parity.md target tables equal PARITY (support/seed.ts)", () => {
  it("every target in the four tables equals its PARITY value, and none is missing", () => {
    expect(mismatches(DOC)).toEqual([]);
  });

  it("reads all four tables: 14 snapshot, 18 per-property, 15 amortization, 11 KPI numbers", () => {
    const paths = [...docValues(DOC).keys()];
    const count = (p: string) =>
      paths.filter((k) => k.startsWith(`${p}.`)).length;
    expect([
      count("snapshot"),
      count("perProperty"),
      count("amortization"),
      count("kpis"),
    ]).toEqual([14, 18, 15, 11]);
  });

  it("parses Czech-style numbers: thousands commas, the − minus, × and bold", () => {
    expect(num("−125,080.05")).toBe(-125_080.05);
    expect(num("4.8496×")).toBe(4.8496);
    expect(num("**9,515,405** (= initial debt)")).toBe(9_515_405);
    expect(num("0.33120")).toBe(0.3312);
  });

  it("fails when one digit of a table changes (an edited copy, never the real file)", () => {
    const edited = DOC.replace("| 846,600       |", "| 846,601       |");
    expect(edited).not.toBe(DOC);
    expect(mismatches(edited)).toEqual([
      "snapshot.grossAnnualRent: doc 846601 ≠ PARITY 846600",
    ]);
  });

  it("fails when an amortization row is dropped from an edited copy", () => {
    const edited = DOC.split("\n")
      .filter((l) => !l.startsWith("| 55 "))
      .join("\n");
    expect(mismatches(edited)).toEqual([
      "amortization.55.interest: missing from the doc",
      "amortization.55.principal: missing from the doc",
      "amortization.55.endBalance: missing from the doc",
    ]);
  });
});
