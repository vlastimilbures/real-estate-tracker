// ADR 0292: the type scale has seven steps named by role, the spacing scale is the 4 px
// steps plus two named half steps, and secondary text has one ink. Every stylesheet
// under src reads only those tokens (docs/design/ui-system.md).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

// Every stylesheet under src, in a fixed order, comments stripped (as contrast.test.ts).
function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => {
      const p = join(dir, e.name);
      if (e.isDirectory()) return cssFiles(p);
      return e.name.endsWith(".css") ? [p] : [];
    })
    .sort();
}
const files = cssFiles(join(__dirname, "..", "..", ".."));
const sheets = files.map((f) => ({
  file: f,
  css: readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""),
}));
const tokens = sheets.find((s) => s.file.endsWith("tokens.css"))!.css;

/** The custom properties a token block declares, in order, with their values. */
function declared(pattern: RegExp): [string, string][] {
  return [...tokens.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)]
    .filter((m) => pattern.test(m[1]!))
    .map((m) => [m[1]!, m[2]!.trim()]);
}

/** Every mention of a token matching `pattern` in any stylesheet, as `file: token`. */
function mentions(pattern: RegExp): string[] {
  return sheets.flatMap(({ file, css }) =>
    [...css.matchAll(new RegExp(pattern.source, "g"))].map(
      (m) => `${file}: ${m[0]}`,
    ),
  );
}

const TYPE_SCALE: [string, string][] = [
  ["--fs-micro", "11px"],
  ["--fs-small", "12px"],
  ["--fs-table", "13px"],
  ["--fs-body", "14px"],
  ["--fs-panel", "16px"],
  ["--fs-title", "20px"],
  ["--fs-figure", "24px"],
];

const SPACING: [string, string][] = [
  ["--s1", "4px"],
  ["--s2", "8px"],
  ["--s3", "12px"],
  ["--s4", "16px"],
  ["--s5", "24px"],
  ["--s6", "32px"],
  ["--s7", "48px"],
  ["--s-half", "2px"],
  ["--s1h", "6px"],
];

// A spacing token: --s and a digit or a dash (not --surface, --series-1, --scrim…).
const SPACING_TOKEN = /--s(?:\d[\w-]*|-[\w-]+)/;

describe("the type scale (ADR 0292)", () => {
  it("declares exactly the seven role-named font sizes", () => {
    expect(declared(/^--fs-/)).toEqual(TYPE_SCALE);
  });

  it("uses no font-size token outside the scale", () => {
    const names = new Set(TYPE_SCALE.map(([n]) => n));
    const found = mentions(/--fs-[\w-]+/);
    expect(found.length).toBeGreaterThan(100);
    expect(found.filter((m) => !names.has(m.split(": ")[1]!))).toEqual([]);
  });
});

describe("the spacing scale (ADR 0292)", () => {
  it("declares the 4 px steps and the two named half steps, nothing else", () => {
    expect(declared(SPACING_TOKEN)).toEqual(SPACING);
  });

  it("uses no spacing token outside the scale", () => {
    const names = new Set(SPACING.map(([n]) => n));
    const found = mentions(SPACING_TOKEN);
    expect(found.length).toBeGreaterThan(100);
    expect(found.filter((m) => !names.has(m.split(": ")[1]!))).toEqual([]);
  });
});

describe("one secondary ink (ADR 0292)", () => {
  it("has no --ink-faint token or use left", () => {
    expect(mentions(/--ink-faint\b/)).toEqual([]);
  });
});
