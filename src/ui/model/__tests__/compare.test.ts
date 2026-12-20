// UX-055 (DR-093, D-62): Scenario compare honours the Nominal/Real lens, with each
// scenario's own CPI index (so an inflation shock shows in real terms).
import { describe, it, expect } from "vitest";
import { applyScenario, cpiIndex, rate } from "../../../engine";
import { assumptions, portfolio } from "../../../engine/__tests__/support/seed";
import type { Decimal } from "../../../lib/money";
import { fmtCzkM, fmtMultiple, fmtPp, toNumber } from "../../../lib/format";
import { en } from "../../../i18n/en";
import {
  compareChartSeries,
  compareFootnote,
  compareHint,
  compareKpiRows,
  compareSeriesStyle,
  compareValueRows,
  mergeCompareMetric,
  ownRateNotes,
  type CompareResult,
} from "../compare";
import { SERIES } from "../chartSeries";
import { cellValue } from "../xlsxExport";
import { compareResult } from "../../__tests__/support/compareResult";

const base = compareResult("base");
const shocked = compareResult("shock", "shock", {
  inflationShock: { deltaPa: rate("0.06"), durationYears: 3 },
});

const crash = compareResult("crash", "crash", {
  valueShock: { pct: rate("0.2"), atYear: 0 },
});
const rateShock = compareResult("rate", "rate", {
  rateShock: { deltaPa: rate("0.02"), durationYears: 3 },
});

describe("mergeCompareMetric", () => {
  it("nominal rows plot each scenario's nominal projection", () => {
    const rows = mergeCompareMetric(
      [base, shocked],
      "nominal",
      (y) => y.equity,
    );
    expect(rows[10].s0).toBe(toNumber(base.projection[10].equity));
    expect(rows[10].s1).toBe(toNumber(shocked.projection[10].equity));
    expect(rows[10].calendarYear).toBe(base.projection[10].calendarYear);
  });

  it("real rows deflate each scenario by its own CPI (the shock shows)", () => {
    const rows = mergeCompareMetric([base, shocked], "real", (y) => y.equity);
    const cpiShock = cpiIndex(
      applyScenario(assumptions, {
        inflationShock: { deltaPa: rate("0.06"), durationYears: 3 },
      }),
    );
    expect(rows[10].s1).toBe(
      toNumber(shocked.projection[10].equity.div(cpiShock[10])),
    );
    expect(rows[10].s1).toBeLessThan(rows[10].s0!);
  });

  // ADR 0159 (#123): a flow has no opening year, so the chart has no fake zero point.
  it("a flow metric leaves the opening year empty; a balance keeps it", () => {
    const flow = mergeCompareMetric(
      [base, shocked],
      "nominal",
      (y) => y.netCashFlow,
      { flow: true },
    );
    expect([flow[0].s0, flow[0].s1]).toEqual([null, null]);
    expect(flow[1].s0).toBe(toNumber(base.projection[1].netCashFlow));
    const balance = mergeCompareMetric([base], "nominal", (y) => y.equity);
    expect(balance[0].s0).toBe(toNumber(base.projection[0].equity));
  });
});

describe("compareKpiRows", () => {
  it("nominal: CAGR and IRR rows are nominal", () => {
    const rows = compareKpiRows(en, "nominal");
    const labels = rows.map((r) => r.label);
    expect(labels).toContain(en.scenarios.kpiCagrNominal);
    expect(labels).toContain(en.scenarios.kpiLeveredIrrNominal);
    expect(labels).toContain(en.scenarios.kpiCumulativeCashToOwner);
    // ADR 0161: the same KPI as the Dashboard tile, under the same name.
    expect(en.scenarios.kpiCumulativeCashToOwner).toBe(
      "Cumulative cash to owner",
    );
  });

  it("real: CAGR and IRR rows switch to their real values and labels", () => {
    const rows = compareKpiRows(en, "real");
    const cagr = rows.find((r) => r.label === en.scenarios.kpiCagrReal);
    const irr = rows.find((r) => r.label === en.scenarios.kpiLeveredIrrReal);
    expect(cagr?.fmt(base)).toBe("2,8 %");
    expect(irr?.fmt(base)).toBe("3,6 %");
  });

  it("real: the multiple and cumulative CF switch to their real values (ADR 0087)", () => {
    const value = (mode: "nominal" | "real", label: string) =>
      compareKpiRows(en, mode)
        .find((r) => r.label === label)
        ?.fmt(base);
    const multiple = en.scenarios.kpiNetWorthMultiple;
    const cumCf = en.scenarios.kpiCumulativeCashToOwner;
    expect(value("real", multiple)).toBe("2,31x");
    expect(value("nominal", multiple)).toBe("4,85x");
    expect(value("real", cumCf)).not.toBe(value("nominal", cumCf));
  });

  it("an IRR with no value reads n/a with its reason (UX-079, DR-158)", () => {
    const flat: CompareResult = {
      ...base,
      kpis: {
        ...base.kpis,
        leveredIrrNominal: null,
        leveredIrrNominalReason: "NOT_UNIQUE",
      },
    };
    const irr = compareKpiRows(en, "nominal").find(
      (r) => r.label === en.scenarios.kpiLeveredIrrNominal,
    )!;
    expect(irr.fmt(flat)).toBe(en.common.notApplicable);
    expect(irr.note?.(flat)).toBe(en.common.irrNotUnique);
    expect(irr.note?.(base)).toBeUndefined();
  });

  it("the hint follows the lens", () => {
    expect(compareHint(en, "nominal")).toBe(en.scenarios.keyFiguresHint);
    expect(compareHint(en, "real")).toBe(en.scenarios.keyFiguresHintReal);
  });
});

// ADR 0089 (#14): a crash at Today lowers starting equity, so the table shows the owner's
// loss next to the rebased returns.
describe("compare owner loss (ADR 0089)", () => {
  const row = (mode: "nominal" | "real", label: string, b = base) =>
    compareKpiRows(en, mode, b).find((r) => r.label === label);
  const start = en.scenarios.kpiStartingEquity;
  const delta = en.scenarios.kpiNetWorthDeltaVsBase;

  it("starting equity and Δ net worth vs Base lead the table", () => {
    const labels = compareKpiRows(en, "nominal", base).map((r) => r.label);
    expect(labels.slice(0, 2)).toEqual([start, delta]);
  });

  it("starting equity is projection year 0 equity under the lens", () => {
    expect(row("nominal", start)?.fmt(base)).toBe("19,2 M Kč");
    expect(row("nominal", start)?.fmt(crash)).toBe("13,5 M Kč");
    expect(row("real", start)?.fmt(crash)).toBe(
      fmtCzkM(crash.realProjection[0].equity),
    );
  });

  it("Δ net worth is the scenario's lens net worth minus Base's", () => {
    expect(row("nominal", delta)?.fmt(base)).toBe("—");
    expect(row("nominal", delta)?.fmt(crash)).toBe("−18,6 M Kč");
    expect(row("real", delta)?.fmt(crash)).toBe(
      fmtCzkM(crash.kpis.netWorthReal.minus(base.kpis.netWorthReal)),
    );
    expect(row("real", delta)?.fmt(crash)).not.toBe(
      row("nominal", delta)?.fmt(crash),
    );
  });

  it("a gain shows a plus sign", () => {
    const gain: CompareResult = {
      ...base,
      id: "gain",
      kpis: {
        ...base.kpis,
        netWorthNominal: base.kpis.netWorthNominal.plus(1_000_000),
      },
    };
    expect(row("nominal", delta)?.fmt(gain)).toBe("+1,0 M Kč");
  });

  it("a net worth gain that rounds to zero carries no plus sign (ADR 0178)", () => {
    const tiny: CompareResult = {
      ...base,
      id: "tiny",
      kpis: {
        ...base.kpis,
        netWorthNominal: base.kpis.netWorthNominal.plus(20_000),
      },
    };
    expect(row("nominal", delta)?.fmt(tiny)).toBe("0,0 M Kč");
  });

  it("without Base in the comparison there is no Δ row", () => {
    const labels = compareKpiRows(en, "nominal").map((r) => r.label);
    expect(labels).toContain(start);
    expect(labels).not.toContain(delta);
  });

  it("marks the rebased returns only for a scenario whose starting equity differs", () => {
    const marked = (r: CompareResult) =>
      compareKpiRows(en, "real", base)
        .filter((k) => k.mark?.(r))
        .map((k) => k.label);
    expect(marked(crash)).toEqual([
      en.scenarios.kpiNetWorthMultiple,
      en.scenarios.kpiCagrReal,
      en.scenarios.kpiLeveredIrrReal,
    ]);
    expect(marked(base)).toEqual([]);
    expect(marked(rateShock)).toEqual([]);
    expect(marked(shocked)).toEqual([]);
  });

  it("the footnote appears only when a starting equity differs from Base's", () => {
    expect(compareFootnote(en, [base, crash, rateShock])).toBe(
      en.scenarios.rebasedReturnsFootnote("crash"),
    );
    expect(compareFootnote(en, [base, rateShock, shocked])).toBeNull();
    expect(compareFootnote(en, [crash, rateShock])).toBeNull();
  });
});

// ADR 0097 (#53): with Base in the comparison every key figure can show the scenario's
// value minus Base's, in the row's own unit.
describe("Δ vs Base view (ADR 0097)", () => {
  const sc = en.scenarios;
  const rowsOf = (mode: "nominal" | "real" = "nominal", b = base) =>
    compareKpiRows(en, mode, b, "delta");
  const row = (label: string, mode: "nominal" | "real" = "nominal", b = base) =>
    rowsOf(mode, b).find((r) => r.label === label)!;
  const plus = (d: Decimal, s: string) => (d.gt(0) ? `+${s}` : s);

  it("the Base column reads — in every row", () => {
    for (const r of rowsOf()) expect(r.fmt(base)).toBe("—");
  });

  it("hides the separate Δ net worth row; values mode keeps it", () => {
    const labels = rowsOf().map((r) => r.label);
    expect(labels).not.toContain(sc.kpiNetWorthDeltaVsBase);
    expect(labels[0]).toBe(sc.kpiStartingEquity);
    expect(
      compareKpiRows(en, "nominal", base, "values").map((r) => r.label),
    ).toContain(sc.kpiNetWorthDeltaVsBase);
  });

  it("without Base the delta view returns the values rows", () => {
    const delta = compareKpiRows(en, "nominal", undefined, "delta");
    const values = compareKpiRows(en, "nominal");
    expect(delta.map((r) => r.label)).toEqual(values.map((r) => r.label));
    expect(delta.map((r) => r.fmt(crash))).toEqual(
      values.map((r) => r.fmt(crash)),
    );
  });

  it("money rows show signed M Kč", () => {
    expect(row(sc.kpiNetWorthNominal).fmt(crash)).toBe("−18,6 M Kč");
    expect(row(sc.kpiStartingEquity).fmt(crash)).toBe(
      fmtCzkM(crash.projection[0].equity.minus(base.projection[0].equity)),
    );
    expect(row(sc.kpiStartingEquity).fmt(shocked)).toBe("0,0 M Kč");
    const cf = rateShock.kpis.cumulativeNetCashFlow.minus(
      base.kpis.cumulativeNetCashFlow,
    );
    expect(row(sc.kpiCumulativeCashToOwner).fmt(rateShock)).toBe(
      plus(cf, fmtCzkM(cf)),
    );
  });

  it("a gain carries a plus sign", () => {
    const gain: CompareResult = {
      ...base,
      id: "gain",
      kpis: {
        ...base.kpis,
        netWorthNominal: base.kpis.netWorthNominal.plus(1_000_000),
      },
    };
    expect(row(sc.kpiNetWorthNominal).fmt(gain)).toBe("+1,0 M Kč");
  });

  // ADR 0178 (#146 R4-08): the "+" follows the printed value, so a gain that rounds to
  // zero reads like a loss that rounds to zero.
  it("a gain or loss that rounds to zero carries no sign", () => {
    const off = (id: string, cf: number, irr: string): CompareResult => ({
      ...base,
      id,
      kpis: {
        ...base.kpis,
        cumulativeNetCashFlow: base.kpis.cumulativeNetCashFlow.plus(cf),
        leveredIrrNominal: base.kpis.leveredIrrNominal!.plus(irr),
      },
    });
    const cf = row(sc.kpiCumulativeCashToOwner);
    const irr = row(sc.kpiLeveredIrrNominal);
    expect(cf.fmt(off("up", 20_000, "0.000004"))).toBe("0,0 M Kč");
    expect(cf.fmt(off("down", -20_000, "-0.000004"))).toBe("0,0 M Kč");
    expect(cf.fmt(off("more", 200_000, "0"))).toBe("+0,2 M Kč");
    expect(irr.fmt(off("up", 0, "0.000004"))).toBe(`0,0 ${sc.ppSuffix}`);
    expect(irr.fmt(off("down", 0, "-0.000004"))).toBe(`0,0 ${sc.ppSuffix}`);
  });

  it("rate rows show signed percentage points", () => {
    const cagr = crash.kpis.cagrNominal!.minus(base.kpis.cagrNominal!);
    expect(cagr.gt(0)).toBe(true);
    expect(row(sc.kpiCagrNominal).fmt(crash)).toBe(
      `+${fmtPp(cagr)} ${sc.ppSuffix}`,
    );
    const irr = rateShock.kpis.leveredIrrNominal!.minus(
      base.kpis.leveredIrrNominal!,
    );
    expect(row(sc.kpiLeveredIrrNominal).fmt(rateShock)).toBe(
      `${plus(irr, fmtPp(irr))} ${sc.ppSuffix}`,
    );
  });

  it("the multiple shows a signed multiple", () => {
    const m = crash.kpis.netWorthMultiple!.minus(base.kpis.netWorthMultiple!);
    expect(row(sc.kpiNetWorthMultiple).fmt(crash)).toBe(
      plus(m, fmtMultiple(m)),
    );
  });

  it("year rows show signed whole years", () => {
    const d =
      rateShock.kpis.firstCashFlowPositiveYear! -
      base.kpis.firstCashFlowPositiveYear!;
    expect(d).not.toBe(0);
    expect(row(sc.kpiFirstCfPositiveYear).fmt(rateShock)).toBe(
      sc.deltaYears(d),
    );
    expect(row(sc.kpiDebtFreeYear).fmt(shocked)).toBe(
      sc.deltaYears(shocked.kpis.debtFreeYear! - base.kpis.debtFreeYear!),
    );
  });

  it("deltaYears signs the number", () => {
    expect(sc.deltaYears(3)).toBe("+3y");
    expect(sc.deltaYears(-2)).toBe("−2y");
    expect(sc.deltaYears(0)).toBe("0y");
  });

  it("a missing value on either side reads — with a note", () => {
    const noIrr: CompareResult = {
      ...base,
      id: "noirr",
      kpis: {
        ...base.kpis,
        leveredIrrNominal: null,
        leveredIrrNominalReason: "NO_ROOT",
        debtFreeYear: null,
      },
    };
    const irr = row(sc.kpiLeveredIrrNominal);
    expect(irr.fmt(noIrr)).toBe("—");
    expect(irr.note?.(noIrr)).toBe(en.common.irrNoRoot("−90 %", "+1 000 %"));
    expect(irr.note?.(crash)).toBeUndefined();
    expect(row(sc.kpiDebtFreeYear).fmt(noIrr)).toBe("—");

    const vsNullBase = row(sc.kpiLeveredIrrNominal, "nominal", noIrr);
    expect(vsNullBase.fmt(crash)).toBe("—");
    expect(vsNullBase.note?.(crash)).toBe(sc.deltaNoBaseValue);
  });

  it("a multiple with no growth base reads — (ADR 0126)", () => {
    const noBase: CompareResult = {
      ...base,
      id: "nobase",
      kpis: { ...base.kpis, netWorthMultiple: null, cagrNominal: null },
    };
    const values = compareKpiRows(en, "nominal").find(
      (r) => r.label === sc.kpiNetWorthMultiple,
    )!;
    expect(values.fmt(noBase)).toBe("—");
    expect(row(sc.kpiNetWorthMultiple).fmt(noBase)).toBe("—");
    const vsNullBase = row(sc.kpiNetWorthMultiple, "nominal", noBase);
    expect(vsNullBase.fmt(crash)).toBe("—");
    expect(vsNullBase.note?.(crash)).toBe(sc.deltaNoBaseValue);
  });

  it("the real lens uses the real figures", () => {
    const nw = crash.kpis.netWorthReal.minus(base.kpis.netWorthReal);
    expect(row(sc.kpiNetWorthReal, "real").fmt(crash)).toBe(fmtCzkM(nw));
    const m = crash.kpis.netWorthMultipleReal!.minus(
      base.kpis.netWorthMultipleReal!,
    );
    expect(row(sc.kpiNetWorthMultiple, "real").fmt(crash)).toBe(
      plus(m, fmtMultiple(m)),
    );
    const cagr = crash.kpis.cagrReal!.minus(base.kpis.cagrReal!);
    expect(row(sc.kpiCagrReal, "real").fmt(crash)).toBe(
      `${plus(cagr, fmtPp(cagr))} ${sc.ppSuffix}`,
    );
    const irr = crash.kpis.leveredIrrReal!.minus(base.kpis.leveredIrrReal!);
    expect(row(sc.kpiLeveredIrrReal, "real").fmt(crash)).toBe(
      `${plus(irr, fmtPp(irr))} ${sc.ppSuffix}`,
    );
  });

  // ADR 0282 §6: a Δ cell that prints the formatted zero is flagged, so the page can
  // set it faint. The flag follows the printed text, as the sign does (ADR 0178).
  describe("the zero flag", () => {
    const zero = (label: string, r: CompareResult, b = base) =>
      row(label, "nominal", b).zero?.(r) ?? false;

    it("flags a zero and not a non-zero value", () => {
      expect(row(sc.kpiStartingEquity).fmt(shocked)).toBe("0,0 M Kč");
      expect(zero(sc.kpiStartingEquity, shocked)).toBe(true);
      expect(row(sc.kpiNetWorthMultiple).fmt(shocked)).toBe("0,00x");
      expect(zero(sc.kpiNetWorthMultiple, shocked)).toBe(true);
      expect(row(sc.kpiCagrNominal).fmt(shocked)).toBe(`0,0 ${sc.ppSuffix}`);
      expect(zero(sc.kpiCagrNominal, shocked)).toBe(true);
      expect(row(sc.kpiDebtFreeYear).fmt(shocked)).toBe("0y");
      expect(zero(sc.kpiDebtFreeYear, shocked)).toBe(true);
      expect(zero(sc.kpiStartingEquity, crash)).toBe(false);
      expect(zero(sc.kpiNetWorthMultiple, crash)).toBe(false);
      expect(zero(sc.kpiCagrNominal, crash)).toBe(false);
      expect(zero(sc.kpiFirstCfPositiveYear, rateShock)).toBe(false);
    });

    it("does not flag a dash: the Base column or a missing value", () => {
      for (const r of rowsOf()) expect(r.zero?.(base) ?? false).toBe(false);
      const noIrr: CompareResult = {
        ...base,
        id: "noirr",
        kpis: { ...base.kpis, leveredIrrNominal: null, debtFreeYear: null },
      };
      expect(row(sc.kpiLeveredIrrNominal).fmt(noIrr)).toBe("—");
      expect(zero(sc.kpiLeveredIrrNominal, noIrr)).toBe(false);
      expect(zero(sc.kpiDebtFreeYear, noIrr)).toBe(false);
      expect(zero(sc.kpiLeveredIrrNominal, crash, noIrr)).toBe(false);
      expect(zero(sc.kpiDebtFreeYear, crash, noIrr)).toBe(false);
    });

    it("does not flag a multiple without a value, on either side", () => {
      const noMultiple: CompareResult = {
        ...base,
        id: "nomult",
        kpis: { ...base.kpis, netWorthMultiple: null },
      };
      expect(row(sc.kpiNetWorthMultiple).fmt(noMultiple)).toBe("—");
      expect(zero(sc.kpiNetWorthMultiple, noMultiple)).toBe(false);
      expect(
        row(sc.kpiNetWorthMultiple, "nominal", noMultiple).fmt(crash),
      ).toBe("—");
      expect(zero(sc.kpiNetWorthMultiple, crash, noMultiple)).toBe(false);
    });

    it("does not flag a milestone year earlier than Base's", () => {
      const earlier: CompareResult = {
        ...base,
        id: "earlier",
        kpis: { ...base.kpis, debtFreeYear: base.kpis.debtFreeYear! - 2 },
      };
      expect(row(sc.kpiDebtFreeYear).fmt(earlier)).toBe(sc.deltaYears(-2));
      expect(sc.deltaYears(-2)).toBe("−2y");
      expect(zero(sc.kpiDebtFreeYear, earlier)).toBe(false);
    });

    it("flags a difference that rounds to the formatted zero, either way", () => {
      const off = (id: string, cf: number): CompareResult => ({
        ...base,
        id,
        kpis: {
          ...base.kpis,
          cumulativeNetCashFlow: base.kpis.cumulativeNetCashFlow.plus(cf),
        },
      });
      expect(zero(sc.kpiCumulativeCashToOwner, off("up", 20_000))).toBe(true);
      expect(zero(sc.kpiCumulativeCashToOwner, off("down", -20_000))).toBe(
        true,
      );
      expect(zero(sc.kpiCumulativeCashToOwner, off("more", 200_000))).toBe(
        false,
      );
    });

    it("the Values view flags nothing", () => {
      for (const r of compareKpiRows(en, "nominal", base, "values"))
        for (const c of [base, crash, shocked])
          expect(r.zero?.(c) ?? false).toBe(false);
    });
  });

  it("keeps the rebased-returns marks", () => {
    const marked = rowsOf()
      .filter((k) => k.mark?.(crash))
      .map((k) => k.label);
    expect(marked).toEqual([
      sc.kpiNetWorthMultiple,
      sc.kpiCagrNominal,
      sc.kpiLeveredIrrNominal,
    ]);
  });
});

// ADR 0114: compare lines differ by dash as well as colour, so they read in greyscale.
describe("compareSeriesStyle", () => {
  it("pairs each position with a colour and a dash, the first line solid", () => {
    expect([0, 1, 2, 3].map((i) => compareSeriesStyle(i))).toEqual([
      { color: SERIES.petrol, dash: undefined },
      { color: SERIES.clay, dash: "6 3" },
      { color: SERIES.brass, dash: "2 3" },
      { color: SERIES.slate, dash: "8 3 2 3" },
    ]);
  });

  it("cycles after four lines", () => {
    expect(compareSeriesStyle(4)).toEqual(compareSeriesStyle(0));
    expect(compareSeriesStyle(5)).toEqual(compareSeriesStyle(1));
  });
});

// ADR 0190 (#166): a scenario level does not reach a property with its own rate; the
// compare names those properties, one line per scenario.
describe("ownRateNotes", () => {
  const [a, b, c] = portfolio.properties;
  const props = [
    { ...a!, appreciationOverridePa: rate("0.01") },
    { ...b!, rentIndexOverridePa: rate("0.02") },
    {
      ...c!,
      appreciationOverridePa: rate("0.01"),
      rentIndexOverridePa: rate("0.02"),
    },
  ];
  const scenario = (name: string, overrides = {}) => ({
    id: name,
    name,
    overrides,
  });
  const line = (name: string, names: string) =>
    en.scenarios.levelNotApplied(name, names);

  it("an appreciation level names properties with their own appreciation", () => {
    expect(
      ownRateNotes(en, [scenario("Low", { appreciationPa: rate("0") })], props),
    ).toEqual([line("Low", `${a!.name}, ${c!.name}`)]);
  });

  it("a rent level names properties with their own indexation", () => {
    expect(
      ownRateNotes(
        en,
        [scenario("Rent", { rentIndexationPa: rate("0.01") })],
        props,
      ),
    ).toEqual([line("Rent", `${b!.name}, ${c!.name}`)]);
  });

  it("both levels name each property once, in portfolio order", () => {
    expect(
      ownRateNotes(
        en,
        [
          scenario("Both", {
            appreciationPa: rate("0"),
            rentIndexationPa: rate("0"),
          }),
        ],
        props,
      ),
    ).toEqual([line("Both", `${a!.name}, ${b!.name}, ${c!.name}`)]);
  });

  it("skips inactive properties", () => {
    expect(
      ownRateNotes(
        en,
        [scenario("Low", { appreciationPa: rate("0") })],
        [props[0]!, { ...props[2]!, active: false }],
      ),
    ).toEqual([line("Low", a!.name)]);
  });

  it("Base, shock-only and other levels get no line; one line per scenario", () => {
    expect(
      ownRateNotes(
        en,
        [
          scenario("Base"),
          scenario("Shock", {
            inflationShock: { deltaPa: rate("0.06"), durationYears: 3 },
          }),
          scenario("Vacancy", { vacancyAllowance: rate("0.1") }),
          scenario("Low", { appreciationPa: rate("0") }),
          scenario("Rent", { rentIndexationPa: rate("0") }),
        ],
        props,
      ),
    ).toEqual([
      line("Low", `${a!.name}, ${c!.name}`),
      line("Rent", `${b!.name}, ${c!.name}`),
    ]);
  });

  it("no property with its own rate: no line", () => {
    expect(
      ownRateNotes(
        en,
        [scenario("Low", { appreciationPa: rate("0") })],
        portfolio.properties,
      ),
    ).toEqual([]);
  });
});

// The compare table on Base, a value crash and an inflation shock, in both lenses: each
// row's label and cells as values, as Δ vs Base and without Base, and the export's rows
// with their kind and the number each cell writes.
// prettier-ignore
const COMPARE_TABLES = {
  nominal: {
    values: [
      ["Starting equity", "19,2 M Kč", "13,5 M Kč", "19,2 M Kč"],
      ["Δ net worth vs Base (without cash)", "—", "−18,6 M Kč", "0,0 M Kč"],
      ["Net worth (nominal)", "93,2 M Kč", "74,5 M Kč", "93,2 M Kč"],
      ["Net worth (real)", "44,4 M Kč", "35,5 M Kč", "37,5 M Kč"],
      ["Net-worth multiple", "4,85x", "5,53x", "4,85x"],
      ["CAGR (nominal)", "5,4 %", "5,9 %", "5,4 %"],
      ["Cumulative cash to owner", "15,0 M Kč", "15,0 M Kč", "14,6 M Kč"],
      ["Levered IRR (nominal)", "6,2 %", "6,9 %", "6,2 %"],
      ["First CF-positive year", "2029", "2029", "2031"],
      ["Debt-free year", "2052", "2052", "2052"],
    ],
    delta: [
      ["Starting equity", "—", "−5,7 M Kč", "0,0 M Kč"],
      ["Net worth (nominal)", "—", "−18,6 M Kč", "0,0 M Kč"],
      ["Net worth (real)", "—", "−8,9 M Kč", "−7,0 M Kč"],
      ["Net-worth multiple", "—", "+0,69x", "0,00x"],
      ["CAGR (nominal)", "—", "+0,5 pp", "0,0 pp"],
      ["Cumulative cash to owner", "—", "0,0 M Kč", "−0,4 M Kč"],
      ["Levered IRR (nominal)", "—", "+0,7 pp", "0,0 pp"],
      ["First CF-positive year", "—", "0y", "+2y"],
      ["Debt-free year", "—", "0y", "0y"],
    ],
    noBase: [
      ["Starting equity", "19,2 M Kč", "13,5 M Kč", "19,2 M Kč"],
      ["Net worth (nominal)", "93,2 M Kč", "74,5 M Kč", "93,2 M Kč"],
      ["Net worth (real)", "44,4 M Kč", "35,5 M Kč", "37,5 M Kč"],
      ["Net-worth multiple", "4,85x", "5,53x", "4,85x"],
      ["CAGR (nominal)", "5,4 %", "5,9 %", "5,4 %"],
      ["Cumulative cash to owner", "15,0 M Kč", "15,0 M Kč", "14,6 M Kč"],
      ["Levered IRR (nominal)", "6,2 %", "6,9 %", "6,2 %"],
      ["First CF-positive year", "2029", "2029", "2031"],
      ["Debt-free year", "2052", "2052", "2052"],
    ],
    exportRows: [
      ["Starting equity", "money", 19214595, 13468595, 19214595],
      ["Δ net worth vs Base (without cash)", "money", null, -18636562, 0],
      ["Net worth (nominal)", "money", 93182810, 74546248, 93182810],
      ["Net worth (real)", "money", 44424223, 35539379, 37454347],
      ["Net-worth multiple", "multiple", 4.85, 5.53, 4.85],
      ["CAGR (nominal)", "percent", 0.054, 0.059, 0.054],
      ["Cumulative cash to owner", "money", 15020597, 15020597, 14645390],
      ["Levered IRR (nominal)", "percent", 0.062, 0.069, 0.062],
      ["First CF-positive year", "int", 2029, 2029, 2031],
      ["Debt-free year", "int", 2052, 2052, 2052],
    ],
  },
  real: {
    values: [
      ["Starting equity", "19,2 M Kč", "13,5 M Kč", "19,2 M Kč"],
      ["Δ net worth vs Base (without cash)", "—", "−8,9 M Kč", "−7,0 M Kč"],
      ["Net worth (nominal)", "93,2 M Kč", "74,5 M Kč", "93,2 M Kč"],
      ["Net worth (real)", "44,4 M Kč", "35,5 M Kč", "37,5 M Kč"],
      ["Net-worth multiple", "2,31x", "2,64x", "1,95x"],
      ["CAGR (real)", "2,8 %", "3,3 %", "2,2 %"],
      ["Cumulative cash to owner", "8,5 M Kč", "8,5 M Kč", "7,0 M Kč"],
      ["Levered IRR (real)", "3,6 %", "4,3 %", "3,0 %"],
      ["First CF-positive year", "2029", "2029", "2031"],
      ["Debt-free year", "2052", "2052", "2052"],
    ],
    delta: [
      ["Starting equity", "—", "−5,7 M Kč", "0,0 M Kč"],
      ["Net worth (nominal)", "—", "−18,6 M Kč", "0,0 M Kč"],
      ["Net worth (real)", "—", "−8,9 M Kč", "−7,0 M Kč"],
      ["Net-worth multiple", "—", "+0,33x", "−0,36x"],
      ["CAGR (real)", "—", "+0,5 pp", "−0,6 pp"],
      ["Cumulative cash to owner", "—", "0,0 M Kč", "−1,5 M Kč"],
      ["Levered IRR (real)", "—", "+0,7 pp", "−0,6 pp"],
      ["First CF-positive year", "—", "0y", "+2y"],
      ["Debt-free year", "—", "0y", "0y"],
    ],
    noBase: [
      ["Starting equity", "19,2 M Kč", "13,5 M Kč", "19,2 M Kč"],
      ["Net worth (nominal)", "93,2 M Kč", "74,5 M Kč", "93,2 M Kč"],
      ["Net worth (real)", "44,4 M Kč", "35,5 M Kč", "37,5 M Kč"],
      ["Net-worth multiple", "2,31x", "2,64x", "1,95x"],
      ["CAGR (real)", "2,8 %", "3,3 %", "2,2 %"],
      ["Cumulative cash to owner", "8,5 M Kč", "8,5 M Kč", "7,0 M Kč"],
      ["Levered IRR (real)", "3,6 %", "4,3 %", "3,0 %"],
      ["First CF-positive year", "2029", "2029", "2031"],
      ["Debt-free year", "2052", "2052", "2052"],
    ],
    exportRows: [
      ["Starting equity", "money", 19214595, 13468595, 19214595],
      ["Δ net worth vs Base (without cash)", "money", null, -8884845, -6969877],
      ["Net worth (nominal)", "money", 93182810, 74546248, 93182810],
      ["Net worth (real)", "money", 44424223, 35539379, 37454347],
      ["Net-worth multiple", "multiple", 2.31, 2.64, 1.95],
      ["CAGR (real)", "percent", 0.028, 0.033, 0.022],
      ["Cumulative cash to owner", "money", 8515771, 8515771, 6967704],
      ["Levered IRR (real)", "percent", 0.036, 0.043, 0.03],
      ["First CF-positive year", "int", 2029, 2029, 2031],
      ["Debt-free year", "int", 2052, 2052, 2052],
    ],
  },
};

describe("the scenario compare table", () => {
  const results: CompareResult[] = [base, crash, shocked];
  const texts = (
    rows: { label: string; fmt: (r: CompareResult) => string }[],
  ) => rows.map((row) => [row.label, ...results.map((r) => row.fmt(r))]);
  for (const mode of ["nominal", "real"] as const) {
    it(`${mode}: values and Δ views`, () => {
      const want = COMPARE_TABLES[mode];
      expect(texts(compareKpiRows(en, mode, base, "values"))).toEqual(
        want.values,
      );
      expect(texts(compareKpiRows(en, mode, base, "delta"))).toEqual(
        want.delta,
      );
      expect(texts(compareKpiRows(en, mode))).toEqual(want.noBase);
      expect(
        compareValueRows(en, mode, base).map((row) => [
          row.label,
          row.kind,
          ...results.map((r) => cellValue(row.kind, row.value(r))),
        ]),
      ).toEqual(want.exportRows);
    });
  }
});

// ADR 0280 §7: Base is the thick line, the scenarios thin with their dashes, so a
// scenario that runs along Base no longer hides it.
describe("compareChartSeries", () => {
  it("keys each result by position, Base 2.5 px, the scenarios 1.5 px", () => {
    expect(compareChartSeries([base, shocked, crash])).toEqual([
      {
        key: "s0",
        name: "base",
        color: SERIES.petrol,
        dash: undefined,
        width: 2.5,
      },
      { key: "s1", name: "shock", color: SERIES.clay, dash: "6 3", width: 1.5 },
      {
        key: "s2",
        name: "crash",
        color: SERIES.brass,
        dash: "2 3",
        width: 1.5,
      },
    ]);
  });

  it("without Base every line is thin", () => {
    expect(compareChartSeries([shocked, crash]).map((s) => s.width)).toEqual([
      1.5, 1.5,
    ]);
  });
});
