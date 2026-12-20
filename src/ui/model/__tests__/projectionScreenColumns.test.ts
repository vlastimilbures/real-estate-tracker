// ADR 0288 §1: the year-by-year grid shows Cash to owner only when some year differs
// from Net CF as printed; the Excel export always keeps the column.
import { describe, it, expect } from "vitest";
import { portfolioProjection } from "../../../engine";
import { assumptions, portfolio } from "../../../engine/__tests__/support/seed";
import { D } from "../../../lib/money";
import { en } from "../../../i18n/en";
import {
  projectionColumns,
  projectionScreenColumns,
  projectionSeries,
  type SeriesRow,
} from "../projection";

const same = projectionSeries(
  portfolioProjection(portfolio, assumptions),
  "nominal",
  assumptions,
);
/** The seed rows with year 3's cash to owner 50 000 Kč below its net cash flow. */
const differs: SeriesRow[] = same.map((r) =>
  r.year === 3 ? { ...r, cashToOwner: r.netCashFlow.minus(50000) } : r,
);

const keys = (rows: SeriesRow[]) =>
  projectionScreenColumns(rows, en.projGrid).map((c) => c.key);
const exportHeaders = (rows: SeriesRow[]) =>
  projectionColumns(en, assumptions.baseDate, rows).map((c) => c.header);

describe("projectionScreenColumns (ADR 0288 §1)", () => {
  it("the seed's cash to owner equals its net cash flow every year", () => {
    expect(same.every((r) => r.cashToOwner.eq(r.netCashFlow))).toBe(true);
  });

  it("omits Cash to owner when every year equals Net CF", () => {
    expect(keys(same)).not.toContain("cashToOwner");
    expect(keys(same).slice(-3)).toEqual(["debtSvc", "netCf", "dscr"]);
  });

  it("omits it when the years differ by less than the 1 Kč the grid prints", () => {
    const rounding = same.map((r) =>
      r.year === 3 ? { ...r, cashToOwner: r.netCashFlow.minus(D("0.4")) } : r,
    );
    expect(keys(rounding)).not.toContain("cashToOwner");
  });

  it("shows it right after Net CF when one year differs", () => {
    const k = keys(differs);
    expect(k[k.indexOf("netCf") + 1]).toBe("cashToOwner");
  });

  it("the export keeps Cash to owner in both cases", () => {
    expect(exportHeaders(same)).toContain(en.projGrid.cashToOwner);
    expect(exportHeaders(differs)).toContain(en.projGrid.cashToOwner);
  });
});
