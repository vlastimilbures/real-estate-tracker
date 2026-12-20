// ADR 0282 item 7: with Base alone the key figures are a compact table, at most 560 px,
// but only where their panel is wide enough (from 720 px of the table's wrap); in a
// narrower panel (the minimum window) the table keeps the full width.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

const css = readFileSync(
  join(__dirname, "..", "scenarios.css"),
  "utf8",
).replace(/\/\*[\s\S]*?\*\//g, "");
const squash = (s: string) => s.replace(/\s+/g, " ").trim();

describe("the Base-only key figures (ADR 0282 item 7)", () => {
  it("makes the table's wrap the container", () => {
    expect(squash(css)).toContain(
      ".compare-wrap { container-type: inline-size; }",
    );
  });

  it("is compact only from 720 px of container width", () => {
    expect(squash(css)).toContain(
      "@container (min-width: 720px) { table.data.compare-table.base-only { width: min(100%, 560px); } }",
    );
  });

  it("sets no width on the Base-only table outside that query", () => {
    const outside = css.replace(/@container[^{]*\{[^{}]*\{[^{}]*\}\s*\}/g, "");
    expect(outside).not.toMatch(/\.base-only\s*\{/);
  });
});
