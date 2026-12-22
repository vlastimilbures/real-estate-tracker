// The ADR cites `pnpm adr:check` refuses, on synthetic texts and a throw-away repository.
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkCites, citeProblems } from "../adr-cites.mjs";
import { parseAdr } from "../adr-index.mjs";
import { cleanGitEnv } from "./support/cleanGitEnv.mjs";

const ADRS = new Map([
  ["0017", null],
  ["0049", "0226"],
  ["0226", null],
]);
const MISSING = "ADR 0999 has no file in docs/adr";
const OLD = "ADR 0049 is superseded by ADR 0226: cite the current record";
const cites = (text, path = "SPEC.md") =>
  citeProblems(text, path, ADRS).map((p) => [p.line, p.message]);

describe("an ADR cite", () => {
  it.each(["src/x.ts", "src/ui/x.css", "src-tauri/src/x.rs", "SPEC.md"])(
    "needs a file in docs/adr (%s)",
    (path) => {
      expect(cites("ADR 0017\n\n// see ADR 0999 §2", path)).toEqual([
        [3, MISSING],
      ]);
    },
  );

  it("may name a superseded record in code, not in a living doc", () => {
    const text = "the rule (ADR 0049)";
    expect(cites(text, "src/x.ts")).toEqual([]);
    expect(cites(text, "ux-capture/helpers.ts")).toEqual([]);
    expect(cites(text)).toEqual([[1, OLD]]);
    expect(cites(text, ".claude/rules/engine-parity.md")).toEqual([[1, OLD]]);
  });

  it("counts when split across a line break, on the line it starts", () => {
    expect(cites("The panel (ADR\n0049): a summary row.")).toEqual([[1, OLD]]);
  });
});

describe("a Decisions list", () => {
  it.each([
    ["a missing id", "Text.\n\nDecisions: ADR 0017, 0226,\n0999.", 4],
    ["one after an Oxford comma", "Decisions: ADR 0017, 0226, and 0999.", 1],
    ["one after a mixed prefix", "Decisions: ADR 0017, ADR 0226, 0999.", 1],
    ["one after a § pointer", "Decisions: ADR 0226 §2, 0999.", 1],
    ["a wrapped first id", "Decisions: ADR\n0999, 0017.", 1],
    ["one after CRLF", "Decisions: ADR 0017,\r\n0999.\r\n\r\n1900 rows.", 2],
  ])("refuses %s", (_, text, line) => {
    expect(cites(text)).toEqual([[line, MISSING]]);
  });

  it("refuses a superseded id, once", () => {
    expect(cites("   Decisions: ADR 0017 and 0049.")).toEqual([[1, OLD]]);
    expect(cites("Decisions: ADR 0049, 0017.")).toEqual([[1, OLD]]);
  });

  it.each([
    ["current ADRs", "Decisions: ADR 0017, 0226 and 0017."],
    ["a number after the blank line", "Decisions: ADR 0017,\n\n1900 rows."],
    ["a link path", "Decisions: ADR 0017 ([r](docs/adr/0999-x.md)), 0226."],
    ["numbers outside a list", "Between ADR 0017, 0999 rows and 1900 Kč."],
  ])("accepts %s", (_, text) => {
    expect(cites(text)).toEqual([]);
  });
});

describe("checkCites", () => {
  it("reads source and living docs, not the history or what git ignores", () => {
    const root = mkdtempSync(join(tmpdir(), "adr-cites-"));
    try {
      const bad = "ADR 0999\n";
      const files = {
        ".gitignore": "docs/local/\n",
        "docs/adr/0017-x.md": bad,
        "docs/decisions/wording.md": bad,
        "docs/reviews/2026-10.md": bad,
        "docs/local/poznámky.md": bad,
        "CHANGELOG.md": bad,
        "scripts/x.mjs": bad,
        "docs/dev/příklad.md": bad,
        "src/x.tsx": bad,
        "src-tauri/src/x.rs": bad,
        "ux-capture/x.ts": bad,
        "CLAUDE.md": bad,
      };
      for (const [f, text] of Object.entries(files)) {
        mkdirSync(dirname(join(root, f)), { recursive: true });
        writeFileSync(join(root, f), text);
      }
      execFileSync("git", ["init", "-q"], { cwd: root, env: cleanGitEnv() });
      const { problems } = checkCites(
        [{ number: "0017", supersededBy: null }],
        root,
      );
      expect(problems.map((p) => p.path).sort()).toEqual([
        "CLAUDE.md",
        "docs/dev/příklad.md",
        "src-tauri/src/x.rs",
        "src/x.tsx",
        "ux-capture/x.ts",
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("passes on this repository", () => {
    const dir = fileURLToPath(new URL("../../docs/adr/", import.meta.url));
    const adrs = readdirSync(dir)
      .filter((f) => /^\d{4}-/.test(f))
      .map((f) => parseAdr(f, readFileSync(join(dir, f), "utf8")));
    const { paths, problems } = checkCites(adrs);
    expect(paths).toEqual(
      expect.arrayContaining(["src-tauri/src/db.rs", "SPEC.md", "CLAUDE.md"]),
    );
    expect(problems).toEqual([]);
  });
});
