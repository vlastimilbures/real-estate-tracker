// @vitest-environment jsdom
//
// ADR 0288 §2: NOI is a plain flow in the year-by-year grid: ink when positive, red in
// parentheses when negative. Net CF keeps its sign tone.
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { portfolioProjection } from "../../../engine";
import { assumptions, portfolio } from "../../../engine/__tests__/support/seed";
import { en } from "../../../i18n/en";
import type { SeriesRow } from "../../model/projection";
import { ProjectionGrid } from "../ProjectionGrid";

const seed: SeriesRow[] = portfolioProjection(portfolio, assumptions);
/** The seed with year 2's NOI turned negative. */
const rows = seed.map((r) =>
  r.year === 2 ? { ...r, noi: r.noi.negated() } : r,
);

/** The figure in a column's cell of a row. */
function figure(header: string, year: number): HTMLElement {
  const { container } = render(
    <ProjectionGrid rows={rows} baseDate={assumptions.baseDate} />,
  );
  const heads = [...container.querySelectorAll("thead th")].map(
    (h) => h.textContent,
  );
  const col = heads.indexOf(header);
  expect(col).toBeGreaterThan(0);
  const row = container.querySelectorAll("tbody tr")[year];
  return row.querySelectorAll("td")[col].querySelector<HTMLElement>(".num")!;
}

describe("ProjectionGrid NOI (ADR 0288 §2)", () => {
  it("a positive NOI is ink, not green", () => {
    const cell = figure(en.projGrid.noi, 1);
    expect(rows[1].noi.isPositive()).toBe(true);
    expect(cell.className).toBe("num tone-neutral");
    expect(cell.textContent).not.toMatch(/[()−]/);
  });

  it("a negative NOI is red in parentheses", () => {
    const cell = figure(en.projGrid.noi, 2);
    expect(cell.className).toBe("num tone-negative");
    expect(cell.textContent).toMatch(/^\(\d[\d ]*\)$/);
  });

  it("a positive Net CF keeps its green", () => {
    const year = rows.findIndex(
      (r) => r.year > 0 && r.netCashFlow.isPositive(),
    );
    expect(year).toBeGreaterThan(0);
    expect(figure(en.projGrid.netCf, year).className).toBe("num tone-positive");
  });
});
