// ADR 0286: the as-of date marked on the projection charts. The chart year comes from
// the one resolved as-of (ADR 0150): none in year 0, else the calendar year the KPI band
// names.
import { describe, it, expect } from "vitest";
import { asOfChartYear, asOfView, basisCaption } from "../dashboard";
import { addYears, isoDate } from "../../../engine";
import { en } from "../../../i18n/en";

const baseDate = isoDate("2026-06-07");
const basisAt = (asOf: Date, isToday = false) =>
  asOfView({ baseDate, asOf }, isToday);

describe("asOfChartYear (ADR 0286)", () => {
  it("is none today", () => {
    expect(asOfChartYear(basisAt(baseDate, true))).toBeUndefined();
  });

  it("is none for a date in year 0 (records in force on that date)", () => {
    expect(asOfChartYear(basisAt(isoDate("2026-09-01")))).toBeUndefined();
  });

  it.each([
    [1, 2027],
    [5, 2031],
  ])("+%iy is %i, the year the KPI band names", (n, year) => {
    const basis = basisAt(addYears(baseDate, n));
    expect(asOfChartYear(basis)).toBe(year);
    expect(basisCaption(en, basis)).toContain(String(year));
  });
});
