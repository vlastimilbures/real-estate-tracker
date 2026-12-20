// ADR 0287 (amends ADR 0131): a form drafts a stored amount or rate in Czech notation
// (grouped thousands, decimal comma) and the draft still parses back to exactly the
// stored value, so opening a form and saving it untouched rewrites nothing.
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { D, type Decimal } from "../../../lib/money";
import {
  moneyDraft,
  parseMoney,
  parsePercentToRatio,
  percentDraft,
} from "../formParse";
import { fcRuns } from "../../../engine/__tests__/support/fcRuns";

// Fixed seed ⇒ reproducible in CI; nightly runs 2000 with a date seed (`fcRuns`).
const { runs: RUNS, timeout: TIMEOUT } = fcRuns(20261220, 500);

/** A decimal string: whole part up to `maxWhole`, 0–8 decimals, either sign. */
const decimalText = (maxWhole: bigint) =>
  fc
    .record({
      whole: fc.bigInt({ min: 0n, max: maxWhole }),
      // 3 decimals weighted up: the THOUSANDS_SHAPE trap (ADR 0140).
      places: fc.oneof(
        fc.constantFrom(0, 1, 2, 3, 3, 3),
        fc.integer({ min: 4, max: 8 }),
      ),
      fraction: fc.bigInt({ min: 0n, max: 99_999_999n }),
      negative: fc.boolean(),
    })
    .map(({ whole, places, fraction, negative }) => {
      const frac = fraction.toString().padStart(8, "0").slice(0, places);
      return `${negative ? "-" : ""}${whole}${places > 0 ? `.${frac}` : ""}`;
    });

/** The money round trip: whatever plain notation parsed before, the draft parses to. */
function moneyRoundTrips(v: Decimal): void {
  if (parseMoney(v.toFixed()) === null) return; // refused before ADR 0287 too
  const back = parseMoney(moneyDraft(v));
  expect(back?.equals(v), `${v.toFixed()} → "${moneyDraft(v)}"`).toBe(true);
}

/** The rate round trip: every stored ratio's draft parses back to it. */
function rateRoundTrips(r: Decimal): void {
  const back = parsePercentToRatio(percentDraft(r));
  expect(back?.equals(r), `${r.toFixed()} → "${percentDraft(r)}"`).toBe(true);
}

describe("Czech drafts round-trip exactly (ADR 0287)", () => {
  it("pins the drafts the forms show", () => {
    expect(moneyDraft(D(3034500))).toBe("3 034 500");
    expect(moneyDraft(D("21576.4"))).toBe("21 576,4");
    expect(moneyDraft(D(1500000))).toBe("1 500 000");
    expect(moneyDraft(D(2550))).toBe("2 550");
    expect(moneyDraft(D(950))).toBe("950");
    expect(percentDraft(D("0.0449"))).toBe("4,49");
    expect(percentDraft(D("0.025"))).toBe("2,5");
    expect(percentDraft(D(-0.01))).toBe("-1");
    expect(percentDraft(D("-0.0125"))).toBe("-1,25");
    expect(percentDraft(D(-0))).toBe("0");
  });

  it("drafts a grouped amount with three decimals ungrouped, so it is not read as thousands", () => {
    expect(moneyDraft(D("1000.005"))).toBe("1000,005");
    expect(moneyDraft(D("-1234567.891"))).toBe("-1234567,891");
    expect(moneyDraft(D("1234567.8912"))).toBe("1 234 567,8912");
  });

  it("round-trips the fixed money cases", () => {
    for (const s of [
      "1000.005",
      "12000000.5",
      "0.004",
      "1e21",
      "21576.4",
      "0.00000001",
      "-0",
      "-1000.005",
    ])
      moneyRoundTrips(D(s));
    expect(moneyDraft(D("1e21"))).toBe("1 000 000 000 000 000 000 000");
  });

  it("round-trips the fixed rate cases", () => {
    for (const s of ["0.03591234", "0.0000004", "1e-12", "-0.1", "1e+20"])
      rateRoundTrips(D(s));
  });

  it(
    "round-trips generated amounts from 0 to 10¹² (and 10²¹)",
    () => {
      fc.assert(
        fc.property(
          fc.oneof(decimalText(1_000_000_000_000n), decimalText(10n ** 21n)),
          (s) => moneyRoundTrips(D(s)),
        ),
        RUNS,
      );
    },
    TIMEOUT,
  );

  it(
    "round-trips generated ratios",
    () => {
      fc.assert(
        fc.property(
          fc.oneof(decimalText(10n), decimalText(1_000_000n)),
          fc.integer({ min: 0, max: 10 }),
          (s, shift) => rateRoundTrips(D(s).div(10 ** shift)),
        ),
        RUNS,
      );
    },
    TIMEOUT,
  );
});
