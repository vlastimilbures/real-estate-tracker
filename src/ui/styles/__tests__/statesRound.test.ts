// ADR 0283 (states round, 2026-12): the startup card's box and layout, the restore
// confirm's filled danger button, and the empty Dashboard's Getting started column. Read
// from feedback.css and controls.css (the shared filled danger button, ADR 0290), as
// jsdom computes no layout.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = ["feedback.css", "controls.css"]
  .map((f) =>
    readFileSync(join(__dirname, "..", "..", "components", f), "utf8"),
  )
  .join("\n")
  .replace(/\/\*[\s\S]*?\*\//g, "");

const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  selector: m[1]!.trim().replace(/\s+/g, " "),
  decls: m[2]!
    .split(";")
    .map((d) =>
      d
        .trim()
        .replace(/\s*:\s*/, ": ")
        .replace(/\s+/g, " "),
    )
    .filter(Boolean),
}));

/** The declarations of the one rule whose selector list holds `selector`. */
function decls(selector: string): string[] {
  const found = rules.filter((r) =>
    r.selector.split(",").some((s) => s.trim() === selector),
  );
  expect(found, selector).toHaveLength(1);
  return found[0]!.decls;
}

describe("the startup card (ADR 0283 items 1–4)", () => {
  it("is a 560 px surface card centred in the window", () => {
    expect(decls(".error-screen")).toEqual(
      expect.arrayContaining([
        "width: min(560px, 100%)",
        "max-height: 100%",
        "background: var(--surface)",
        "border: 1px solid var(--hairline)",
        "border-radius: var(--r-md)",
        "box-shadow: var(--shadow-tile)",
        "display: flex",
        "flex-direction: column",
      ]),
    );
    expect(decls(".boot-screen")).toEqual(
      expect.arrayContaining([
        "height: 100vh",
        "display: flex",
        "align-items: center",
        "justify-content: center",
      ]),
    );
  });

  it("centres no text", () => {
    const boot = rules.filter((r) =>
      /error-screen|boot-screen|restore-confirm/.test(r.selector),
    );
    expect(boot.length).toBeGreaterThan(0);
    for (const r of boot)
      expect(r.decls, r.selector).not.toContain("text-align: center");
  });

  it("scrolls its body and keeps the actions, right-aligned, in view", () => {
    for (const body of [
      ".error-screen-body",
      ".error-screen .restore-confirm-body",
    ])
      expect(decls(body)).toEqual(
        expect.arrayContaining([
          "overflow-y: auto",
          "min-height: 0",
          // The focus ring: a 2 px outline 2 px outside the control.
          "padding: 4px",
          "margin: -4px",
        ]),
      );
    for (const actions of [
      ".error-screen-actions",
      ".error-screen .restore-confirm-actions",
    ])
      expect(decls(actions)).toEqual(
        expect.arrayContaining(["flex: none", "justify-content: flex-end"]),
      );
  });

  it("the confirm fills the card's place of body and actions", () => {
    expect(decls(".restore-confirm")).toEqual(
      expect.arrayContaining(["display: flex", "flex-direction: column"]),
    );
    expect(decls(".error-screen > .restore-confirm")).toContain(
      "min-height: 0",
    );
  });

  it("an error line in the card keeps the error colour over `.error-screen p`", () => {
    expect(decls(".error-screen .error-text")).toContain(
      "color: var(--negative)",
    );
  });

  it("a disabled filled danger button keeps its dimmed look on hover (ADR 0290)", () => {
    expect(rules.some((r) => r.selector === ".btn.danger.filled:hover")).toBe(
      false,
    );
    expect(decls(".btn.danger.filled:not(:disabled):hover")).toContain(
      "background: var(--negative-strong)",
    );
  });

  it("the filled danger button is one shared modifier (ADR 0290)", () => {
    expect(decls(".btn.danger.filled")).toEqual(
      expect.arrayContaining([
        "background: var(--negative)",
        "border-color: var(--negative)",
        "color: var(--on-accent)",
      ]),
    );
    expect(
      rules.filter((r) => r.selector.startsWith(".restore-confirm .btn")),
    ).toEqual([]);
  });
});

describe("the empty states' actions (ADR 0283 item 6)", () => {
  it("wrap as whole buttons, centred, at a narrow window", () => {
    expect(decls(".empty .row")).toEqual(
      expect.arrayContaining(["flex-wrap: wrap", "justify-content: center"]),
    );
    expect(decls(".empty .row .btn")).toContain("white-space: nowrap");
  });
});

describe("the empty Dashboard's Getting started (ADR 0283 item 5)", () => {
  it("is a 360 px column, centred", () => {
    expect(decls(".getting-started")).toEqual(
      expect.arrayContaining(["max-width: 360px", "margin: var(--s5) auto 0"]),
    );
  });

  it("its steps read as accent links", () => {
    expect(decls(".getting-started .step-link")).toEqual(
      expect.arrayContaining(["color: var(--accent)"]),
    );
  });
});
