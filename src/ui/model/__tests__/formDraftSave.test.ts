// ADR 0287: a form opened on stored amounts and rates in Czech notation and saved
// untouched writes back exactly what it read, including the awkward precisions an import
// or restore can store (ADR 0131): three decimals, a long rate, a negative override.
import { describe, expect, it } from "vitest";
import { money, rate } from "../../../engine";
import { assumptions } from "../../../engine/__tests__/support/seed";
import { en } from "../../../i18n/en";
import { assumptionsDraft, checkAssumptionsDraft } from "../assumptionsForm";
import { collectValues, formRules } from "../formParse";
import {
  holdingCostDraft,
  holdingCostFromForm,
  holdingCostSpecs,
} from "../holdingCosts";

describe("an untouched form saves what it read (ADR 0287)", () => {
  it("Assumptions", () => {
    const stored = {
      ...assumptions,
      appreciationPa: rate("-0.0125"),
      inflationPa: rate("0.03591234"),
      defaults: {
        ...assumptions.defaults,
        propertyTaxYr: money("1000.005"),
        insuranceYr: money("21576.4"),
        svjMonthly: money("2550"),
        otherYr: money("1234567.891"),
        mgmtPctRent: rate("0.0000004"),
      },
    };
    const draft = assumptionsDraft(stored);
    expect(draft.svjMonthly).toBe("2 550");
    expect(draft.insuranceYr).toBe("21 576,4");
    expect(draft.appreciationPa).toBe("-1,25");
    const result = checkAssumptionsDraft(en, draft);
    expect(result.ok).toBe(true);
    // toEqual compares Decimals by their digits, sign and exponent.
    if (result.ok) expect(result.values).toEqual(stored);
  });

  it("holding costs", () => {
    const stored = {
      id: "h1",
      propertyId: "p",
      propertyTaxYr: money("1000.005"),
      insuranceYr: money("12000000.5"),
      svjMonthly: money("0.004"),
      otherYr: money("1700"),
      mgmtPctRent: rate("0.15"),
      maintPctRent: rate("0.03591234"),
    };
    const { values, errors } = collectValues(
      holdingCostSpecs(en),
      holdingCostDraft(stored),
      formRules(en),
    );
    expect(errors).toEqual({});
    expect(holdingCostFromForm(values, "p", stored, () => "new")).toEqual(
      stored,
    );
  });
});
