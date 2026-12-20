// turnOnYear at the edges of the projection grid (#159.2): 0 on or before baseDate, the
// year of the first month grid point on or after the date inside the horizon, and
// horizon + 1 past the last grid date. Then yearSlice's rate (ADR 0279).
import { describe, it, expect } from "vitest";
import { addDays, edate, isoDate } from "../dates";
import { D, ZERO } from "../../lib/money";
import { zeroRow } from "../loan/kernel";
import { propertyProjections } from "../projections";
import type { AmortizationRow } from "../types";
import { turnOnYear, yearSlice } from "../yearGrid";
import { assumptions, portfolio } from "./support/seed";

describe("turnOnYear at the horizon edges", () => {
  const { baseDate, horizonYears: H } = assumptions;

  it("is 0 on or before baseDate", () => {
    expect(turnOnYear(baseDate, assumptions)).toBe(0);
    expect(turnOnYear(isoDate("2020-01-01"), assumptions)).toBe(0);
  });

  it("is 1 from the day after baseDate to the end of year 1", () => {
    expect(turnOnYear(addDays(baseDate, 1), assumptions)).toBe(1);
    expect(turnOnYear(edate(baseDate, 12), assumptions)).toBe(1);
    expect(turnOnYear(addDays(edate(baseDate, 12), 1), assumptions)).toBe(2);
  });

  it("is H on the last grid date and H + 1 the day after", () => {
    const last = edate(baseDate, 12 * H);
    expect(turnOnYear(last, assumptions)).toBe(H);
    expect(turnOnYear(addDays(last, 1), assumptions)).toBe(H + 1);
  });

  it("follows the month-end clamp on a short horizon", () => {
    const a = {
      ...assumptions,
      baseDate: isoDate("2024-01-31"),
      horizonYears: 1,
    };
    expect(turnOnYear(isoDate("2024-02-29"), a)).toBe(1);
    expect(turnOnYear(isoDate("2025-01-31"), a)).toBe(1);
    expect(turnOnYear(isoDate("2025-02-01"), a)).toBe(2);
  });
});

// ADR 0279: a year's rate is the rate of its last month with a payment (interest +
// principal > 0). A zero-payment month (after payoff) never sets it, so a year of only
// such months has no rate.
describe("yearSlice rate: only months with a payment count (ADR 0279)", () => {
  const month = (
    m: number,
    ratePa: string,
    paid: boolean,
  ): AmortizationRow => ({
    ...zeroRow(m, edate(assumptions.baseDate, m), D(ratePa)),
    interest: paid ? D("100") : ZERO,
    principal: paid ? D("900") : ZERO,
  });

  it("is null for a year of zero-payment months", () => {
    const schedule = Array.from({ length: 24 }, (_, i) =>
      month(i + 1, "0.045", false),
    );
    expect(yearSlice(schedule, 1).rate).toBeNull();
    expect(yearSlice(schedule, 2).rate).toBeNull();
  });

  it("takes the last paying month's rate, not a later zero month's", () => {
    const schedule = [
      ...Array.from({ length: 6 }, (_, i) => month(i + 1, "0.0169", true)),
      ...Array.from({ length: 6 }, (_, i) => month(i + 7, "0.045", false)),
    ];
    expect(yearSlice(schedule, 1).rate?.toString()).toBe("0.0169");
  });
});

describe("the seed's javorova after its payoff in 2051 (ADR 0279)", () => {
  const rows = propertyProjections(portfolio, assumptions).get("javorova")!;

  it("has no rate in the payment-free years 2052–2056", () => {
    const free = rows.filter((y) => y.calendarYear >= 2052);
    expect(free.map((y) => y.calendarYear)).toEqual([
      2052, 2053, 2054, 2055, 2056,
    ]);
    for (const y of free) {
      expect(y.debtService.isZero()).toBe(true);
      expect(y.ratePa, String(y.calendarYear)).toBeNull();
    }
  });

  it("keeps a rate in the payoff year", () => {
    const payoff = rows.find((y) => y.calendarYear === 2051)!;
    expect(payoff.debtService.greaterThan(ZERO)).toBe(true);
    expect(payoff.ratePa).not.toBeNull();
  });
});
