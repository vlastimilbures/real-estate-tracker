// @vitest-environment jsdom
//
// #170: the signed and stacked chart shapes of the one ChartCard API. Net cash flow bars
// are green above zero and red below (a gap counts as zero); a stacked tooltip can add
// the net of the stack.
import {
  describe,
  it,
  expect,
  afterAll,
  beforeAll,
  beforeEach,
  vi,
} from "vitest";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { ChartCard } from "../charts";
import { SERIES } from "../../model/chartSeries";
import {
  stubChartBox,
  stubResizeObserver,
} from "../../../__tests__/support/dom";
import { D } from "../../../lib/money";
import { en } from "../../../i18n/en";

type TooltipProps = {
  filterNull?: boolean;
  content?: (p: {
    active: boolean;
    label: number;
    payload: {
      dataKey: string;
      value: number | null;
      color: string;
      payload?: Record<string, unknown>;
    }[];
  }) => ReactElement;
};
const tooltips: TooltipProps[] = [];
const fills: string[] = [];
/** The lines handed to Recharts, in drawing order. */
const lines: { dataKey: string; strokeWidth: number }[] = [];

vi.mock("recharts", async (importOriginal) => {
  const real = await importOriginal<typeof import("recharts")>();
  return {
    ...real,
    Tooltip: (props: TooltipProps) => {
      tooltips.push(props);
      return null;
    },
    Cell: (props: { fill: string }) => {
      fills.push(props.fill);
      return null;
    },
    Line: (props: { dataKey: string; strokeWidth: number }) => {
      lines.push({ dataKey: props.dataKey, strokeWidth: props.strokeWidth });
      return null;
    },
  };
});

let restoreBox: () => void;
const realMatchMedia = window.matchMedia;
beforeAll(() => {
  // Recharts draws nothing without a measured box; jsdom has none.
  stubResizeObserver();
  restoreBox = stubChartBox();
  window.matchMedia = ((query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});
afterAll(() => {
  restoreBox();
  window.matchMedia = realMatchMedia;
});
beforeEach(() => {
  tooltips.length = 0;
  fills.length = 0;
  lines.length = 0;
});

/** The tooltip the chart handed to Recharts, rendered for one hovered year. */
function hover(payload: { dataKey: string; value: number | null }[]) {
  const content = tooltips.at(-1)?.content;
  if (!content) throw new Error("no tooltip content");
  return render(
    content({
      active: true,
      label: 2027,
      payload: payload.map((p) => ({ ...p, color: "red" })),
    }),
  ).container;
}

describe("signed bars (net cash flow)", () => {
  const rows = [
    { year: 0, calendarYear: 2026, netCashFlow: null },
    { year: 1, calendarYear: 2027, netCashFlow: 50_000 },
    { year: 2, calendarYear: 2028, netCashFlow: -20_000 },
  ];
  const series = [
    { key: "netCashFlow", name: "Net cash flow", color: SERIES.positive },
  ];

  it("colours each bar by its sign; a gap is green", () => {
    render(
      <ChartCard
        title="Cash"
        kind="czk"
        shape={{ type: "signed" }}
        rows={rows}
        series={series}
      />,
    );
    expect(fills.slice(-3)).toEqual([
      SERIES.positive,
      SERIES.positive,
      SERIES.negative,
    ]);
  });

  it("the tooltip names the series and reads a loss in parentheses", () => {
    render(
      <ChartCard
        title="Cash"
        kind="czk"
        shape={{ type: "signed" }}
        rows={rows}
        series={series}
      />,
    );
    const text = hover([
      { dataKey: "netCashFlow", value: -20_000 },
    ]).textContent;
    expect(text).toContain("Net cash flow");
    expect(text).toContain("(20 000 Kč)");
  });
});

describe("stacked bars (equity change)", () => {
  it("the tooltip adds the net of the stack under its label", () => {
    render(
      <ChartCard
        title="Equity change"
        kind="czk"
        shape={{ type: "stacked", totalLabel: "Net change" }}
        rows={[{ year: 1, calendarYear: 2027, up: 30_000, down: -10_000 }]}
        series={[
          { key: "up", name: "Appreciation", color: "red" },
          { key: "down", name: "New debt", color: "blue" },
        ]}
      />,
    );
    const text = hover([
      { dataKey: "up", value: 30_000 },
      { dataKey: "down", value: -10_000 },
    ]).textContent;
    expect(text).toContain("Appreciation");
    expect(text).toContain("New debt");
    expect(text).toMatch(/Net change\s*20 000 Kč/);
  });
});

/** Each swatch under `scope` as its shape and colour: a bar's filled square, a line's
 *  stroke (ADR 0280 §6). */
function swatchesIn(c: HTMLElement, scope: string) {
  return [...c.querySelectorAll(`${scope} .series-swatch`)].map((svg) => {
    const square = svg.querySelector("rect");
    return square
      ? ["square", square.getAttribute("fill")]
      : ["line", svg.querySelector("line")?.getAttribute("stroke")];
  });
}

// What each shape hands Recharts' tooltip and draws for a hovered year: the year as
// "Y2 · 2028", each series' value in Kč, a line chart's resets for that year, a stacked
// chart's total, and the legend under the card.
describe("each shape's tooltip and legend", () => {
  const point = { year: 2, calendarYear: 2028 };
  const rows = [2026, 2027, 2028].map((calendarYear, year) => ({
    year,
    calendarYear,
    value: 5_000_000 + year * 100_000,
    debt: 3_000_000 - year * 200_000,
    up: 30_000 * year,
    down: -10_000 * year,
    net: year === 1 ? -20_000 : 50_000,
  }));

  /** The card's tooltip for the hovered year 2028, as each row's two texts. */
  function hovered(
    payload: { dataKey: string; value: number; color?: string }[],
  ) {
    const tip = tooltips.at(-1)!;
    const el = tip.content!({
      active: true,
      label: 2028,
      payload: payload.map((p) => ({ color: "red", ...p, payload: point })),
    });
    const { container } = render(el);
    const rowsOf = (sel: string) =>
      [...container.querySelectorAll(sel)].map((r) =>
        [...r.children].map((c) => c.textContent),
      );
    return {
      year: container.querySelector(".tt-year")?.textContent,
      rows: rowsOf(".tt-row:not(.tt-total):not(.tt-reset)"),
      total: rowsOf(".tt-total"),
      resets: rowsOf(".tt-reset"),
      resetHeading: container.querySelector(".tt-resets > .tt-label")
        ?.textContent,
      swatches: swatchesIn(container, ".tt-row"),
    };
  }
  const legendSwatches = (c: HTMLElement) => swatchesIn(c, ".legend");
  const legend = (c: HTMLElement) =>
    [...c.querySelectorAll(".legend > span")].map((s) => s.textContent?.trim());

  it("lines: the year, each series, the year's resets; a legend with the marker", () => {
    const { container } = render(
      <ChartCard
        title="Value"
        kind="czk"
        rows={rows}
        series={[
          { key: "value", name: "Value", color: "red" },
          { key: "debt", name: "Debt", color: "blue", dash: "6 3" },
        ]}
        shape={{
          type: "lines",
          markers: [
            {
              calendarYear: 2028,
              resets: [
                {
                  id: "m-lipova",
                  name: "Byt Lipova",
                  date: "15.01.2028",
                  balance: D("4772578"),
                },
              ],
            },
          ],
          markerHeading: "Fixation ends",
        }}
      />,
    );
    expect(legend(container)).toEqual(["Value", "Debt", en.charts.rateReset]);
    // Lines keep the line swatch and its dash (ADR 0280 §6).
    expect(legendSwatches(container)).toEqual([
      ["line", "red"],
      ["line", "blue"],
      ["line", "var(--ink-soft)"],
    ]);
    // A money line drops a gap from its tooltip (only a percent chart keeps it).
    expect(tooltips.at(-1)?.filterNull).toBeUndefined();
    expect(
      hovered([
        { dataKey: "value", value: 5_200_000 },
        { dataKey: "debt", value: 2_600_000 },
      ]),
    ).toMatchObject({
      year: "Y2 · 2028",
      rows: [
        ["Value", "5 200 000 Kč"],
        ["Debt", "2 600 000 Kč"],
      ],
      resetHeading: "Fixation ends",
      resets: [["Byt Lipova · 15.01.2028", "4 772 578 Kč"]],
      swatches: [
        ["line", "red"],
        ["line", "red"],
      ],
    });
    // Every line 2 px, drawn in the series' order.
    expect(lines).toEqual([
      { dataKey: "value", strokeWidth: 2 },
      { dataKey: "debt", strokeWidth: 2 },
    ]);
  });

  it("lines: a series' own width; the thicker line is drawn last, on top (ADR 0280 §7)", () => {
    render(
      <ChartCard
        title="Net worth"
        kind="czk"
        rows={rows}
        series={[
          { key: "value", name: "Base", color: "red", width: 2.5 },
          { key: "debt", name: "Rates +2pp", color: "blue", width: 1.5 },
        ]}
      />,
    );
    expect(lines).toEqual([
      { dataKey: "debt", strokeWidth: 1.5 },
      { dataKey: "value", strokeWidth: 2.5 },
    ]);
  });

  it("lines: one series and no markers has no legend", () => {
    const { container } = render(
      <ChartCard
        title="Value"
        kind="czk"
        rows={rows}
        series={[{ key: "value", name: "Value", color: "red" }]}
      />,
    );
    expect(container.querySelector(".legend")).toBeNull();
  });

  const stacked = [
    { key: "up", name: "Appreciation", color: "red" },
    { key: "down", name: "New debt", color: "blue" },
  ];

  it("stacked: each series, a loss in parentheses, the total; a legend", () => {
    const { container } = render(
      <ChartCard
        title="Equity change"
        kind="czk"
        shape={{ type: "stacked", totalLabel: "Net change" }}
        rows={rows}
        series={stacked}
      />,
    );
    expect(legend(container)).toEqual(["Appreciation", "New debt"]);
    // A bar's swatch is a filled square (ADR 0280 §6).
    expect(legendSwatches(container)).toEqual([
      ["square", "red"],
      ["square", "blue"],
    ]);
    expect(tooltips.at(-1)?.filterNull).toBeUndefined();
    expect(
      hovered([
        { dataKey: "up", value: 60_000 },
        { dataKey: "down", value: -20_000 },
      ]),
    ).toMatchObject({
      year: "Y2 · 2028",
      rows: [
        ["Appreciation", "60 000 Kč"],
        ["New debt", "(20 000 Kč)"],
      ],
      total: [["Net change", "40 000 Kč"]],
      swatches: [
        ["square", "red"],
        ["square", "red"],
      ],
    });
  });

  it("stacked: without a total label the tooltip has no total row", () => {
    render(
      <ChartCard
        title="Equity change"
        kind="czk"
        shape={{ type: "stacked" }}
        rows={rows}
        series={stacked}
      />,
    );
    expect(hovered([{ dataKey: "up", value: 60_000 }]).total).toEqual([]);
  });

  const net = { key: "net", name: "Net cash flow", color: SERIES.positive };

  it("signed: the tooltip's swatch takes the value's sign, not the series colour", () => {
    render(
      <ChartCard
        title="Cash"
        kind="czk"
        shape={{ type: "signed" }}
        rows={rows}
        series={[net]}
      />,
    );
    expect(tooltips.at(-1)?.filterNull).toBeUndefined();
    expect(
      hovered([{ dataKey: "net", value: -20_000, color: "x" }]),
    ).toMatchObject({
      year: "Y2 · 2028",
      rows: [["Net cash flow", "(20 000 Kč)"]],
      swatches: [["square", SERIES.negative]],
    });
  });

  it("signed: plots only the first series; the others are only in the legend", () => {
    const { container } = render(
      <ChartCard
        title="Cash"
        kind="czk"
        shape={{ type: "signed" }}
        rows={rows}
        series={[net, { key: "value", name: "Value", color: "red" }]}
      />,
    );
    expect(container.querySelectorAll(".recharts-bar")).toHaveLength(1);
    // One bar per year, coloured by the first series' sign: net is negative in 2027.
    expect(fills).toEqual([SERIES.positive, SERIES.negative, SERIES.positive]);
    expect(legend(container)).toEqual(["Net cash flow", "Value"]);
  });

  it("signed: with no series it keeps its frame and draws a bar of no key", () => {
    const { container } = render(
      <ChartCard
        title="Cash"
        kind="czk"
        shape={{ type: "signed" }}
        rows={rows}
        series={[]}
      />,
    );
    // The card keeps its axes and grid; the bar has no key, so nothing is filled.
    expect(container.querySelector(".recharts-cartesian-grid")).not.toBeNull();
    expect(container.querySelector(".recharts-rectangle")).toBeNull();
    expect(fills).toEqual([]);
    expect(container.querySelector(".legend")).toBeNull();
  });
});

// ADR 0280 §6: a bar's swatch is a 10 × 10 px square with 2 px corners.
describe("the bar swatch", () => {
  it("is a 10 px square with rounded corners, hidden from assistive technology", () => {
    const { container } = render(
      <ChartCard
        title="Equity change"
        kind="czk"
        shape={{ type: "stacked" }}
        rows={[{ year: 1, calendarYear: 2027, up: 30_000, down: -10_000 }]}
        series={[
          { key: "up", name: "Appreciation", color: "red" },
          { key: "down", name: "New debt", color: "blue" },
        ]}
      />,
    );
    const svg = container.querySelector(".legend .series-swatch")!;
    const rect = svg.querySelector("rect")!;
    expect(
      [svg.getAttribute("width"), svg.getAttribute("height")].concat(
        ["width", "height", "rx"].map((a) => rect.getAttribute(a)),
      ),
    ).toEqual(["10", "10", "10", "10", "2"]);
    expect(svg.getAttribute("aria-hidden")).toBe("true");
  });
});

// ADR 0286 §6: the as-of marker leaves the tooltip as it is.
describe("the tooltip with an as-of marker (ADR 0286)", () => {
  const rows = [2026, 2027, 2028].map((calendarYear, year) => ({
    year,
    calendarYear,
    value: 5_000_000 + year * 100_000,
    debt: 3_000_000 - year * 100_000,
  }));
  const series = [
    { key: "value", name: "Value", color: "red" },
    { key: "debt", name: "Debt", color: "blue" },
  ];
  const tip = (asOfYear: number | undefined) => {
    render(
      <ChartCard
        title="Value"
        kind="czk"
        rows={rows}
        series={series}
        asOfYear={asOfYear}
      />,
    );
    return hover([
      { dataKey: "debt", value: 2_900_000 },
      { dataKey: "value", value: 5_100_000 },
    ]).innerHTML;
  };

  it("lists the same rows with and without it", () => {
    const without = tip(undefined);
    expect(without).toContain("Value");
    expect(tip(2027)).toBe(without);
  });
});
