// Chart axes (ADR 0280 §1): round Y ticks the labels print exactly, one unit picked from
// the top tick, and the same years on every chart.
import { describe, it, expect } from "vitest";
import { portfolio, assumptions } from "../../../engine/__tests__/support/seed";
import { portfolioProjection } from "../../../engine";
import { projectionSeries } from "../projection";
import { toChartRows } from "../chartData";
import { chartAxes, plotExtent, yTicks, yearTicks } from "../chartTicks";
import { fmtCzkAxisTick } from "../../../lib/format";

const rows = toChartRows(
  projectionSeries(
    portfolioProjection(portfolio, assumptions),
    "nominal",
    assumptions,
  ),
);

const labels = (axes: ReturnType<typeof chartAxes>) =>
  axes.y.map((v) => (axes.unit ? fmtCzkAxisTick(v, axes.unit) : v));

describe("the sample portfolio's Dashboard axes", () => {
  it("Rent — gross vs effective: 0 · 0,5 M · … · 2,5 M", () => {
    const axes = chartAxes(rows, ["grossRent", "effectiveRent"], {
      kind: "czk",
      stacked: false,
      yearStep: 5,
      thousands: "k",
    });
    expect(labels(axes)).toEqual([
      "0",
      "0,5\u00A0M",
      "1,0\u00A0M",
      "1,5\u00A0M",
      "2,0\u00A0M",
      "2,5\u00A0M",
    ]);
    expect(axes.unit?.label).toBe("M Kč");
  });

  it("Loan-to-value: 0 · 10 % · 20 % · 30 % · 40 %", () => {
    const axes = chartAxes(rows, ["ltv"], {
      kind: "pct",
      stacked: false,
      yearStep: 5,
      thousands: "k",
    });
    expect(axes.y).toEqual([0, 0.1, 0.2, 0.3, 0.4]);
    expect(axes.unit).toBeUndefined();
  });

  it("every chart of the 2026–2056 horizon shows the same years", () => {
    const axes = chartAxes(rows, ["value"], {
      kind: "czk",
      stacked: false,
      yearStep: 5,
      thousands: "k",
    });
    expect(axes.x).toEqual([2026, 2030, 2035, 2040, 2045, 2050, 2056]);
  });
});

describe("yTicks", () => {
  it("a signed series spans −0,5 M … 1,5 M in steps of 0,5 M", () => {
    expect(yTicks({ min: -26_229, max: 1_479_169 }, "czk")).toEqual({
      step: 500_000,
      ticks: [-500_000, 0, 500_000, 1_000_000, 1_500_000],
    });
  });

  it("takes the smallest 1 / 2 / 2,5 / 5 × 10ⁿ step with at most six intervals", () => {
    expect(yTicks({ min: 0, max: 1_000_000 }, "czk").step).toBe(200_000);
    expect(yTicks({ min: 0, max: 1_300_000 }, "czk").step).toBe(250_000);
    expect(yTicks({ min: 0, max: 23_000_000 }, "czk").step).toBe(5_000_000);
    expect(yTicks({ min: 0, max: 4_200 }, "czk").step).toBe(1_000);
  });

  it("the axis covers the data and starts at 0 when nothing is negative", () => {
    const { ticks } = yTicks({ min: 120_000, max: 870_000 }, "czk");
    expect(ticks[0]).toBe(0);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(870_000);
  });

  it("a percent axis starts at 0 and steps by 5, 10, 20 or 25 points", () => {
    expect(yTicks({ min: 0, max: 0.03 }, "pct").ticks).toEqual([0, 0.05]);
    expect(yTicks({ min: 0, max: 0.34 }, "pct").step).toBe(0.1);
    expect(yTicks({ min: 0, max: 0.75 }, "pct").step).toBe(0.2);
    expect(yTicks({ min: 0, max: 1.4 }, "pct").step).toBe(0.25);
  });

  it("an all-zero or empty chart counts to one million (or 100 %)", () => {
    expect(yTicks({ min: 0, max: 0 }, "czk").ticks).toEqual([
      0, 200_000, 400_000, 600_000, 800_000, 1_000_000,
    ]);
    expect(yTicks({ min: 0, max: 0 }, "pct").ticks.at(-1)).toBe(1);
  });
});

describe("plotExtent", () => {
  const stack = [
    { a: 300, b: 200, c: -100 },
    { a: 100, b: -400, c: -50 },
    { a: null, b: 50, c: 10 },
  ];

  it("lines: every series' smallest and largest value; a gap is skipped", () => {
    expect(plotExtent(stack, ["a", "b", "c"], false)).toEqual({
      min: -400,
      max: 300,
    });
  });

  it("stacked: the positive and the negative sums of each year", () => {
    expect(plotExtent(stack, ["a", "b", "c"], true)).toEqual({
      min: -450,
      max: 500,
    });
  });

  it("no values: an empty extent at 0", () => {
    expect(plotExtent([], ["a"], false)).toEqual({ min: 0, max: 0 });
  });
});

describe("chartAxes units", () => {
  it("the unit follows the top tick, not the data: one million reads 1,0 M", () => {
    const axes = chartAxes([{ calendarYear: 2026, v: 960_000 }], ["v"], {
      kind: "czk",
      stacked: false,
      yearStep: 5,
      thousands: "k",
    });
    expect(labels(axes)).toEqual([
      "0",
      "0,2\u00A0M",
      "0,4\u00A0M",
      "0,6\u00A0M",
      "0,8\u00A0M",
      "1,0\u00A0M",
    ]);
  });

  it("decimals come from the step: 5 M steps print none", () => {
    const axes = chartAxes([{ calendarYear: 2026, v: 23_000_000 }], ["v"], {
      kind: "czk",
      stacked: false,
      yearStep: 5,
      thousands: "k",
    });
    expect(labels(axes)).toEqual([
      "0",
      "5\u00A0M",
      "10\u00A0M",
      "15\u00A0M",
      "20\u00A0M",
      "25\u00A0M",
    ]);
  });

  it("thousands below one million, in the language's word", () => {
    const axes = chartAxes([{ calendarYear: 2026, v: 410_000 }], ["v"], {
      kind: "czk",
      stacked: false,
      yearStep: 5,
      thousands: "tis.",
    });
    expect(labels(axes)).toEqual([
      "0",
      "100\u00A0tis.",
      "200\u00A0tis.",
      "300\u00A0tis.",
      "400\u00A0tis.",
      "500\u00A0tis.",
    ]);
    expect(axes.unit?.label).toBe("tis. Kč");
  });
});

describe("yearTicks", () => {
  const horizon = Array.from({ length: 31 }, (_, i) => 2026 + i);

  it("2026–2056 by 5: the first year, the round years and the last", () => {
    expect(yearTicks(horizon, 5)).toEqual([
      2026, 2030, 2035, 2040, 2045, 2050, 2056,
    ]);
  });

  it("2026–2056 by 10: no first year (too close to 2030), no 2050 (too close to 2056)", () => {
    expect(yearTicks(horizon, 10)).toEqual([2030, 2040, 2056]);
  });

  it("a round year closer than 0,7 × step to the last is dropped", () => {
    expect(yearTicks([2052, 2053, 2054, 2055, 2056, 2057], 5)).toEqual([
      2052, 2057,
    ]);
  });

  it("one year, or none", () => {
    expect(yearTicks([2026], 5)).toEqual([2026]);
    expect(yearTicks([], 5)).toEqual([]);
  });
});
