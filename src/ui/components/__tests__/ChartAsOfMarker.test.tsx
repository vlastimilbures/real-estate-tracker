// @vitest-environment jsdom
//
// ADR 0286: a chart marks the as-of year with a solid vertical line labelled with the
// calendar year, and names it in the legend with the As-of picker's label. Without a
// marker year nothing is drawn. The reset markers (ADR 0210) stay; the surface's name and
// the table do not change.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChartCard, type ChartShape } from "../charts";
import { en } from "../../../i18n/en";
import { D } from "../../../lib/money";
import type { ResetMarker } from "../../model/financing";
import {
  stubChartBox,
  stubResizeObserver,
} from "../../../__tests__/support/dom";

let restoreBox: () => void;
const realMatchMedia = window.matchMedia;
beforeAll(() => {
  // Recharts' ResponsiveContainer needs a ResizeObserver and a measured box.
  stubResizeObserver();
  restoreBox = stubChartBox();
  // Reduce motion: the line is drawn at once, with no entry animation.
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

const rows = [2026, 2027, 2028, 2029, 2030, 2031].map((calendarYear, year) => ({
  year,
  calendarYear,
  value: 5_000_000 + year * 100_000,
  debt: -200_000 + year * 10_000,
}));
const series = [
  { key: "value", name: "Value", color: "red" },
  { key: "debt", name: "Debt", color: "blue" },
];
const markers: ResetMarker[] = [
  {
    calendarYear: 2028,
    resets: [
      { id: "m", name: "Byt", date: "15.01.2028", balance: D("4772578") },
    ],
  },
];

function card(asOfYear: number | undefined, shape?: ChartShape) {
  return render(
    <ChartCard
      title="Value"
      kind="czk"
      rows={rows}
      series={series}
      shape={shape}
      asOfYear={asOfYear}
    />,
  );
}

const asOfLines = (c: HTMLElement) =>
  c.querySelectorAll(".recharts-reference-line.asof-marker");
const legendText = (c: HTMLElement) =>
  c.querySelector(".legend")?.textContent ?? "";

describe("the as-of marker (ADR 0286)", () => {
  it.each<[string, ChartShape | undefined]>([
    ["lines", undefined],
    ["stacked", { type: "stacked" }],
    ["signed", { type: "signed" }],
  ])("a %s chart draws a solid line labelled with the year", (_n, shape) => {
    const { container } = card(2030, shape);
    expect(asOfLines(container)).toHaveLength(1);
    const line = container.querySelector(".asof-marker line");
    expect(line?.getAttribute("stroke")).toBe("var(--ink-soft)");
    expect(line?.getAttribute("stroke-width")).toBe("1");
    expect(line?.getAttribute("stroke-dasharray")).toBeNull();
    expect(container.querySelector(".asof-marker text")?.textContent).toBe(
      "2030",
    );
  });

  it("the legend names it with the As-of picker's label and a solid line", () => {
    const { container } = card(2030);
    expect(legendText(container)).toContain(en.common.asOfLabel);
    const entry = [...container.querySelectorAll(".legend > span")].find(
      (s) => s.textContent?.trim() === en.common.asOfLabel,
    );
    const swatch = entry?.querySelector("svg line");
    expect(swatch?.getAttribute("stroke")).toBe("var(--ink-soft)");
    expect(swatch?.getAttribute("stroke-dasharray")).toBeNull();
  });

  it("a one-series chart shows the legend while the line is drawn", () => {
    const { container } = render(
      <ChartCard
        title="Net cash flow"
        kind="czk"
        rows={rows}
        series={series.slice(0, 1)}
        shape={{ type: "signed" }}
        asOfYear={2030}
      />,
    );
    expect(legendText(container)).toContain(en.common.asOfLabel);
  });

  it("without a marker year: no line and no legend entry", () => {
    const { container } = card(undefined);
    expect(container.querySelector(".asof-marker")).toBeNull();
    expect(legendText(container)).not.toContain(en.common.asOfLabel);
  });

  it("an as-of year that is also a reset year draws both", () => {
    const { container } = card(2028, {
      type: "lines",
      markers,
      markerHeading: en.charts.rateReset,
    });
    expect(asOfLines(container)).toHaveLength(1);
    expect(
      container.querySelectorAll(".recharts-reference-line.reset-marker"),
    ).toHaveLength(1);
    // The reset marker keeps its dash (ADR 0210), so the two never look alike.
    expect(
      container
        .querySelector(".reset-marker line")
        ?.getAttribute("stroke-dasharray"),
    ).toBe("3 3");
    const legend = legendText(container);
    expect(legend).toContain(en.charts.rateReset);
    expect(legend).toContain(en.common.asOfLabel);
  });

  it("the surface's name and the table are the same with and without it", async () => {
    const user = userEvent.setup();
    const name = en.charts.surfaceLabel("Value");
    const tableOf = async (asOfYear: number | undefined) => {
      const { container, unmount } = card(asOfYear);
      expect(screen.getByRole("img", { name })).toBeTruthy();
      await user.click(screen.getByRole("button", { name: en.charts.table }));
      const html = container.querySelector("table")?.outerHTML;
      unmount();
      return html;
    };
    const without = await tableOf(undefined);
    expect(without).toBeTruthy();
    expect(await tableOf(2030)).toBe(without);
  });
});
