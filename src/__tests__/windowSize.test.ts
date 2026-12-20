// ADR 0288 §3: the app opens at the 1280 × 800 the screens are designed and captured at;
// the minimum window stays 900 × 600.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

const conf = JSON.parse(
  readFileSync(
    join(__dirname, "..", "..", "src-tauri/tauri.conf.json"),
    "utf8",
  ),
) as {
  app: {
    windows: {
      width: number;
      height: number;
      minWidth: number;
      minHeight: number;
    }[];
  };
};

describe("the app window (ADR 0288 §3)", () => {
  it("opens at 1280 × 800 and shrinks to 900 × 600", () => {
    expect(conf.app.windows).toHaveLength(1);
    const { width, height, minWidth, minHeight } = conf.app.windows[0];
    expect({ width, height, minWidth, minHeight }).toEqual({
      width: 1280,
      height: 800,
      minWidth: 900,
      minHeight: 600,
    });
  });
});
