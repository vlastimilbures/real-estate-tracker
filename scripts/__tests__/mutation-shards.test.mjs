// The sharded weekly Stryker run (ADR 0239, 0249, 0299): shard ranges, the merge, the
// report and its issue, on synthetic reports, plus the shard table against the real
// src/engine and the workflow jobs that publish the result.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ENGINE_GLOB,
  SHARDS,
  assignedFiles,
  issueBody,
  mergeReports,
  mergeSummary,
  mutateFor,
  readReports,
  score,
  shardSummary,
  splitRanges,
} from "../mutation-shards.mjs";
import { jobSteps, readWorkflow } from "./support/workflow.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

let nextId = 0;
/** A synthetic mutant on `line` with `status`. */
const mutant = (line, status, extra = {}) => ({
  id: String(nextId++),
  mutatorName: "ConditionalExpression",
  replacement: "true",
  status,
  location: { start: { line, column: 1 }, end: { line, column: 9 } },
  ...extra,
});
/** A synthetic report: `{ file: [mutant, …] }`. */
const report = (files) => ({
  schemaVersion: "1.0",
  thresholds: { high: 90, low: 75 },
  files: Object.fromEntries(
    Object.entries(files).map(([f, mutants]) => [
      f,
      { language: "typescript", source: "", mutants },
    ]),
  ),
});
/** `n` mutants with `status`, from `line` on. */
const many = (n, status, line = 1) =>
  Array.from({ length: n }, (_, i) => mutant(line + i, status));

const SMALL = {
  "a-1": [{ file: "s.ts", anchor: "b", part: "a" }],
  "a-2": [{ file: "s.ts", anchor: "b", part: "b" }],
  rest: "rest",
};

describe("score", () => {
  it("counts Killed and Timeout as detected, over detected + Survived + NoCoverage", () => {
    const s = score(
      report({
        "x.ts": [
          ...many(5, "Killed"),
          ...many(2, "Timeout", 10),
          mutant(20, "Survived", { static: true }),
          mutant(21, "NoCoverage"),
          mutant(22, "CompileError"),
          mutant(23, "RuntimeError"),
          mutant(24, "Ignored"),
        ],
      }),
    );
    expect(s).toMatchObject({
      mutants: 12,
      detected: 7,
      valid: 9,
      static: 1,
      survived: 1,
      noCoverage: 1,
    });
    expect(s.score).toBeCloseTo((100 * 7) / 9, 10);
  });

  it("throws when no mutant is valid", () => {
    expect(() =>
      score(report({ "x.ts": [mutant(1, "CompileError")] })),
    ).toThrow(/no valid mutants/);
    expect(() => score(report({}))).toThrow(/no valid mutants/);
  });
});

describe("splitRanges and mutateFor", () => {
  const source = [
    "// header",
    "export function a() {}",
    "",
    "function b() {",
    "  return 1;",
    "}",
    "",
  ].join("\n");

  it("splits before the top-level anchor, to the end of the file", () => {
    expect(splitRanges(source, "b", "s.ts")).toEqual({
      a: "s.ts:1-3",
      b: "s.ts:4-7",
    });
    expect(splitRanges(source, "a", "s.ts")).toEqual({
      a: "s.ts:1-1",
      b: "s.ts:2-7",
    });
  });

  it("throws on a missing, nested, prefixed or repeated anchor", () => {
    expect(() => splitRanges(source, "c", "s.ts")).toThrow(
      's.ts: no top-level "function c" to split at',
    );
    // `bb` is not `b`, and an indented function is not top-level.
    expect(() =>
      splitRanges("x\nfunction bb() {}\n  function b() {}\n", "b"),
    ).toThrow(/no top-level/);
    expect(() =>
      splitRanges("x\nfunction b() {}\nexport function b() {}\n", "b", "s.ts"),
    ).toThrow('s.ts: "function b" appears 2 times (lines 2, 3)');
    expect(() => splitRanges("function b() {}\n", "b")).toThrow(
      /part a is empty/,
    );
  });

  it("throws on an unknown shard", () => {
    expect(() => mutateFor("nope")).toThrow(/unknown shard "nope"/);
  });

  it("gives rest the engine glob minus the tests and every assigned file", () => {
    const rest = mutateFor("rest");
    expect(rest.slice(0, 2)).toEqual([
      ENGINE_GLOB,
      "!src/engine/**/__tests__/**",
    ]);
    for (const f of assignedFiles()) expect(rest).toContain(`!${f}`);
    expect(assignedFiles()).toEqual([
      "src/engine/dates.ts",
      "src/engine/financing.ts",
      "src/engine/kpis.ts",
      "src/engine/loan/calendar.ts",
      "src/engine/loan/chain.ts",
      "src/engine/loan/committedDebt.ts",
      "src/engine/loan/events.ts",
      "src/engine/loan/grid.ts",
      "src/engine/loan/kernel.ts",
      "src/engine/loan/opening.ts",
      "src/engine/loan/pay.ts",
      "src/engine/loan/queries.ts",
      "src/engine/metrics.ts",
      "src/engine/projections.ts",
      "src/engine/validate/assumptions.ts",
      "src/engine/validate/blockStarts.ts",
      "src/engine/validate/check.ts",
      "src/engine/validate/codes.ts",
      "src/engine/validate/entry.ts",
      "src/engine/validate/index.ts",
      "src/engine/validate/loan.ts",
      "src/engine/validate/loanEvents.ts",
      "src/engine/validate/rows.ts",
      "src/engine/validate/scenarioRules.ts",
    ]);
  });
});

describe("the shard table against the real src/engine", () => {
  const engine = globSync(ENGINE_GLOB, {
    cwd: ROOT,
    exclude: ["**/__tests__/**"],
  });

  it("names only engine files that exist", () => {
    for (const f of assignedFiles()) expect(engine).toContain(f);
  });

  it("finds every split anchor exactly once", () => {
    for (const shard of Object.keys(SHARDS))
      expect(() => mutateFor(shard, ROOT)).not.toThrow();
  });

  it("covers every line of a split file once, parts a and b adjacent", () => {
    const split = Object.values(SHARDS)
      .filter(Array.isArray)
      .flat()
      .filter((e) => typeof e !== "string");
    for (const { file, anchor } of split) {
      const lines = readFileSync(`${ROOT}${file}`, "utf8").split("\n").length;
      const { a, b } = splitRanges(
        readFileSync(`${ROOT}${file}`, "utf8"),
        anchor,
        file,
      );
      const [, a1, a2] = a.match(/:(\d+)-(\d+)$/).map(Number);
      const [, b1, b2] = b.match(/:(\d+)-(\d+)$/).map(Number);
      expect([a1, b1 - a2, b2]).toEqual([1, 1, lines]);
    }
  });

  it("leaves rest at least one engine file", () => {
    expect(engine.length).toBeGreaterThan(assignedFiles().length);
  });
});

describe("mergeReports", () => {
  const full = () => ({
    "a-1": report({ "s.ts": many(3, "Killed", 1) }),
    "a-2": report({
      "s.ts": [...many(2, "Killed", 10), mutant(12, "Survived")],
    }),
    rest: report({ "t.ts": many(4, "Timeout", 1) }),
  });

  it("merges the shards' files, split parts into one file, ids kept unique", () => {
    const { report: merged, errors } = mergeReports(full(), SMALL);
    expect(errors).toEqual([]);
    expect(Object.keys(merged.files).sort()).toEqual(["s.ts", "t.ts"]);
    expect(merged.files["s.ts"].mutants).toHaveLength(6);
    const ids = Object.values(merged.files).flatMap((f) =>
      f.mutants.map((m) => m.id),
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(score(merged)).toMatchObject({ detected: 9, valid: 10 });
  });

  it("fails on a missing shard", () => {
    const r = full();
    delete r.rest;
    expect(mergeReports(r, SMALL).errors).toEqual(['shard "rest": no report']);
  });

  it("fails on a shard that tested nothing, or stopped before every mutant had a result", () => {
    const r = full();
    r.rest = report({});
    expect(mergeReports(r, SMALL).errors).toEqual([
      'shard "rest": no valid mutants: nothing was tested',
    ]);
    r.rest = report({ "t.ts": [...many(4, "Killed"), mutant(9, "Pending")] });
    expect(mergeReports(r, SMALL).errors).toEqual([
      'shard "rest": 1 mutants without a result',
    ]);
  });

  it("fails on a mutant found by two shards", () => {
    const r = full();
    r.rest.files["s.ts"] = { mutants: [mutant(1, "Killed")] };
    expect(mergeReports(r, SMALL).errors).toEqual([
      's.ts@1:1-1:9 ConditionalExpression true: in shards "a-1" and "rest" (overlapping mutate ranges)',
    ]);
  });

  it("fails on a split file with a part missing", () => {
    const r = full();
    r["a-2"] = report({});
    expect(mergeReports(r, SMALL).errors).toEqual([
      'shard "a-2": no valid mutants: nothing was tested',
      's.ts: shard "a-2" holds a part but reports no mutants',
    ]);
  });

  // Stryker numbers tests per run: id "0" in one shard is not id "0" in another.
  it("keeps the same raw test id in two shards as two tests, references following", () => {
    const r = {
      "a-1": report({
        "s.ts": [
          mutant(1, "Killed", { coveredBy: ["0", "1"], killedBy: ["0"] }),
        ],
      }),
      "a-2": report({
        "s.ts": [mutant(10, "Killed", { coveredBy: ["0"], killedBy: ["0"] })],
      }),
      rest: report({ "t.ts": [mutant(1, "Survived")] }),
    };
    r["a-1"].testFiles = {
      "x.test.ts": {
        tests: [
          { id: "0", name: "first" },
          { id: "1", name: "second" },
        ],
      },
    };
    r["a-2"].testFiles = {
      "x.test.ts": { tests: [{ id: "0", name: "third" }] },
    };
    const { report: merged, errors } = mergeReports(r, SMALL);
    expect(errors).toEqual([]);
    const tests = merged.testFiles["x.test.ts"].tests;
    expect(tests).toEqual([
      { id: "0", name: "first" },
      { id: "1", name: "second" },
      { id: "2", name: "third" },
    ]);
    const byId = new Map(tests.map((t) => [t.id, t.name]));
    const [m1, m2] = merged.files["s.ts"].mutants;
    expect(m1.coveredBy.map((t) => byId.get(t))).toEqual(["first", "second"]);
    expect(m1.killedBy.map((t) => byId.get(t))).toEqual(["first"]);
    expect(m2.coveredBy.map((t) => byId.get(t))).toEqual(["third"]);
    expect(m2.killedBy.map((t) => byId.get(t))).toEqual(["third"]);
  });

  it("gives a test that two shards ran one entry, both shards' mutants resolving to it", () => {
    const at = (line) => ({ start: { line, column: 3 } });
    const r = {
      "a-1": report({
        "s.ts": [
          mutant(1, "Killed", { coveredBy: ["4", "7"], killedBy: ["4"] }),
        ],
      }),
      "a-2": report({
        "s.ts": [
          mutant(10, "Survived", { coveredBy: ["0", "1"], killedBy: [] }),
        ],
      }),
      rest: report({ "t.ts": [mutant(1, "Survived")] }),
    };
    r["a-1"].testFiles = {
      "x.test.ts": {
        tests: [
          { id: "4", name: "shared", location: at(5) },
          { id: "7", name: "only a-1", location: at(9) },
        ],
      },
    };
    r["a-2"].testFiles = {
      "x.test.ts": {
        tests: [
          { id: "0", name: "shared", location: at(5) },
          // Same name, other location: another test (a test.each row, say).
          { id: "1", name: "shared", location: at(12) },
        ],
      },
    };
    const { report: merged, errors } = mergeReports(r, SMALL);
    expect(errors).toEqual([]);
    const tests = merged.testFiles["x.test.ts"].tests;
    expect(tests.map((t) => [t.id, t.name, t.location.start.line])).toEqual([
      ["0", "shared", 5],
      ["1", "only a-1", 9],
      ["2", "shared", 12],
    ]);
    const [m1, m2] = merged.files["s.ts"].mutants;
    expect(m1.killedBy).toEqual(["0"]);
    expect(m1.coveredBy).toEqual(["0", "1"]);
    expect(m2.coveredBy).toEqual(["0", "2"]);
    expect(m2.killedBy).toEqual([]);
  });
});

describe("summaries", () => {
  it("states the combined score and lists shards, files and survivors", () => {
    const reports = {
      "a-1": report({ "s.ts": many(49, "Killed") }),
      "a-2": report({ "s.ts": [mutant(100, "Survived", { static: true })] }),
      rest: report({ "t.ts": many(50, "Killed") }),
    };
    const { report: merged, errors } = mergeReports(reports, SMALL);
    const { markdown, ok } = mergeSummary(reports, merged, errors, SMALL);
    expect(ok).toBe(true);
    expect(markdown).toContain(
      "**99.00 %** (99 of 100 valid mutants detected). 1 of 100 mutants static.",
    );
    expect(markdown).toContain("| a-2 | 1 | 0 | 1 | 0 | 0.00 % |");
    expect(markdown).toContain("| `s.ts` | 50 | 49 | 1 | 0 | 98.00 % |");
    expect(markdown).toContain(
      "- `s.ts:100:1` Survived ConditionalExpression → `true`",
    );
  });

  it("passes a low score, and gives no score on a merge error", () => {
    const reports = {
      "a-1": report({ "s.ts": many(9, "Killed") }),
      "a-2": report({ "s.ts": [mutant(100, "Survived")] }),
      rest: report({ "t.ts": many(1, "Killed", 1) }),
    };
    const { report: merged } = mergeReports(reports, SMALL);
    const low = mergeSummary(reports, merged, [], SMALL);
    expect(low.ok).toBe(true);
    expect(low.markdown).toContain("**90.91 %** (10 of 11 valid mutants");
    const broken = mergeSummary(reports, merged, ["x"], SMALL);
    expect(broken.ok).toBe(false);
    expect(broken.markdown).toContain("**INCOMPLETE**: no combined score.");
    expect(broken.markdown).not.toContain("10 of 11 valid mutants");
  });

  it("fails with a missing shard row and no combined score when nothing is valid", () => {
    const { report: merged, errors } = mergeReports({}, SMALL);
    const { markdown, ok } = mergeSummary({}, merged, errors, SMALL);
    expect(ok).toBe(false);
    expect(markdown).toContain("| rest | missing | | | | |");
    expect(markdown).toContain(
      "- combined: no valid mutants: nothing was tested",
    );
  });

  it("caps the survivors at 50", () => {
    const r = report({ "s.ts": many(60, "Survived") });
    const md = shardSummary("rest", r);
    expect(md).toContain("### Mutation score (rest)");
    expect(md).toContain("- … and 10 more");
    expect(md.match(/^- `s\.ts:/gm)).toHaveLength(50);
  });
});

describe("issueBody", () => {
  it("states the score, the files and every undetected mutant", () => {
    const body = issueBody(
      report({
        "s.ts": [
          ...many(147, "Killed"),
          ...many(60, "Survived", 200),
          mutant(300, "NoCoverage"),
        ],
      }),
    );
    expect(body).toContain("**70.67 %** (147 of 208 valid mutants detected)");
    expect(body).toContain("| `s.ts` | 208 | 147 | 60 | 1 | 70.67 % |");
    expect(body).toContain("Undetected mutants (61):");
    expect(body.match(/^- `s\.ts:/gm)).toHaveLength(61);
    expect(body).not.toContain("more (the run");
    expect(body).toContain("a prompt to look, not a defect");
  });

  it("says so when no mutant survived", () => {
    const body = issueBody(report({ "s.ts": many(3, "Killed") }));
    expect(body).toContain("**100.00 %**");
    expect(body).toContain("No mutant survived.");
    expect(body).not.toContain("Undetected");
  });

  it("cuts the list at the limit and counts what it left out", () => {
    const r = report({ "s.ts": many(3000, "Survived") });
    for (const [body, max] of [
      [issueBody(r), 60_000],
      [issueBody(r, 700), 700],
    ]) {
      expect(body.length).toBeLessThanOrEqual(max);
      const shown = body.match(/^- `s\.ts:/gm).length;
      expect(body).toContain(`- … and ${3000 - shown} more (the run's`);
    }
  });

  // Mutant text is source code: it stays on one line inside one code span, where GitHub
  // reads no mention, link or HTML.
  it("keeps a mutant's text inside its code span", () => {
    const body = issueBody(
      report({
        "s.ts": [mutant(1, "Survived", { replacement: "`$(x)`\n# @y <b>" })],
      }),
    );
    expect(body).toContain(
      "- `s.ts:1:1` Survived ConditionalExpression → `'$(x)' # @y <b>`\n",
    );
  });
});

describe("the merge command", () => {
  /** Runs `merge` on a folder of shard reports; a string is written as it is. */
  const merge = (reports) => {
    const dir = mkdtempSync(join(tmpdir(), "mutation-merge-"));
    try {
      for (const [shard, r] of Object.entries(reports)) {
        const leg = join(dir, `mutation-report-${shard}`);
        mkdirSync(leg);
        writeFileSync(
          join(leg, "mutation.json"),
          typeof r === "string" ? r : JSON.stringify(r),
        );
      }
      const issue = join(dir, "issue.md");
      const { reports: read, errors } = readReports(dir);
      const run = spawnSync(
        process.execPath,
        ["scripts/mutation-shards.mjs", "merge", dir, "--issue", issue],
        { cwd: ROOT, encoding: "utf8" },
      );
      return {
        read,
        errors,
        status: run.status,
        out: run.stdout,
        issue: existsSync(issue) ? readFileSync(issue, "utf8") : null,
      };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  /** A complete set: one survivor in every shard, so the score is far below 98 %. */
  const complete = () => {
    const files = {
      ...Object.fromEntries(
        Object.entries(SHARDS)
          .filter(([, entries]) => Array.isArray(entries))
          .map(([shard, entries]) => [
            shard,
            entries.map((e) => (typeof e === "string" ? e : e.file)),
          ]),
      ),
      rest: ["src/engine/other.ts"],
    };
    let line = 0;
    return Object.fromEntries(
      Object.entries(files).map(([shard, names]) => [
        shard,
        report(
          Object.fromEntries(
            names.map((f) => [
              f,
              [mutant(++line, "Killed"), mutant(++line, "Survived")],
            ]),
          ),
        ),
      ]),
    );
  };

  it("exits 0 on a low score and writes the issue text", () => {
    const r = merge(complete());
    expect(r.out).toContain("**50.00 %**");
    expect(r.status).toBe(0);
    expect(r.issue).toContain("**50.00 %**");
  });

  it("exits 1 and writes no issue text when a shard is missing or unreadable", () => {
    const missing = complete();
    delete missing.kpis;
    const a = merge(missing);
    expect(a.status).toBe(1);
    expect(a.out).toContain('- shard "kpis": no report');
    expect(a.issue).toBeNull();

    for (const bad of ['{"files": {', "{}", '{"files":{"x.ts":{}}}']) {
      const b = merge({ ...complete(), kpis: bad });
      expect(b.errors).toHaveLength(1);
      expect(b.errors[0]).toContain('shard "kpis": unreadable report');
      expect(b.read.kpis).toBeUndefined();
      expect(b.status).toBe(1);
      expect(b.out).toContain("**INCOMPLETE**: no combined score.");
      expect(b.issue).toBeNull();
    }
  });
});

describe("nightly.yml mutation jobs (ADR 0299)", () => {
  const nightly = readWorkflow("nightly.yml");
  const job = nightly.jobs["mutation-issue"];
  const run = job.steps.map((s) => s.run ?? "").join("\n");

  it("has no break threshold in either Stryker config", async () => {
    const base = JSON.parse(readFileSync(`${ROOT}stryker.config.json`, "utf8"));
    expect(base.thresholds).toEqual({ high: 90, low: 75 });
    const shard = await import("../../stryker.shard.config.mjs");
    expect(shard.default.thresholds).toEqual(base.thresholds);
  });

  it("runs one leg per shard of the table", () => {
    expect(nightly.jobs.mutation.strategy.matrix.shard).toEqual(
      Object.keys(SHARDS),
    );
  });

  it("merges into the file the issue job downloads", () => {
    const steps = jobSteps(nightly).filter((s) => s.job === "mutation-score");
    expect(steps.flatMap((s) => s.lines)).toContain(
      'node scripts/mutation-shards.mjs merge reports/shards --issue mutation-issue.md | tee -a "$GITHUB_STEP_SUMMARY"',
    );
    expect(steps.at(-1).with).toMatchObject({
      name: "mutation-issue",
      path: "mutation-issue.md",
    });
    expect(steps.at(-1).if).toBeUndefined();
    expect(job.steps[0].with).toEqual({ name: "mutation-issue" });
  });

  // No status function in `if`, so GitHub also requires every needed job to succeed.
  it("writes the issue only after a complete run on main", () => {
    expect(job.needs).toEqual(["mutation", "mutation-score"]);
    expect(job.if).toBe("github.ref == 'refs/heads/main'");
  });

  it("may only write issues, and checks nothing out", () => {
    expect(job.permissions).toEqual({ issues: "write" });
    expect(job.steps.some((s) => String(s.uses).includes("checkout"))).toBe(
      false,
    );
    expect(nightly.jobs["mutation-score"].permissions).toBeUndefined();
  });

  it("replaces the body of the one labelled issue, from a file only", () => {
    expect(run).toContain("label=mutation\n");
    expect(run).toContain('gh issue list --label "$label" --state open');
    const writes = run
      .split("\n")
      .filter((l) => /gh issue (create|edit|comment)\b/.test(l));
    expect(writes).toHaveLength(2);
    for (const l of writes) expect(l).toMatch(/--body-file body\.md$/);
    expect(run).not.toMatch(/--body[ =]/);
    expect(run).not.toContain("$(cat");
    expect(run).not.toContain("${{");
  });

  it("reports a failed mutation job like the other nightly jobs", () => {
    expect(nightly.jobs.report.needs).toEqual(
      expect.arrayContaining(["mutation", "mutation-score", "mutation-issue"]),
    );
  });
});
