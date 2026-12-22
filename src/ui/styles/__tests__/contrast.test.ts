// #128 G2-3-10 (ADR 0157): text colours keep WCAG AA (4.5:1) on the layered table
// backgrounds axe cannot see in a screenshot run: a hovered row (translucent
// --hover-wash), a milestone row (--accent-wash), a totals row (--paper-2), and a red
// badge on its own translucent wash over a hovered row. Colours come from the stylesheets
// under src/ui, composited over the opaque surface below them.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

// Every stylesheet under src/ui, in a fixed order (#460): splitting or moving a file
// keeps the rules below in reach.
function cssFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => {
      const p = join(dir, e.name);
      if (e.isDirectory()) return cssFiles(p);
      return e.name.endsWith(".css") ? [p] : [];
    })
    .sort();
}
const files = cssFiles(join(__dirname, "..", ".."));
const css = files
  .map((f) => readFileSync(f, "utf8"))
  .join("\n")
  .replace(/\/\*[\s\S]*?\*\//g, "");

type Rgba = [number, number, number, number];

/** The body of the one rule whose whole selector is `selector`, at any nesting. */
function block(selector: string): string {
  const bodies = [...css.matchAll(/([^{};]*)\{([^{}]*)\}/g)]
    .filter((m) => m[1]!.trim() === selector)
    .map((m) => m[2]!);
  if (bodies.length !== 1)
    throw new Error(`${bodies.length} rules for ${selector}, expected 1`);
  return bodies[0]!;
}

it("reads more than one stylesheet", () => {
  expect(files.length).toBeGreaterThan(1);
});

function vars(css: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g))
    out.set(m[1]!, m[2]!.trim());
  return out;
}

const light = vars(block(":root"));
const dark = new Map([...light, ...vars(block('[data-theme="dark"]'))]);

function parse(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const n = parseInt(hex[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgba = /^rgba?\(([^)]+)\)$/.exec(value);
  if (rgba) {
    const [r, g, b, a = "1"] = rgba[1]!.split(",").map((s) => s.trim());
    return [Number(r), Number(g), Number(b), Number(a)];
  }
  throw new Error(`unparsed colour ${value}`);
}

function token(theme: Map<string, string>, name: string): Rgba {
  const v = theme.get(name);
  if (!v) throw new Error(`no token ${name}`);
  const ref = /^var\((--[\w-]+)\)$/.exec(v);
  return ref ? token(theme, ref[1]!) : parse(v);
}

/** Paint the layers bottom-up; the first must be opaque. */
function over(...layers: Rgba[]): Rgba {
  return layers.reduce((below, top) => {
    const a = top[3];
    return [
      top[0] * a + below[0] * (1 - a),
      top[1] * a + below[1] * (1 - a),
      top[2] * a + below[2] * (1 - a),
      1,
    ];
  });
}

function luminance([r, g, b]: Rgba): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(fg: Rgba, bg: Rgba): number {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}

/** The token a rule colours its text with. */
function ruleColour(selector: string): string {
  // `color:` as a declaration of its own, not the tail of `background-color:`.
  const m = /(?:^|;)\s*color:\s*var\((--[\w-]+)\)/.exec(block(selector));
  if (!m) throw new Error(`no colour for ${selector}`);
  return m[1]!;
}

const AA = 4.5;

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("text contrast on table rows, %s (#128 G2-3-10)", (_n, theme) => {
  const t = (name: string) => token(theme, name);
  const surface = t("--surface");
  const hovered = over(surface, t("--hover-wash"));
  const milestone = over(surface, t("--accent-wash"));
  const strong = t("--paper-2");

  it("N/A cells on a totals row and a plain row", () => {
    const na = t(ruleColour(".proj-na"));
    expect(ratio(na, strong)).toBeGreaterThanOrEqual(AA);
    expect(ratio(na, surface)).toBeGreaterThanOrEqual(AA);
  });

  it("negative figures on plain, hovered, milestone and totals rows", () => {
    const neg = t("--negative");
    for (const bg of [surface, hovered, milestone, strong])
      expect(ratio(neg, bg)).toBeGreaterThanOrEqual(AA);
  });

  it("a red badge on a plain and a hovered row", () => {
    const neg = t("--negative");
    const wash = t("--negative-wash");
    expect(ratio(neg, over(surface, wash))).toBeGreaterThanOrEqual(AA);
    expect(ratio(neg, over(hovered, wash))).toBeGreaterThanOrEqual(AA);
  });

  // ADR 0292: the one secondary ink stands on every row and on the page's papers.
  it("secondary text on every row and on the papers", () => {
    const soft = t("--ink-soft");
    for (const bg of [surface, hovered, milestone, strong, t("--paper")])
      expect(ratio(soft, bg)).toBeGreaterThanOrEqual(AA);
  });

  // ADR 0282 §6: a zero Δ cell is secondary text, on a plain and on a hovered row.
  it("a zero Δ cell on a plain and a hovered row", () => {
    const zero = ruleColour(".compare-table td.ct-zero");
    expect(zero).toBe("--ink-soft");
    // No hover rule recolours it, so the second ratio is the one shown.
    expect(css).not.toMatch(/:hover[^{}]*\.ct-zero/);
    expect(ratio(t(zero), surface)).toBeGreaterThanOrEqual(AA);
    expect(ratio(t(zero), hovered)).toBeGreaterThanOrEqual(AA);
  });
});

// ADR 0195 §5 (#373): a health marker is a graphic that carries meaning, so each band's
// colour keeps 3:1 (WCAG 1.4.11) on the surface and on a hovered table row.
const GRAPHIC = 3;

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("health marker contrast, %s (ADR 0195)", (_n, theme) => {
  const t = (name: string) => token(theme, name);
  const surface = t("--surface");
  const hovered = over(surface, t("--hover-wash"));

  it.each(["good", "warn", "bad", "neutral"])("%s band", (band) => {
    const colour = t(ruleColour(`.health-marker.${band}`));
    expect(ratio(colour, surface)).toBeGreaterThanOrEqual(GRAPHIC);
    expect(ratio(colour, hovered)).toBeGreaterThanOrEqual(GRAPHIC);
  });
});

// ADR 0280 §4: the signed charts' bar fills (net cash flow) are chart-only tokens, a
// graphic that carries meaning, so each keeps 3:1 (WCAG 1.4.11) on the surface. Text
// keeps --positive and --negative.
describe.each([
  ["light", light, { pos: "#2e6f4e", neg: "#a23a2c" }],
  ["dark", dark, { pos: "#4f9e74", neg: "#c9705f" }],
] as const)("chart bar fills, %s (ADR 0280)", (_n, theme, hex) => {
  const t = (name: string) => token(theme, name);

  it.each([
    ["--chart-pos", hex.pos],
    ["--chart-neg", hex.neg],
  ])("%s is %s, at least 3:1 on the surface", (name, value) => {
    expect(theme.get(name)).toBe(value);
    expect(ratio(t(name), t("--surface"))).toBeGreaterThanOrEqual(GRAPHIC);
  });
});

// ADR 0290: the filled danger button (the import overwrite confirm, the restore confirm);
// its text keeps AA on the fill and on the hover fill, a token each.
describe.each([
  ["light", light],
  ["dark", dark],
] as const)("filled danger button contrast, %s (ADR 0290)", (_n, theme) => {
  const t = (name: string) => token(theme, name);
  const fill = (selector: string) => {
    const m = /background:\s*var\((--[\w-]+)\)/.exec(block(selector));
    if (!m) throw new Error(`no fill for ${selector}`);
    return t(m[1]!);
  };

  it.each([".btn.danger.filled", ".btn.danger.filled:not(:disabled):hover"])(
    "%s",
    (selector) => {
      const text = t(ruleColour(".btn.danger.filled"));
      expect(ratio(text, fill(selector))).toBeGreaterThanOrEqual(AA);
    },
  );
});

// ADR 0285 item 2: the selected Real segment of the lens toggle takes the brass wash,
// its text at AA on the wash.
describe.each([
  ["light", light],
  ["dark", dark],
] as const)("the selected Real lens segment, %s (ADR 0285)", (_n, theme) => {
  it("brass text on the chip background", () => {
    const t = (name: string) => token(theme, name);
    const rule = block(".segmented button.on.lens-real");
    expect(ruleColour(".segmented button.on.lens-real")).toBe("--brass-text");
    expect(rule).toMatch(/background:\s*var\(--chip-bg\)/);
    expect(ratio(t("--brass-text"), t("--chip-bg"))).toBeGreaterThanOrEqual(AA);
  });
});

// ADR 0286: the as-of marker on the projection charts is a solid 1 px line and its year
// label in --ink-soft, on the chart card's --surface; a graphic that carries meaning, so
// at least 3:1 (WCAG 1.4.11) in both themes.
describe.each([
  ["light", light],
  ["dark", dark],
] as const)("chart as-of marker contrast, %s (ADR 0286)", (_n, theme) => {
  it("--ink-soft is at least 3:1 on the chart card's surface", () => {
    const t = (name: string) => token(theme, name);
    expect(block(".chart-card")).toMatch(/background:\s*var\(--surface\)/);
    expect(ratio(t("--ink-soft"), t("--surface"))).toBeGreaterThanOrEqual(
      GRAPHIC,
    );
  });
});
