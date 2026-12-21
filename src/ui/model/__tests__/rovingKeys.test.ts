// ADR 0291: the arrow keys of a radio group move the choice and wrap; Home and End go
// to the ends; any other key leaves it alone. A tab strip (ADR 0157, 0221) shares the
// rule with Left and Right only.
import { describe, it, expect } from "vitest";
import { radioKeyTarget, tabKeyTarget } from "../rovingKeys";

describe("radioKeyTarget (ADR 0291)", () => {
  it("Right and Down move forward, wrapping from the last to the first", () => {
    for (const key of ["ArrowRight", "ArrowDown"]) {
      expect(radioKeyTarget(key, 0, 3)).toBe(1);
      expect(radioKeyTarget(key, 1, 3)).toBe(2);
      expect(radioKeyTarget(key, 2, 3)).toBe(0);
    }
  });

  it("Left and Up move back, wrapping from the first to the last", () => {
    for (const key of ["ArrowLeft", "ArrowUp"]) {
      expect(radioKeyTarget(key, 2, 3)).toBe(1);
      expect(radioKeyTarget(key, 1, 3)).toBe(0);
      expect(radioKeyTarget(key, 0, 3)).toBe(2);
    }
  });

  it("Home and End go to the first and last option", () => {
    expect(radioKeyTarget("Home", 2, 3)).toBe(0);
    expect(radioKeyTarget("End", 0, 3)).toBe(2);
  });

  it("two options toggle on either arrow", () => {
    expect(radioKeyTarget("ArrowRight", 1, 2)).toBe(0);
    expect(radioKeyTarget("ArrowLeft", 0, 2)).toBe(1);
  });

  it("any other key is not the group's", () => {
    for (const key of ["Tab", "Enter", " ", "a", "PageDown"])
      expect(radioKeyTarget(key, 1, 3)).toBeNull();
  });
});

describe("tabKeyTarget (ADR 0157, 0221)", () => {
  it("Left and Right move and wrap; Home and End go to the ends", () => {
    expect(tabKeyTarget("ArrowRight", 2, 3)).toBe(0);
    expect(tabKeyTarget("ArrowLeft", 0, 3)).toBe(2);
    expect(tabKeyTarget("ArrowRight", 0, 3)).toBe(1);
    expect(tabKeyTarget("Home", 2, 3)).toBe(0);
    expect(tabKeyTarget("End", 0, 3)).toBe(2);
  });

  it("Up and Down are not a horizontal strip's", () => {
    for (const key of ["ArrowUp", "ArrowDown", "Enter", " "])
      expect(tabKeyTarget(key, 1, 3)).toBeNull();
  });
});
