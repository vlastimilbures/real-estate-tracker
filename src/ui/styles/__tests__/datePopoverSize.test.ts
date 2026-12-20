// ADR 0284 item 2: a compact calendar. The day cell is 34 px and the day button 32 px, so
// the popover is about 260 px wide. react-day-picker sizes the button with its own
// `--rdp-day_button-*` variables (42 px by default), which kept the cells at 44 px.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

const css = readFileSync(
  join(__dirname, "..", "..", "components", "forms.css"),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");

/** Declarations of the one rule with exactly this selector. */
function decls(selector: string): string[] {
  const found = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
    (m) => m[1]!.trim().replace(/\s+/g, " ") === selector,
  );
  expect(found).toHaveLength(1);
  return found[0]![2]!
    .split(";")
    .map((d) => d.trim().replace(/\s*:\s*/, ": "))
    .filter(Boolean);
}

describe("date popover size (ADR 0284)", () => {
  it("sets 34 px day cells and 32 px day buttons", () => {
    expect(decls(".date-popover .rdp-root")).toEqual(
      expect.arrayContaining([
        "--rdp-day-width: 34px",
        "--rdp-day-height: 34px",
        "--rdp-day_button-width: 32px",
        "--rdp-day_button-height: 32px",
      ]),
    );
  });
});
