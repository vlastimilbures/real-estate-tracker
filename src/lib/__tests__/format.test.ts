import { describe, it, expect } from "vitest";
import { utc } from "../../engine";
import { D } from "../money";
import {
  cellMoney,
  cellMultiple,
  cellPct,
  fmtCzk,
  roundCzk,
  fmtCzkM,
  fmtM,
  fmtPct,
  fmtPp,
  fmtMultiple,
  fmtDscr,
  fmtDate,
  fmtSigned,
  signTone,
  pickCzkAxisUnit,
  fmtCzkAxisValue,
  fmtCzkAxisTick,
  noBreak,
  fmtNumber,
  toNumber,
  type CzkAxisUnit,
} from "../format";
import { cellValue, type CellKind } from "../../ui/model/xlsxExport";

describe("fmtCzk", () => {
  it("groups thousands with spaces and appends Kč", () => {
    expect(fmtCzk(28_730_000)).toBe("28 730 000 Kč");
    expect(fmtCzk(0)).toBe("0 Kč");
    expect(fmtCzk(846_600)).toBe("846 600 Kč");
  });
  it("rounds to whole CZK (half-up)", () => {
    expect(fmtCzk(1_642_907.31)).toBe("1 642 907 Kč");
    expect(fmtCzk(0.5)).toBe("1 Kč");
  });
  it("negatives: leading minus by default, parentheses on request", () => {
    expect(fmtCzk(-57_334)).toBe("−57 334 Kč");
    expect(fmtCzk(-57_334, { parens: true })).toBe("(57 334 Kč)");
  });
  it("can drop the suffix", () => {
    expect(fmtCzk(1_000, { suffix: false })).toBe("1 000");
  });
});

describe("fmtCzkM", () => {
  it("formats millions with one decimal + unit", () => {
    expect(fmtCzkM(93_182_810.46)).toBe("93,2 M Kč");
    expect(fmtCzkM(28_730_000)).toBe("28,7 M Kč");
  });
  it("negative millions use a minus", () => {
    expect(fmtCzkM(-127_030.8)).toBe("−0,1 M Kč");
  });
});

// ADR 0282 §2: the first amount of a pair that prints its unit once, at the end.
describe("fmtM", () => {
  it("formats millions with one decimal and M, without Kč", () => {
    expect(fmtM(29_012_345)).toBe("29,0 M");
    expect(fmtM(-127_030.8)).toBe("−0,1 M");
  });
  it("zero, under a million and thousands of millions", () => {
    expect(fmtM(0)).toBe("0,0 M");
    expect(fmtM(450_000)).toBe("0,5 M");
    expect(fmtM(1_234_567_890)).toBe("1 234,6 M");
  });
});

describe("fmtPp", () => {
  it("formats a ratio as bare percentage points (unit added by the caller)", () => {
    expect(fmtPp(0.02)).toBe("2,0");
    expect(fmtPp(0.0125, 2)).toBe("1,25");
    expect(fmtPp(-0.03)).toBe("−3,0");
  });
});

describe("fmtPct", () => {
  it("renders a ratio as a Czech percentage", () => {
    expect(fmtPct(0.3312)).toBe("33,1 %");
    expect(fmtPct(0.035226, 2)).toBe("3,52 %");
    expect(fmtPct(0.0205, 2)).toBe("2,05 %");
  });
});

// ADR 0178 (#146): "+" only on a value whose printed text is not zero.
describe("fmtSigned", () => {
  it("signs a gain that shows", () => {
    expect(fmtSigned(D("0.01"), fmtPp)).toBe("+1,0");
    expect(fmtSigned(D("60000"), fmtCzkM)).toBe("+0,1 M Kč");
    expect(fmtSigned(D("0.68"), fmtMultiple)).toBe("+0,68x");
    expect(fmtSigned(D("0.005"), fmtPct)).toBe("+0,5 %");
  });
  it("leaves a gain that rounds to zero bare", () => {
    expect(fmtSigned(D("0.0004"), fmtPp)).toBe("0,0");
    expect(fmtSigned(D("30000"), fmtCzkM)).toBe("0,0 M Kč");
    expect(fmtSigned(D("0"), fmtPp)).toBe("0,0");
    expect(fmtSigned(D("0.004"), fmtMultiple)).toBe("0,00x");
    expect(fmtSigned(D("0.0004"), fmtPct)).toBe("0,0 %");
  });
  it("leaves the sign of a loss to the formatter", () => {
    expect(fmtSigned(D("-0.01"), fmtPp)).toBe("−1,0");
    expect(fmtSigned(D("-0.0004"), fmtPp)).toBe("0,0");
  });
});

describe("fmtMultiple", () => {
  it("renders 0.00x", () => {
    expect(fmtMultiple(4.8496)).toBe("4,85x");
    expect(fmtMultiple(0.9113)).toBe("0,91x");
  });
});

describe("fmtDate", () => {
  it("renders dd.mm.yyyy from a UTC date", () => {
    expect(fmtDate(utc(2026, 6, 7))).toBe("07.06.2026");
    expect(fmtDate(utc(2031, 1, 17))).toBe("17.01.2031");
  });
});

describe("tones & bands", () => {
  it("signTone", () => {
    expect(signTone(-1)).toBe("negative");
    expect(signTone(1)).toBe("positive");
    expect(signTone(0)).toBe("neutral");
  });
});

describe("pickCzkAxisUnit", () => {
  it("uses millions with no decimals when max ≥ 10M", () => {
    expect(pickCzkAxisUnit([28_730_000, 11_000_000])).toEqual({
      divisor: 1_000_000,
      dp: 0,
      label: "M Kč",
      shortLabel: "M",
    });
  });

  it("uses millions with one decimal when max is between 1M and 10M", () => {
    expect(pickCzkAxisUnit([3_200_000, 1_500_000])).toEqual({
      divisor: 1_000_000,
      dp: 1,
      label: "M Kč",
      shortLabel: "M",
    });
  });

  it("uses thousands with no decimals when max ≥ 10k", () => {
    expect(pickCzkAxisUnit([850_000, 200_000])).toEqual({
      divisor: 1_000,
      dp: 0,
      label: "tis. Kč",
      shortLabel: "tis.",
    });
  });

  it("uses thousands with one decimal when max is between 1k and 10k", () => {
    expect(pickCzkAxisUnit([3_500, -2_100])).toEqual({
      divisor: 1_000,
      dp: 1,
      label: "tis. Kč",
      shortLabel: "tis.",
    });
  });

  it("falls back to plain Kč when max < 1k", () => {
    expect(pickCzkAxisUnit([500, -100])).toEqual({
      divisor: 1,
      dp: 0,
      label: "Kč",
      shortLabel: "",
    });
  });

  it("falls back to millions when input is empty or all-zero (historical default)", () => {
    expect(pickCzkAxisUnit([])).toEqual({
      divisor: 1_000_000,
      dp: 0,
      label: "M Kč",
      shortLabel: "M",
    });
    expect(pickCzkAxisUnit([0, 0, 0])).toEqual({
      divisor: 1_000_000,
      dp: 0,
      label: "M Kč",
      shortLabel: "M",
    });
  });

  it("respects absolute value (negative cash flow picks units off |max|)", () => {
    expect(pickCzkAxisUnit([-57_334, 200_000]).label).toBe("tis. Kč");
  });
});

describe("fmtCzkAxisValue", () => {
  it("formats with the picked unit's divisor + dp, Czech grouping", () => {
    const unit = pickCzkAxisUnit([850_000, 200_000]);
    expect(fmtCzkAxisValue(800_000, unit)).toBe("800");
    expect(fmtCzkAxisValue(1_000_000, unit)).toBe("1 000");
  });

  it("renders negatives with the real minus sign", () => {
    const unit = pickCzkAxisUnit([-57_334, 200_000]);
    expect(fmtCzkAxisValue(-57_334, unit)).toBe("−57");
  });
});

describe("noBreak (ADR 0200)", () => {
  it("makes every space non-breaking, so an amount keeps its unit", () => {
    expect(noBreak("9,4 M Kč")).toBe("9,4\u00A0M\u00A0Kč");
    expect(noBreak("Kč")).toBe("Kč");
  });
});

describe("fmtCzkAxisTick", () => {
  it("appends compact unit suffix for millions", () => {
    const unit = pickCzkAxisUnit([28_730_000]);
    expect(fmtCzkAxisTick(120_000_000, unit)).toBe("120\u00A0M");
  });

  it("appends compact unit suffix for thousands", () => {
    const unit = pickCzkAxisUnit([850_000]);
    expect(fmtCzkAxisTick(800_000, unit)).toBe("800\u00A0tis.");
  });

  it("no suffix for plain Kč", () => {
    const unit = pickCzkAxisUnit([500]);
    expect(fmtCzkAxisTick(500, unit)).toBe("500");
  });

  it("handles negative values", () => {
    const unit = pickCzkAxisUnit([28_730_000]);
    expect(fmtCzkAxisTick(-50_000_000, unit)).toBe("−50\u00A0M");
  });

  // A tick never wraps: the axis text breaks only at ASCII spaces (ADR 0114).
  it("joins groups and the unit with non-breaking spaces", () => {
    const thousands = pickCzkAxisUnit([999_999], "k");
    expect(fmtCzkAxisTick(-300_000, thousands)).toBe("−300\u00A0k");
    expect(fmtCzkAxisTick(1_000_000, thousands)).toBe("1\u00A0000\u00A0k");
    const millions = pickCzkAxisUnit([1_200_000_000]);
    expect(fmtCzkAxisTick(1_200_000_000, millions)).toBe("1\u00A0200\u00A0M");
  });

  // ADR 0280 §3: zero is the same on every axis, in every language.
  it("zero reads 0, with no decimals and no unit", () => {
    expect(fmtCzkAxisTick(0, pickCzkAxisUnit([1_500_000]))).toBe("0");
    expect(fmtCzkAxisTick(0, pickCzkAxisUnit([850_000], "тыс."))).toBe("0");
    expect(fmtCzkAxisTick(-0, pickCzkAxisUnit([500]))).toBe("0");
  });
});

describe("thousands axis unit per language (UX-034)", () => {
  it("uses the caller's thousands word for the tick suffix and label", () => {
    const unit = pickCzkAxisUnit([850_000], "тыс.");
    expect(unit.shortLabel).toBe("тыс.");
    expect(unit.label).toBe("тыс. Kč");
    expect(fmtCzkAxisTick(800_000, unit)).toBe("800\u00A0тыс.");
  });

  it("leaves millions alone", () => {
    expect(pickCzkAxisUnit([28_730_000], "k").shortLabel).toBe("M");
  });
});

describe("currency (always CZK, UX-017)", () => {
  it("uses Kč symbol and unit labels", () => {
    expect(fmtCzk(846_600)).toContain("Kč");
    expect(fmtCzkM(28_730_000)).toContain("M Kč");
    expect(pickCzkAxisUnit([850_000]).label).toBe("tis. Kč");
  });
});

// P3 characterisation: rounding boundaries and sign handling, asserted as today's output.
describe("rounding boundaries (half-up, away from zero)", () => {
  it("fmtCzk rounds x.5 up in magnitude and drops the sign of a value that rounds to 0", () => {
    expect(fmtCzk("0.5")).toBe("1 Kč");
    expect(fmtCzk("2.5")).toBe("3 Kč");
    expect(fmtCzk("0.49999")).toBe("0 Kč");
    expect(fmtCzk("-0.5")).toBe("−1 Kč");
    expect(fmtCzk("-1.5")).toBe("−2 Kč");
    expect(fmtCzk("-0.4")).toBe("0 Kč");
    expect(fmtCzk("-0.4", { parens: true })).toBe("0 Kč");
    expect(fmtCzk("1234567.5")).toBe("1 234 568 Kč");
  });

  it("negatives: minus by default; accounting parentheses only on request", () => {
    expect(fmtCzk("-57334")).toBe("−57 334 Kč");
    expect(fmtCzk("-57334", { parens: true })).toBe("(57 334 Kč)");
  });

  it("M Kč: one decimal, half-up at 1,05 M", () => {
    expect(fmtCzkM("1049999")).toBe("1,0 M Kč");
    expect(fmtCzkM("1050000")).toBe("1,1 M Kč");
    expect(fmtCzkM("-1050000")).toBe("−1,1 M Kč");
    expect(fmtCzkM("999999999")).toBe("1 000,0 M Kč");
  });

  it("percent: one decimal, half-up at 0,05 %", () => {
    expect(fmtPct("0.00049")).toBe("0,0 %");
    expect(fmtPct("0.0005")).toBe("0,1 %");
    expect(fmtPct("-0.0005")).toBe("−0,1 %");
  });

  it("multiple: two decimals, half-up", () => {
    expect(fmtMultiple("0.004999")).toBe("0,00x");
    expect(fmtMultiple("0.005")).toBe("0,01x");
    expect(fmtMultiple("2.84522")).toBe("2,85x");
    expect(fmtMultiple("-0.5")).toBe("−0,50x");
  });

  // UX-060 (DR-110): the sign follows the rounded value, like fmtCzk.
  it("a small negative that rounds to zero shows no minus", () => {
    expect(fmtCzkM("-49999")).toBe("0,0 M Kč");
    expect(fmtPct("-0.00049")).toBe("0,0 %");
    expect(fmtMultiple("-0.004")).toBe("0,00x");
    expect(fmtCzkM("-50000")).toBe("−0,1 M Kč");
    expect(fmtPct("-0.0005")).toBe("−0,1 %");
  });

  // UX-061 (D-35, DR-108): DSCR above 99 displays as ">99,00x"; plain multiples are
  // not capped.
  it("caps the DSCR display at 99×", () => {
    expect(fmtDscr("99")).toBe("99,00x");
    expect(fmtDscr("99.995")).toBe(">99,00x");
    expect(fmtDscr("150")).toBe(">99,00x");
    expect(fmtDscr("0.9113")).toBe("0,91x");
    expect(fmtMultiple("150")).toBe("150,00x");
  });

  it("fmtDate pads day and month and handles a leap day", () => {
    expect(fmtDate(utc(2026, 1, 5))).toBe("05.01.2026");
    expect(fmtDate(utc(2024, 2, 29))).toBe("29.02.2024");
    expect(fmtDate(utc(2026, 12, 31))).toBe("31.12.2026");
  });

  // #263 item 5, ADR 0178: the year has four digits, as dd.mm.yyyy says.
  it("fmtDate pads a year below 1000 to four digits", () => {
    const year = (y: number) => {
      const d = new Date(0);
      d.setUTCFullYear(y, 0, 1);
      return d;
    };
    expect(fmtDate(year(850))).toBe("01.01.0850");
    expect(fmtDate(year(100))).toBe("01.01.0100");
    expect(fmtDate(year(1850))).toBe("01.01.1850");
  });
});

describe("roundCzk", () => {
  it("rounds half up to whole CZK", () => {
    expect(roundCzk(1932832.126).toNumber()).toBe(1932832);
    expect(roundCzk(0.5).toNumber()).toBe(1);
  });
});

// ADR 0180 §2: a stored number as written — grouped, comma decimal, every decimal kept.
describe("fmtNumber", () => {
  it("keeps every decimal and groups thousands", () => {
    expect(fmtNumber(10000.4)).toBe("10 000,4");
    expect(fmtNumber(0.4)).toBe("0,4");
    expect(fmtNumber(50.25)).toBe("50,25");
    expect(fmtNumber(60)).toBe("60");
    expect(fmtNumber(0)).toBe("0");
  });
  it("signs a negative with a real minus", () => {
    expect(fmtNumber(-1.5)).toBe("−1,5");
    expect(fmtNumber(-0)).toBe("0");
  });
  it("writes tiny and huge values out in full", () => {
    expect(fmtNumber(1e-7)).toBe("0,0000001");
    expect(fmtNumber(1e21)).toBe("1 000 000 000 000 000 000 000");
  });
  it("prints a value that is not finite instead of throwing", () => {
    expect(fmtNumber(Infinity)).toBe("Infinity");
    expect(fmtNumber(NaN)).toBe("NaN");
  });
});

// Edge values: a negative zero, values that round to zero, half-way rounding, huge and
// tiny values, through every formatter and number conversion (CLAUDE.md §5). Each table
// row is one value and what each function makes of it.
// prettier-ignore
const EDGE_TEXTS: string[][] = [
  // value, fmtCzk, parens, no suffix, 2 dp, 2 dp parens, fmtNumber, fmtCzkM, fmtCzkM 2 dp, fmtPct, fmtPct 2 dp, fmtPp, fmtMultiple, fmtDscr, fmtSigned Kč, fmtSigned %
  ["0", "0 Kč", "0 Kč", "0", "0,00 Kč", "0,00 Kč", "0", "0,0 M Kč", "0,00 M Kč", "0,0 %", "0,00 %", "0,0", "0,00x", "0,00x", "0 Kč", "0,0 %"],
  ["-0", "0 Kč", "0 Kč", "0", "0,00 Kč", "0,00 Kč", "0", "0,0 M Kč", "0,00 M Kč", "0,0 %", "0,00 %", "0,0", "0,00x", "0,00x", "0 Kč", "0,0 %"],
  ["0.0004", "0 Kč", "0 Kč", "0", "0,00 Kč", "0,00 Kč", "0,0004", "0,0 M Kč", "0,00 M Kč", "0,0 %", "0,04 %", "0,0", "0,00x", "0,00x", "0 Kč", "0,0 %"],
  ["-0.0004", "0 Kč", "0 Kč", "0", "0,00 Kč", "0,00 Kč", "−0,0004", "0,0 M Kč", "0,00 M Kč", "0,0 %", "−0,04 %", "0,0", "0,00x", "0,00x", "0 Kč", "0,0 %"],
  ["0.5", "1 Kč", "1 Kč", "1", "0,50 Kč", "0,50 Kč", "0,5", "0,0 M Kč", "0,00 M Kč", "50,0 %", "50,00 %", "50,0", "0,50x", "0,50x", "+1 Kč", "+50,0 %"],
  ["-0.5", "−1 Kč", "(1 Kč)", "−1", "−0,50 Kč", "(0,50 Kč)", "−0,5", "0,0 M Kč", "0,00 M Kč", "−50,0 %", "−50,00 %", "−50,0", "−0,50x", "−0,50x", "−1 Kč", "−50,0 %"],
  ["1.5", "2 Kč", "2 Kč", "2", "1,50 Kč", "1,50 Kč", "1,5", "0,0 M Kč", "0,00 M Kč", "150,0 %", "150,00 %", "150,0", "1,50x", "1,50x", "+2 Kč", "+150,0 %"],
  ["-1.5", "−2 Kč", "(2 Kč)", "−2", "−1,50 Kč", "(1,50 Kč)", "−1,5", "0,0 M Kč", "0,00 M Kč", "−150,0 %", "−150,00 %", "−150,0", "−1,50x", "−1,50x", "−2 Kč", "−150,0 %"],
  ["2.5", "3 Kč", "3 Kč", "3", "2,50 Kč", "2,50 Kč", "2,5", "0,0 M Kč", "0,00 M Kč", "250,0 %", "250,00 %", "250,0", "2,50x", "2,50x", "+3 Kč", "+250,0 %"],
  ["0.04999", "0 Kč", "0 Kč", "0", "0,05 Kč", "0,05 Kč", "0,04999", "0,0 M Kč", "0,00 M Kč", "5,0 %", "5,00 %", "5,0", "0,05x", "0,05x", "0 Kč", "+5,0 %"],
  ["0.05", "0 Kč", "0 Kč", "0", "0,05 Kč", "0,05 Kč", "0,05", "0,0 M Kč", "0,00 M Kč", "5,0 %", "5,00 %", "5,0", "0,05x", "0,05x", "0 Kč", "+5,0 %"],
  ["-0.05", "0 Kč", "0 Kč", "0", "−0,05 Kč", "(0,05 Kč)", "−0,05", "0,0 M Kč", "0,00 M Kč", "−5,0 %", "−5,00 %", "−5,0", "−0,05x", "−0,05x", "0 Kč", "−5,0 %"],
  ["999.95", "1 000 Kč", "1 000 Kč", "1 000", "999,95 Kč", "999,95 Kč", "999,95", "0,0 M Kč", "0,00 M Kč", "99 995,0 %", "99 995,00 %", "99 995,0", "999,95x", ">99,00x", "+1 000 Kč", "+99 995,0 %"],
  ["-999.95", "−1 000 Kč", "(1 000 Kč)", "−1 000", "−999,95 Kč", "(999,95 Kč)", "−999,95", "0,0 M Kč", "0,00 M Kč", "−99 995,0 %", "−99 995,00 %", "−99 995,0", "−999,95x", "−999,95x", "−1 000 Kč", "−99 995,0 %"],
  ["1234567.891", "1 234 568 Kč", "1 234 568 Kč", "1 234 568", "1 234 567,89 Kč", "1 234 567,89 Kč", "1 234 567,891", "1,2 M Kč", "1,23 M Kč", "123 456 789,1 %", "123 456 789,10 %", "123 456 789,1", "1 234 567,89x", ">99,00x", "+1 234 568 Kč", "+123 456 789,1 %"],
  ["-1234567.891", "−1 234 568 Kč", "(1 234 568 Kč)", "−1 234 568", "−1 234 567,89 Kč", "(1 234 567,89 Kč)", "−1 234 567,891", "−1,2 M Kč", "−1,23 M Kč", "−123 456 789,1 %", "−123 456 789,10 %", "−123 456 789,1", "−1 234 567,89x", "−1 234 567,89x", "−1 234 568 Kč", "−123 456 789,1 %"],
  ["28730000", "28 730 000 Kč", "28 730 000 Kč", "28 730 000", "28 730 000,00 Kč", "28 730 000,00 Kč", "28 730 000", "28,7 M Kč", "28,73 M Kč", "2 873 000 000,0 %", "2 873 000 000,00 %", "2 873 000 000,0", "28 730 000,00x", ">99,00x", "+28 730 000 Kč", "+2 873 000 000,0 %"],
  ["-28730000", "−28 730 000 Kč", "(28 730 000 Kč)", "−28 730 000", "−28 730 000,00 Kč", "(28 730 000,00 Kč)", "−28 730 000", "−28,7 M Kč", "−28,73 M Kč", "−2 873 000 000,0 %", "−2 873 000 000,00 %", "−2 873 000 000,0", "−28 730 000,00x", "−28 730 000,00x", "−28 730 000 Kč", "−2 873 000 000,0 %"],
  ["99.995", "100 Kč", "100 Kč", "100", "100,00 Kč", "100,00 Kč", "99,995", "0,0 M Kč", "0,00 M Kč", "9 999,5 %", "9 999,50 %", "9 999,5", "100,00x", ">99,00x", "+100 Kč", "+9 999,5 %"],
  ["100.005", "100 Kč", "100 Kč", "100", "100,01 Kč", "100,01 Kč", "100,005", "0,0 M Kč", "0,00 M Kč", "10 000,5 %", "10 000,50 %", "10 000,5", "100,01x", ">99,00x", "+100 Kč", "+10 000,5 %"],
  ["123456789012345678.5", "123 456 789 012 345 679 Kč", "123 456 789 012 345 679 Kč", "123 456 789 012 345 679", "123 456 789 012 345 678,50 Kč", "123 456 789 012 345 678,50 Kč", "123 456 789 012 345 678,5", "123 456 789 012,3 M Kč", "123 456 789 012,35 M Kč", "12 345 678 901 234 567 850,0 %", "12 345 678 901 234 567 850,00 %", "12 345 678 901 234 567 850,0", "123 456 789 012 345 678,50x", ">99,00x", "+123 456 789 012 345 679 Kč", "+12 345 678 901 234 567 850,0 %"],
  ["-123456789012345678.5", "−123 456 789 012 345 679 Kč", "(123 456 789 012 345 679 Kč)", "−123 456 789 012 345 679", "−123 456 789 012 345 678,50 Kč", "(123 456 789 012 345 678,50 Kč)", "−123 456 789 012 345 678,5", "−123 456 789 012,3 M Kč", "−123 456 789 012,35 M Kč", "−12 345 678 901 234 567 850,0 %", "−12 345 678 901 234 567 850,00 %", "−12 345 678 901 234 567 850,0", "−123 456 789 012 345 678,50x", "−123 456 789 012 345 678,50x", "−123 456 789 012 345 679 Kč", "−12 345 678 901 234 567 850,0 %"],
  ["1e21", "1 000 000 000 000 000 000 000 Kč", "1 000 000 000 000 000 000 000 Kč", "1 000 000 000 000 000 000 000", "1 000 000 000 000 000 000 000,00 Kč", "1 000 000 000 000 000 000 000,00 Kč", "1 000 000 000 000 000 000 000", "1 000 000 000 000 000,0 M Kč", "1 000 000 000 000 000,00 M Kč", "100 000 000 000 000 000 000 000,0 %", "100 000 000 000 000 000 000 000,00 %", "100 000 000 000 000 000 000 000,0", "1 000 000 000 000 000 000 000,00x", ">99,00x", "+1 000 000 000 000 000 000 000 Kč", "+100 000 000 000 000 000 000 000,0 %"],
  ["-1e21", "−1 000 000 000 000 000 000 000 Kč", "(1 000 000 000 000 000 000 000 Kč)", "−1 000 000 000 000 000 000 000", "−1 000 000 000 000 000 000 000,00 Kč", "(1 000 000 000 000 000 000 000,00 Kč)", "−1 000 000 000 000 000 000 000", "−1 000 000 000 000 000,0 M Kč", "−1 000 000 000 000 000,00 M Kč", "−100 000 000 000 000 000 000 000,0 %", "−100 000 000 000 000 000 000 000,00 %", "−100 000 000 000 000 000 000 000,0", "−1 000 000 000 000 000 000 000,00x", "−1 000 000 000 000 000 000 000,00x", "−1 000 000 000 000 000 000 000 Kč", "−100 000 000 000 000 000 000 000,0 %"],
  ["1e-12", "0 Kč", "0 Kč", "0", "0,00 Kč", "0,00 Kč", "0,000000000001", "0,0 M Kč", "0,00 M Kč", "0,0 %", "0,00 %", "0,0", "0,00x", "0,00x", "0 Kč", "0,0 %"],
  ["0.3312", "0 Kč", "0 Kč", "0", "0,33 Kč", "0,33 Kč", "0,3312", "0,0 M Kč", "0,00 M Kč", "33,1 %", "33,12 %", "33,1", "0,33x", "0,33x", "0 Kč", "+33,1 %"],
  ["0.33125", "0 Kč", "0 Kč", "0", "0,33 Kč", "0,33 Kč", "0,33125", "0,0 M Kč", "0,00 M Kč", "33,1 %", "33,13 %", "33,1", "0,33x", "0,33x", "0 Kč", "+33,1 %"],
];

// prettier-ignore
const AXIS_RANGES: [number[], string, string][] = [
  // values, unit, unit with the local thousands label (each divisor/dp/label/short label)
  [[], "1000000/0/M Kč/M", "1000000/0/M Kč/M"],
  [[0], "1000000/0/M Kč/M", "1000000/0/M Kč/M"],
  [[999], "1/0/Kč/", "1/0/Kč/"],
  [[1_000], "1000/1/tis. Kč/tis.", "1000/1/тыс. Kč/тыс."],
  [[9_999], "1000/1/tis. Kč/tis.", "1000/1/тыс. Kč/тыс."],
  [[10_000], "1000/0/tis. Kč/tis.", "1000/0/тыс. Kč/тыс."],
  [[999_999], "1000/0/tis. Kč/tis.", "1000/0/тыс. Kč/тыс."],
  [[1_000_000], "1000000/1/M Kč/M", "1000000/1/M Kč/M"],
  [[9_999_999], "1000000/1/M Kč/M", "1000000/1/M Kč/M"],
  [[10_000_000], "1000000/0/M Kč/M", "1000000/0/M Kč/M"],
  [[-25_000_000, 3], "1000000/0/M Kč/M", "1000000/0/M Kč/M"],
  [[Number.NaN, 5_000], "1000/1/tis. Kč/tis.", "1000/1/тыс. Kč/тыс."],
  [[Number.POSITIVE_INFINITY], "1000000/0/M Kč/M", "1000000/0/M Kč/M"],
];

// prettier-ignore
const AXIS_TICKS: string[][] = [
  // value, then per unit (divisor/dp): fmtCzkAxisValue, fmtCzkAxisTick — 1000000/0 value, tick, 1/0 value, tick, 1000/1 value, tick, 1000/0 value, tick, 1000000/1 value, tick
  // A zero tick reads "0" in every unit, with no decimals and no suffix (ADR 0280 §3); a
  // value that only rounds to zero (0.0004) keeps its unit's form.
  ["0", "0", "0", "0", "0", "0,0", "0", "0", "0", "0,0", "0"],
  ["-0", "0", "0", "0", "0", "0,0", "0", "0", "0", "0,0", "0"],
  ["0.0004", "0", "0\u00a0M", "0", "0", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["-0.0004", "0", "0\u00a0M", "0", "0", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["0.5", "0", "0\u00a0M", "1", "1", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["-0.5", "0", "0\u00a0M", "−1", "−1", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["1.5", "0", "0\u00a0M", "2", "2", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["-1.5", "0", "0\u00a0M", "−2", "−2", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["2.5", "0", "0\u00a0M", "3", "3", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["0.04999", "0", "0\u00a0M", "0", "0", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["0.05", "0", "0\u00a0M", "0", "0", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["-0.05", "0", "0\u00a0M", "0", "0", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["999.95", "0", "0\u00a0M", "1 000", "1\u00a0000", "1,0", "1,0\u00a0tis.", "1", "1\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["-999.95", "0", "0\u00a0M", "−1 000", "−1\u00a0000", "−1,0", "−1,0\u00a0tis.", "−1", "−1\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["1234567.891", "1", "1\u00a0M", "1 234 568", "1\u00a0234\u00a0568", "1 234,6", "1\u00a0234,6\u00a0tis.", "1 235", "1\u00a0235\u00a0tis.", "1,2", "1,2\u00a0M"],
  ["-1234567.891", "−1", "−1\u00a0M", "−1 234 568", "−1\u00a0234\u00a0568", "−1 234,6", "−1\u00a0234,6\u00a0tis.", "−1 235", "−1\u00a0235\u00a0tis.", "−1,2", "−1,2\u00a0M"],
  ["28730000", "29", "29\u00a0M", "28 730 000", "28\u00a0730\u00a0000", "28 730,0", "28\u00a0730,0\u00a0tis.", "28 730", "28\u00a0730\u00a0tis.", "28,7", "28,7\u00a0M"],
  ["-28730000", "−29", "−29\u00a0M", "−28 730 000", "−28\u00a0730\u00a0000", "−28 730,0", "−28\u00a0730,0\u00a0tis.", "−28 730", "−28\u00a0730\u00a0tis.", "−28,7", "−28,7\u00a0M"],
  ["99.995", "0", "0\u00a0M", "100", "100", "0,1", "0,1\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["100.005", "0", "0\u00a0M", "100", "100", "0,1", "0,1\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["123456789012345678.5", "123 456 789 012", "123\u00a0456\u00a0789\u00a0012\u00a0M", "123 456 789 012 345 679", "123\u00a0456\u00a0789\u00a0012\u00a0345\u00a0679", "123 456 789 012 345,7", "123\u00a0456\u00a0789\u00a0012\u00a0345,7\u00a0tis.", "123 456 789 012 346", "123\u00a0456\u00a0789\u00a0012\u00a0346\u00a0tis.", "123 456 789 012,3", "123\u00a0456\u00a0789\u00a0012,3\u00a0M"],
  ["-123456789012345678.5", "−123 456 789 012", "−123\u00a0456\u00a0789\u00a0012\u00a0M", "−123 456 789 012 345 679", "−123\u00a0456\u00a0789\u00a0012\u00a0345\u00a0679", "−123 456 789 012 345,7", "−123\u00a0456\u00a0789\u00a0012\u00a0345,7\u00a0tis.", "−123 456 789 012 346", "−123\u00a0456\u00a0789\u00a0012\u00a0346\u00a0tis.", "−123 456 789 012,3", "−123\u00a0456\u00a0789\u00a0012,3\u00a0M"],
  ["1e21", "1 000 000 000 000 000", "1\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0M", "1 000 000 000 000 000 000 000", "1\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000", "1 000 000 000 000 000 000,0", "1\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000,0\u00a0tis.", "1 000 000 000 000 000 000", "1\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0tis.", "1 000 000 000 000 000,0", "1\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000,0\u00a0M"],
  ["-1e21", "−1 000 000 000 000 000", "−1\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0M", "−1 000 000 000 000 000 000 000", "−1\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000", "−1 000 000 000 000 000 000,0", "−1\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000,0\u00a0tis.", "−1 000 000 000 000 000 000", "−1\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000\u00a0tis.", "−1 000 000 000 000 000,0", "−1\u00a0000\u00a0000\u00a0000\u00a0000\u00a0000,0\u00a0M"],
  ["1e-12", "0", "0\u00a0M", "0", "0", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["0.3312", "0", "0\u00a0M", "0", "0", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
  ["0.33125", "0", "0\u00a0M", "0", "0", "0,0", "0,0\u00a0tis.", "0", "0\u00a0tis.", "0,0", "0,0\u00a0M"],
];

// prettier-ignore
const EDGE_NUMBERS: string[][] = [
  // value, toNumber, cellMoney, cellPct, cellPct 2 dp, cellMultiple, cellMultiple 1 dp
  ["0", "0", "0", "0", "0", "0", "0"],
  ["-0", "0", "0", "0", "0", "0", "0"],
  ["0.0004", "0.0004", "0", "0", "0.0004", "0", "0"],
  ["-0.0004", "-0.0004", "0", "0", "-0.0004", "0", "0"],
  ["0.5", "0.5", "1", "0.5", "0.5", "0.5", "0.5"],
  ["-0.5", "-0.5", "-1", "-0.5", "-0.5", "-0.5", "-0.5"],
  ["1.5", "1.5", "2", "1.5", "1.5", "1.5", "1.5"],
  ["-1.5", "-1.5", "-2", "-1.5", "-1.5", "-1.5", "-1.5"],
  ["2.5", "2.5", "3", "2.5", "2.5", "2.5", "2.5"],
  ["0.04999", "0.04999", "0", "0.05", "0.05", "0.05", "0"],
  ["0.05", "0.05", "0", "0.05", "0.05", "0.05", "0.1"],
  ["-0.05", "-0.05", "0", "-0.05", "-0.05", "-0.05", "-0.1"],
  ["999.95", "999.95", "1000", "999.95", "999.95", "999.95", "1000"],
  ["-999.95", "-999.95", "-1000", "-999.95", "-999.95", "-999.95", "-1000"],
  ["1234567.891", "1234567.891", "1234568", "1234567.891", "1234567.891", "1234567.89", "1234567.9"],
  ["-1234567.891", "-1234567.891", "-1234568", "-1234567.891", "-1234567.891", "-1234567.89", "-1234567.9"],
  ["28730000", "28730000", "28730000", "28730000", "28730000", "28730000", "28730000"],
  ["-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000"],
  ["99.995", "99.995", "100", "99.995", "99.995", "100", "100"],
  ["100.005", "100.005", "100", "100.005", "100.005", "100.01", "100"],
  ["123456789012345678.5", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680"],
  ["-123456789012345678.5", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680"],
  ["1e21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21"],
  ["-1e21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21"],
  ["1e-12", "1e-12", "0", "0", "0", "0", "0"],
  ["0.3312", "0.3312", "0", "0.331", "0.3312", "0.33", "0.3"],
  ["0.33125", "0.33125", "0", "0.331", "0.3313", "0.33", "0.3"],
];

// prettier-ignore
const EDGE_CELLS: string[][] = [
  // value, then per kind (money, percent, rate, multiple, int, date, text): from a Decimal, from a number
  ["0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0"],
  ["-0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0", "0"],
  ["0.0004", "0", "0", "0", "0", "0.0004", "0.0004", "0", "0", "0.0004", "0.0004", "0.0004", "0.0004", "0.0004", "0.0004"],
  ["-0.0004", "0", "0", "0", "0", "-0.0004", "-0.0004", "0", "0", "-0.0004", "-0.0004", "-0.0004", "-0.0004", "-0.0004", "-0.0004"],
  ["0.5", "1", "1", "0.5", "0.5", "0.5", "0.5", "0.5", "0.5", "0.5", "0.5", "0.5", "0.5", "0.5", "0.5"],
  ["-0.5", "-1", "-1", "-0.5", "-0.5", "-0.5", "-0.5", "-0.5", "-0.5", "-0.5", "-0.5", "-0.5", "-0.5", "-0.5", "-0.5"],
  ["1.5", "2", "2", "1.5", "1.5", "1.5", "1.5", "1.5", "1.5", "1.5", "1.5", "1.5", "1.5", "1.5", "1.5"],
  ["-1.5", "-2", "-2", "-1.5", "-1.5", "-1.5", "-1.5", "-1.5", "-1.5", "-1.5", "-1.5", "-1.5", "-1.5", "-1.5", "-1.5"],
  ["2.5", "3", "3", "2.5", "2.5", "2.5", "2.5", "2.5", "2.5", "2.5", "2.5", "2.5", "2.5", "2.5", "2.5"],
  ["0.04999", "0", "0", "0.05", "0.05", "0.05", "0.05", "0.05", "0.05", "0.04999", "0.04999", "0.04999", "0.04999", "0.04999", "0.04999"],
  ["0.05", "0", "0", "0.05", "0.05", "0.05", "0.05", "0.05", "0.05", "0.05", "0.05", "0.05", "0.05", "0.05", "0.05"],
  ["-0.05", "0", "0", "-0.05", "-0.05", "-0.05", "-0.05", "-0.05", "-0.05", "-0.05", "-0.05", "-0.05", "-0.05", "-0.05", "-0.05"],
  ["999.95", "1000", "1000", "999.95", "999.95", "999.95", "999.95", "999.95", "999.95", "999.95", "999.95", "999.95", "999.95", "999.95", "999.95"],
  ["-999.95", "-1000", "-1000", "-999.95", "-999.95", "-999.95", "-999.95", "-999.95", "-999.95", "-999.95", "-999.95", "-999.95", "-999.95", "-999.95", "-999.95"],
  ["1234567.891", "1234568", "1234568", "1234567.891", "1234567.891", "1234567.891", "1234567.891", "1234567.89", "1234567.89", "1234567.891", "1234567.891", "1234567.891", "1234567.891", "1234567.891", "1234567.891"],
  ["-1234567.891", "-1234568", "-1234568", "-1234567.891", "-1234567.891", "-1234567.891", "-1234567.891", "-1234567.89", "-1234567.89", "-1234567.891", "-1234567.891", "-1234567.891", "-1234567.891", "-1234567.891", "-1234567.891"],
  ["28730000", "28730000", "28730000", "28730000", "28730000", "28730000", "28730000", "28730000", "28730000", "28730000", "28730000", "28730000", "28730000", "28730000", "28730000"],
  ["-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000", "-28730000"],
  ["99.995", "100", "100", "99.995", "99.995", "99.995", "99.995", "100", "100", "99.995", "99.995", "99.995", "99.995", "99.995", "99.995"],
  ["100.005", "100", "100", "100.005", "100.005", "100.005", "100.005", "100.01", "100.01", "100.005", "100.005", "100.005", "100.005", "100.005", "100.005"],
  ["123456789012345678.5", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345680", "123456789012345678.5", "123456789012345680"],
  ["-123456789012345678.5", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345680", "-123456789012345678.5", "-123456789012345680"],
  ["1e21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21", "1e+21"],
  ["-1e21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21", "-1e+21"],
  ["1e-12", "0", "0", "0", "0", "0", "0", "0", "0", "1e-12", "1e-12", "1e-12", "1e-12", "1e-12", "1e-12"],
  ["0.3312", "0", "0", "0.331", "0.331", "0.3312", "0.3312", "0.33", "0.33", "0.3312", "0.3312", "0.3312", "0.3312", "0.3312", "0.3312"],
  ["0.33125", "0", "0", "0.331", "0.331", "0.3313", "0.3313", "0.33", "0.33", "0.33125", "0.33125", "0.33125", "0.33125", "0.33125", "0.33125"],
];

/** A unit as one string, to compare in a table row. */
const unitText = (u: CzkAxisUnit) =>
  `${u.divisor}/${u.dp}/${u.label}/${u.shortLabel}`;

/** One range per AXIS_TICKS unit, in its column order. */
const TICK_UNITS = [[10_000_000], [999], [1_000], [10_000], [1_000_000]].map(
  (values) => pickCzkAxisUnit(values),
);

describe("the formatters on edge values", () => {
  it("each value through every formatter", () => {
    for (const [v, ...expected] of EDGE_TEXTS)
      expect(
        [
          fmtCzk(v!),
          fmtCzk(v!, { parens: true }),
          fmtCzk(v!, { suffix: false }),
          fmtCzk(v!, { decimals: 2 }),
          fmtCzk(v!, { decimals: 2, parens: true }),
          fmtNumber(v!),
          fmtCzkM(v!),
          fmtCzkM(v!, 2),
          fmtPct(v!),
          fmtPct(v!, 2),
          fmtPp(v!),
          fmtMultiple(v!),
          fmtDscr(v!),
          fmtSigned(v!, (d) => fmtCzk(d)),
          fmtSigned(v!, (d) => fmtPct(d)),
        ],
        v,
      ).toEqual(expected);
  });

  it("the axis unit each range picks", () => {
    for (const [values, unit, local] of AXIS_RANGES) {
      expect(unitText(pickCzkAxisUnit(values)), String(values)).toBe(unit);
      expect(unitText(pickCzkAxisUnit(values, "тыс.")), String(values)).toBe(
        local,
      );
    }
  });

  it("each value as an axis label and tick in each unit", () => {
    expect(TICK_UNITS.map((u) => `${u.divisor}/${u.dp}`)).toEqual([
      "1000000/0",
      "1/0",
      "1000/1",
      "1000/0",
      "1000000/1",
    ]);
    for (const [v, ...expected] of AXIS_TICKS)
      expect(
        TICK_UNITS.flatMap((u) => [
          fmtCzkAxisValue(v!, u),
          fmtCzkAxisTick(v!, u),
        ]),
        v,
      ).toEqual(expected);
  });
});

describe("the number conversions on edge values", () => {
  it("toNumber and the spreadsheet cells", () => {
    for (const [v, ...expected] of EDGE_NUMBERS)
      expect(
        [
          toNumber(v!),
          cellMoney(v!),
          cellPct(v!),
          cellPct(v!, 2),
          cellMultiple(v!),
          cellMultiple(v!, 1),
        ].map(String),
        v,
      ).toEqual(expected);
  });

  it("an exported cell of every kind, from a Decimal and from a number", () => {
    const kinds: CellKind[] = [
      "money",
      "percent",
      "rate",
      "multiple",
      "int",
      "date",
      "text",
    ];
    for (const [v, ...expected] of EDGE_CELLS)
      expect(
        kinds.flatMap((k) => [
          String(cellValue(k, D(v!))),
          String(cellValue(k, Number(v!))),
        ]),
        v,
      ).toEqual(expected);
  });
});
