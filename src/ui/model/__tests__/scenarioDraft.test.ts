// The scenario → form draft mapping the scenario form starts from.
import { describe, it, expect } from "vitest";
import { scenarioDraft, type ScenarioDraftFields } from "../scenarioForm";
import { rate, type Scenario } from "../../../engine";

const blank: ScenarioDraftFields = {
  name: "",
  appreciationPa: "",
  rentIndexationPa: "",
  vacancyAllowance: "",
  postFixationResetRatePa: "",
  inflationPa: "",
  inflationShockDelta: "",
  inflationShockYears: "",
  rateShockDelta: "",
  rateShockYears: "",
  valueShockPct: "",
  valueShockYear: "",
};

const scenario = (overrides: Scenario["overrides"]): Scenario => ({
  id: "s1",
  name: "Stress",
  overrides,
});

describe("scenarioDraft", () => {
  it("is all blank for a new scenario", () => {
    expect(scenarioDraft(null)).toEqual(blank);
  });

  it("keeps the name and leaves every field blank for an empty scenario", () => {
    expect(scenarioDraft(scenario({}))).toEqual({ ...blank, name: "Stress" });
  });

  it("shows every level override as a percentage", () => {
    expect(
      scenarioDraft(
        scenario({
          appreciationPa: rate("0.03"),
          rentIndexationPa: rate("0.025"),
          vacancyAllowance: rate("0.05"),
          postFixationResetRatePa: rate("0.055"),
          inflationPa: rate("0.02"),
        }),
      ),
    ).toEqual({
      ...blank,
      name: "Stress",
      appreciationPa: "3",
      rentIndexationPa: "2,5",
      vacancyAllowance: "5",
      postFixationResetRatePa: "5,5",
      inflationPa: "2",
    });
  });

  it("shows the inflation shock's delta and years", () => {
    expect(
      scenarioDraft(
        scenario({
          inflationShock: { deltaPa: rate("0.04"), durationYears: 3 },
        }),
      ),
    ).toEqual({
      ...blank,
      name: "Stress",
      inflationShockDelta: "4",
      inflationShockYears: "3",
    });
  });

  it("shows the rate shock's delta and years", () => {
    expect(
      scenarioDraft(
        scenario({ rateShock: { deltaPa: rate("-0.01"), durationYears: 5 } }),
      ),
    ).toEqual({
      ...blank,
      name: "Stress",
      rateShockDelta: "-1",
      rateShockYears: "5",
    });
  });

  it("shows the value crash's percentage and year, year 0 included", () => {
    expect(
      scenarioDraft(scenario({ valueShock: { pct: rate("0.2"), atYear: 0 } })),
    ).toEqual({
      ...blank,
      name: "Stress",
      valueShockPct: "20",
      valueShockYear: "0",
    });
  });
});
