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
  it("is none while the as-of date, today included, is in year 0", () => {
    expect(asOfChartYear(basisAt(baseDate, true))).toBeUndefined();
  });

  it("is base year + 1 for Today once today rounds to Y1, as the KPI band reads it (ADR 0150 §2)", () => {
    const basis = basisAt(isoDate("2027-01-07"), true);
    expect(asOfChartYear(basis)).toBe(2027);
    expect(basisCaption(en, basis)).toContain("2027");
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
