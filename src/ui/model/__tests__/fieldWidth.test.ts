// ADR 0281 item 4: the width cap by field kind.
import { describe, it, expect } from "vitest";
import { fieldWidth } from "../fieldWidth";

describe("fieldWidth (ADR 0281 item 4)", () => {
  it("caps money, short numbers and dates; a text field has no cap", () => {
    expect(fieldWidth("money")).toBe("money");
    expect(fieldWidth("pct")).toBe("short");
    expect(fieldWidth("int")).toBe("short");
    expect(fieldWidth("size")).toBe("short");
    expect(fieldWidth("date")).toBe("date");
    expect(fieldWidth(undefined)).toBeUndefined();
  });
});
