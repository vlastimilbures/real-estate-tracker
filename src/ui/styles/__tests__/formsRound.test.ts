// ADR 0281: the forms style round. Themed native controls (color-scheme and accent-color
// per theme, a select drawn like the inputs) and no window-width rule left for the form
// and chart grids: they follow their own width.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, it, expect } from "vitest";

// Every stylesheet under src/ui, in a fixed order, comments stripped (as contrast.test.ts).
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
const sheets = files.map((f) => ({
  file: basename(f),
  css: readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""),
}));

type Rule = { file: string; selector: string; decls: string[] };

/** Every innermost rule (inside an @media or @container too), its declarations in order. */
const rules: Rule[] = sheets.flatMap(({ file, css }) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    file,
    selector: m[1]!.trim().replace(/\s+/g, " "),
    decls: m[2]!
      .split(/;(?![^(]*\))/)
      .map((d) => d.trim().replace(/\s*:\s*/, ": "))
      .filter(Boolean),
  })),
);

function only(file: string, selector: string): Rule {
  const found = rules.filter((r) => r.file === file && r.selector === selector);
  expect(found).toHaveLength(1);
  return found[0]!;
}
const value = (r: Rule, prop: string) =>
  r.decls.find((d) => d.startsWith(`${prop}: `))?.slice(prop.length + 2);

describe("forms style round (ADR 0281)", () => {
  it("leaves no 920 px window rule in src/ui (item 3)", () => {
    const left = sheets.filter(({ css }) =>
      /@media\s*\(\s*max-width:\s*920px\s*\)/.test(css),
    );
    expect(left.map((s) => s.file)).toEqual([]);
  });

  it("sets color-scheme and accent-color per theme in the tokens (item 1)", () => {
    const root = only("tokens.css", ":root");
    expect(value(root, "color-scheme")).toBe("light");
    expect(value(root, "accent-color")).toBe("var(--accent)");
    expect(
      value(only("tokens.css", '[data-theme="dark"]'), "color-scheme"),
    ).toBe("dark");
  });

  it("holds a chevron per theme, stroked in that theme's --ink-soft (item 2)", () => {
    const chevron = (r: Rule) => value(r, "--select-chevron") ?? "";
    expect(chevron(only("tokens.css", ":root"))).toContain("6b6862");
    expect(chevron(only("tokens.css", '[data-theme="dark"]'))).toContain(
      "a8a49b",
    );
  });

  it("draws the select like the inputs, with the token chevron (item 2)", () => {
    const select = only("forms.css", ".field select");
    expect(value(select, "appearance")).toBe("none");
    expect(value(select, "padding-right")).toBe("32px");
    expect(value(select, "background-image")).toBe("var(--select-chevron)");
    expect(value(select, "background-position")).toBe("right 10px center");
  });

  it("puts a form grid in one column below 480 px of its own width (item 3)", () => {
    expect(value(only("forms.css", ".form-grid"), "container-type")).toBe(
      "inline-size",
    );
    const css = sheets.find((s) => s.file === "forms.css")!.css;
    expect(css).toMatch(
      /@container\s*\(max-width:\s*479px\)\s*\{\s*\.form-grid > \*\s*\{\s*grid-column:\s*1 \/ -1;?\s*\}/,
    );
  });

  it("caps numeric controls by field kind (item 4)", () => {
    const cap = (w: string) =>
      rules.find(
        (r) =>
          r.file === "forms.css" &&
          r.selector.startsWith(`.field[data-width="${w}"]`),
      );
    expect(value(cap("money")!, "max-width")).toBe("220px");
    expect(value(cap("short")!, "max-width")).toBe("160px");
    expect(value(cap("date")!, "max-width")).toBe("180px");
  });
});

describe("record editors and loan event lists (ADR 0281 items 5–7)", () => {
  const css = (file: string) => sheets.find((s) => s.file === file)!.css;

  it("washes the edited row and gives it a 2 px accent edge (item 5)", () => {
    expect(
      value(
        only("table.css", "table.data tbody tr.is-editing td"),
        "background",
      ),
    ).toBe("var(--accent-wash)");
    expect(
      value(
        only("table.css", "table.data tbody tr.is-editing td:first-child"),
        "box-shadow",
      ),
    ).toBe("inset 2px 0 0 var(--accent)");
    // The right end too: a table scrolled sideways still shows one edge.
    expect(
      value(
        only("table.css", "table.data tbody tr.is-editing td:last-child"),
        "box-shadow",
      ),
    ).toBe("inset -2px 0 0 var(--accent)");
  });

  it("heads a loan event list with the shared form-group hairline, not a border box (item 6)", () => {
    // One rule for the scenario form's groups and the loan event lists, in forms.css.
    const group = only("forms.css", ".form-group");
    expect(value(group, "border")).toBe("0");
    expect(value(group, "border-top")).toBe("1px solid var(--hairline)");
    expect(value(only("forms.css", ".form-group > legend"), "font-size")).toBe(
      "var(--fs-table)",
    );
    expect(rules.filter((r) => r.selector === ".form-group")).toHaveLength(1);
    const list = only("forms.css", ".event-rows");
    expect(value(list, "border")).toBeUndefined();
    expect(value(list, "border-top")).toBeUndefined();
  });

  it("keeps a focused error summary clear of the sticky top bar (item 10)", () => {
    expect(
      value(only("forms.css", ".error-summary"), "scroll-margin-top"),
    ).toBe("calc(var(--topbar-h, 0px) + var(--s3))");
  });

  it("hides the follow rows' labels only in a list wide enough for one line a row (item 6)", () => {
    expect(value(only("forms.css", ".event-rows-wrap"), "container")).toBe(
      "event-rows / inline-size",
    );
    expect(css("forms.css")).toMatch(
      /@container event-rows \(min-width:\s*640px\)\s*\{[^@]*\.event-row\.follow > \.field:not\(\.own-label\) > label\s*\{/,
    );
  });

  it("sizes the Change column to its longest option (item 7)", () => {
    expect(
      value(
        only("forms.css", ".event-rows.recasts .event-row"),
        "grid-template-columns",
      ),
    ).toBe("minmax(0, 1fr) auto minmax(0, 1fr) auto");
    expect(
      value(only("forms.css", '.field[data-width="fit"] select'), "min-width"),
    ).toBe("max-content");
  });
});
