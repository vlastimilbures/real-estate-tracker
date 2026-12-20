// @vitest-environment jsdom
//
// ADR 0280 §1–2: the card hands chartAxes' ticks to both axes, so every Y label is the
// value of its gridline and every chart of one horizon shows the same years.
import { describe, it, expect, afterAll, beforeAll } from "vitest";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { ChartCard } from "../charts";
import {
  stubChartBox,
  stubResizeObserver,
} from "../../../__tests__/support/dom";

let restoreBox: () => void;
/** The card's width, in px. Every label measures 28 px, about a year's width in the app;
 *  one width for all, as Recharts caches a label's size by its text. */
let card = 600;
const realMatchMedia = window.matchMedia;
beforeAll(() => {
  // Recharts draws nothing without a measured box; jsdom has none.
  stubResizeObserver();
  restoreBox = stubChartBox();
  // The shared stub, with the card's width as set by each test, and each label measured
  // in its span.
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => card,
  });
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const [width, height] = this.tagName === "SPAN" ? [28, 10] : [card, 196];
    return {
      width,
      height,
      top: 0,
      left: 0,
      right: width,
      bottom: height,
    } as DOMRect;
  };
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

const rows = Array.from({ length: 31 }, (_, i) => ({
  year: i,
  calendarYear: 2026 + i,
  rent: 800_000 + i * 45_000,
  ltv: 0.34 - i * 0.01,
}));

function ticks(el: ReactElement, axis: "x" | "y"): string[] {
  const { container } = render(el);
  return [
    ...container.querySelectorAll(
      `.recharts-${axis}Axis-tick-labels .recharts-cartesian-axis-tick-value`,
    ),
  ].map((n) => n.textContent ?? "");
}

describe("ChartCard axes", () => {
  it("a CZK axis prints round ticks in one unit, zero as 0", () => {
    // Rent peaks at 2 150 000: 0 … 2,5 M by 0,5 M.
    expect(
      ticks(
        <ChartCard
          title="Rent"
          kind="czk"
          rows={rows}
          series={[{ key: "rent", name: "Rent", color: "red" }]}
        />,
        "y",
      ),
    ).toEqual([
      "0",
      "0,5\u00A0M",
      "1,0\u00A0M",
      "1,5\u00A0M",
      "2,0\u00A0M",
      "2,5\u00A0M",
    ]);
  });

  it("a percent axis starts at 0 and reads 0 there", () => {
    expect(
      ticks(
        <ChartCard
          title="LTV"
          kind="pct"
          rows={rows}
          series={[{ key: "ltv", name: "LTV", color: "red" }]}
        />,
        "y",
      ),
    ).toEqual(["0", "10 %", "20 %", "30 %", "40 %"]);
  });

  it("the years: by 5, or by 10 on a narrow card", () => {
    const series = [{ key: "rent", name: "Rent", color: "red" }];
    expect(
      ticks(
        <ChartCard title="Rent" kind="czk" rows={rows} series={series} />,
        "x",
      ),
    ).toEqual(["2026", "2030", "2035", "2040", "2045", "2050", "2056"]);
    expect(
      ticks(
        <ChartCard
          title="Rent"
          kind="czk"
          rows={rows}
          series={series}
          yearStep={10}
        />,
        "x",
      ),
    ).toEqual(["2030", "2040", "2056"]);
  });

  it("a Dashboard card at 1280 px keeps the first year", () => {
    // About 13 px a year: 2026 and 2030 are 52 px apart, each label 28 px wide.
    card = 440;
    try {
      expect(
        ticks(
          <ChartCard
            title="Rent"
            kind="czk"
            rows={rows}
            series={[{ key: "rent", name: "Rent", color: "red" }]}
          />,
          "x",
        ),
      ).toEqual(["2026", "2030", "2035", "2040", "2045", "2050", "2056"]);
    } finally {
      card = 600;
    }
  });
});
