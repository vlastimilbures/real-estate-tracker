// @vitest-environment jsdom
//
// ADR 0280 §1–2: the card hands chartAxes' ticks to both axes, so every Y label is the
// value of its gridline and every chart of one horizon shows the same years.
import { describe, it, expect, afterAll, beforeAll } from "vitest";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { ChartCard } from "../charts";
import { stubResizeObserver } from "../../../__tests__/support/dom";

const realRect = HTMLElement.prototype.getBoundingClientRect;
const realMatchMedia = window.matchMedia;
beforeAll(() => {
  // Recharts draws nothing without a measured box; jsdom has none.
  stubResizeObserver();
  // Recharts measures each label in a span: a label 20 px wide, so no tick is dropped
  // for want of room.
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const [width, height] = this.tagName === "SPAN" ? [20, 10] : [600, 196];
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
  HTMLElement.prototype.getBoundingClientRect = realRect;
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
    ).toEqual(["2030", "2040", "2050", "2056"]);
  });
});
