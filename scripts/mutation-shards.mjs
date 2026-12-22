// Sharded weekly Stryker (ADR 0239, ADR 0249): the shard table, the merge of the shards'
// mutation.json reports and the combined score, which is reported and not gated (ADR 0299).
// `stryker.shard.config.mjs` reads `mutateFor`; CI's mutation-score job runs
// `node scripts/mutation-shards.mjs merge <dir> --issue <file>`, which exits 1 and writes no
// issue text when a shard's report is missing or incomplete; a shard leg runs
// `node scripts/mutation-shards.mjs score <file>`.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** The engine glob of stryker.config.json; the `rest` shard is this minus every assigned file. */
export const ENGINE_GLOB = "src/engine/**/*.ts";
const ENGINE_TESTS = "src/engine/**/__tests__/**";

/**
 * One entry per CI leg. A string is a whole file; `{ file, anchor, part }` is the part of the
 * file before (`a`) or from (`b`) the top-level `function <anchor>`. `rest: "rest"` takes every
 * other engine file, so a new file needs no change here.
 */
export const SHARDS = {
  "schedule-a": [
    "src/engine/loan/kernel.ts",
    "src/engine/loan/calendar.ts",
    "src/engine/loan/events.ts",
    { file: "src/engine/loan/pay.ts", anchor: "stepMonth", part: "a" },
    {
      file: "src/engine/loan/opening.ts",
      anchor: "plainOpening",
      part: "a",
    },
  ],
  "schedule-b": [
    {
      file: "src/engine/loan/opening.ts",
      anchor: "plainOpening",
      part: "b",
    },
    { file: "src/engine/loan/pay.ts", anchor: "stepMonth", part: "b" },
    "src/engine/loan/grid.ts",
    "src/engine/loan/queries.ts",
    "src/engine/loan/chain.ts",
    "src/engine/loan/committedDebt.ts",
  ],
  "validate-a": [
    "src/engine/validate/codes.ts",
    "src/engine/validate/check.ts",
    "src/engine/validate/assumptions.ts",
    "src/engine/validate/loanEvents.ts",
  ],
  "validate-b": [
    "src/engine/validate/loan.ts",
    "src/engine/validate/blockStarts.ts",
    "src/engine/validate/rows.ts",
    "src/engine/validate/entry.ts",
    "src/engine/validate/index.ts",
    "src/engine/validate/scenarioRules.ts",
  ],
  projections: ["src/engine/projections.ts", "src/engine/financing.ts"],
  kpis: ["src/engine/kpis.ts", "src/engine/dates.ts", "src/engine/metrics.ts"],
  rest: "rest",
};

const fileOf = (entry) => (typeof entry === "string" ? entry : entry.file);

/** Every file a named shard takes, whole or in part (the `rest` shard excluded). */
export function assignedFiles(shards = SHARDS) {
  return [
    ...new Set(
      Object.values(shards)
        .filter(Array.isArray)
        .flatMap((entries) => entries.map(fileOf)),
    ),
  ].sort();
}

/** Files split across shards, each with the shards that hold a part. */
export function splitFiles(shards = SHARDS) {
  const out = {};
  for (const [name, entries] of Object.entries(shards))
    if (Array.isArray(entries))
      for (const e of entries)
        if (typeof e !== "string") (out[e.file] ??= []).push(name);
  return out;
}

/**
 * Stryker line ranges for the two parts of `source` split at the top-level
 * `function <anchor>` (optionally exported). Throws when the anchor is missing or repeated.
 */
export function splitRanges(source, anchor, file = "source") {
  const lines = source.split("\n");
  const re = new RegExp(`^(export )?function ${anchor}\\b`);
  const hits = lines.flatMap((l, i) => (re.test(l) ? [i + 1] : []));
  if (hits.length === 0)
    throw new Error(`${file}: no top-level "function ${anchor}" to split at`);
  if (hits.length > 1)
    throw new Error(
      `${file}: "function ${anchor}" appears ${hits.length} times (lines ${hits.join(", ")})`,
    );
  const n = hits[0];
  if (n === 1)
    throw new Error(
      `${file}: "function ${anchor}" is on line 1; part a is empty`,
    );
  return { a: `${file}:1-${n - 1}`, b: `${file}:${n}-${lines.length}` };
}

/** The `mutate` list for one shard. Throws on an unknown shard or a bad anchor. */
export function mutateFor(shard, root = ROOT, shards = SHARDS) {
  const entries = shards[shard];
  if (entries === undefined)
    throw new Error(
      `unknown shard "${shard}"; expected one of ${Object.keys(shards).join(", ")}`,
    );
  if (entries === "rest")
    return [
      ENGINE_GLOB,
      `!${ENGINE_TESTS}`,
      ...assignedFiles(shards).map((f) => `!${f}`),
    ];
  return entries.map((e) => {
    if (typeof e === "string") return e;
    const source = readFileSync(join(root, e.file), "utf8");
    return splitRanges(source, e.anchor, e.file)[e.part];
  });
}

const UNDETECTED = new Set(["Survived", "NoCoverage"]);

/**
 * Stryker's mutation score over a report: detected (Killed + Timeout) over valid (detected +
 * Survived + NoCoverage). Compile and runtime errors and ignored mutants do not count.
 * Throws when no mutant is valid: a score of nothing is not a pass.
 */
export function score(report) {
  const counts = {
    mutants: 0,
    killed: 0,
    timeout: 0,
    survived: 0,
    noCoverage: 0,
    static: 0,
  };
  for (const f of Object.values(report.files))
    for (const m of f.mutants) {
      counts.mutants++;
      if (m.static) counts.static++;
      if (m.status === "Killed") counts.killed++;
      else if (m.status === "Timeout") counts.timeout++;
      else if (m.status === "Survived") counts.survived++;
      else if (m.status === "NoCoverage") counts.noCoverage++;
    }
  const detected = counts.killed + counts.timeout;
  const valid = detected + counts.survived + counts.noCoverage;
  if (valid === 0) throw new Error("no valid mutants: nothing was tested");
  return { ...counts, detected, valid, score: (100 * detected) / valid };
}

/** Every status of a mutant Stryker has finished with; `Pending` is the one it has not. */
const FINISHED = new Set([
  "Killed",
  "Timeout",
  "Survived",
  "NoCoverage",
  "CompileError",
  "RuntimeError",
  "Ignored",
]);

/** What makes one shard's report unusable: nothing tested, or a mutant without a result. */
function incomplete(shard, report) {
  const mutants = Object.values(report.files).flatMap((f) => f.mutants);
  const open = mutants.filter((m) => !FINISHED.has(m.status)).length;
  if (open > 0) return [`shard "${shard}": ${open} mutants without a result`];
  try {
    score(report);
    return [];
  } catch (e) {
    return [`shard "${shard}": ${e.message}`];
  }
}

const mutantKey = (file, m) => {
  const { start, end } = m.location;
  return `${file}@${start.line}:${start.column}-${end.line}:${end.column} ${m.mutatorName} ${m.replacement ?? ""}`;
};

/** One test across shards: its file, name and, when present, location. */
const testKey = (file, t) => {
  const loc = t.location?.start;
  return JSON.stringify([file, t.name, loc ? [loc.line, loc.column] : null]);
};

/**
 * Merges the shards' reports (`{ shard: report | undefined }`) into one. `errors` lists a
 * missing or incomplete shard, a mutant found by two shards (overlapping ranges) and a split
 * file with a part missing; the merge still returns what it could combine.
 */
export function mergeReports(reports, shards = SHARDS) {
  const errors = [];
  const files = {};
  const testFiles = {};
  const seen = new Map();
  const canonicalTests = new Map();
  let base;
  for (const shard of Object.keys(shards)) {
    const r = reports[shard];
    if (!r) {
      errors.push(`shard "${shard}": no report`);
      continue;
    }
    base ??= r;
    errors.push(...incomplete(shard, r));
    // Stryker numbers mutants and tests per run, so a raw id means something only within its
    // shard. A mutant id takes the shard as prefix; a test maps to one id per test file,
    // name and location, so a test that every shard ran appears once.
    const testId = new Map();
    for (const [file, t] of Object.entries(r.testFiles ?? {})) {
      const into = (testFiles[file] ??= { ...t, tests: [] });
      for (const test of t.tests ?? []) {
        const key = testKey(file, test);
        let canonical = canonicalTests.get(key);
        if (canonical === undefined) {
          canonical = String(canonicalTests.size);
          canonicalTests.set(key, canonical);
          into.tests.push({ ...test, id: canonical });
        }
        testId.set(test.id, canonical);
      }
    }
    const tests = (xs) =>
      xs === undefined
        ? undefined
        : xs.map((x) => testId.get(x) ?? `${shard}-${x}`);
    for (const [file, f] of Object.entries(r.files)) {
      const into = (files[file] ??= { ...f, mutants: [] });
      for (const m of f.mutants) {
        const key = mutantKey(file, m);
        const other = seen.get(key);
        if (other) {
          errors.push(
            `${key}: in shards "${other}" and "${shard}" (overlapping mutate ranges)`,
          );
          continue;
        }
        seen.set(key, shard);
        into.mutants.push({
          ...m,
          id: `${shard}-${m.id}`,
          coveredBy: tests(m.coveredBy),
          killedBy: tests(m.killedBy),
        });
      }
    }
  }
  for (const [file, parts] of Object.entries(splitFiles(shards)))
    for (const shard of parts)
      if (reports[shard] && !reports[shard].files[file])
        errors.push(
          `${file}: shard "${shard}" holds a part but reports no mutants`,
        );
  const report = {
    ...(base ?? { schemaVersion: "1.0" }),
    files,
    testFiles,
  };
  return { report, errors };
}

const pct = (s) => `${s.toFixed(2)} %`;
const row = (name, s) =>
  `| ${name} | ${s.mutants} | ${s.detected} | ${s.survived} | ${s.noCoverage} | ${pct(s.score)} |`;
const HEAD = [
  "| Mutants | Detected | Survived | No coverage | Score |",
  "| ---: | ---: | ---: | ---: | ---: |",
];

const MAX_SURVIVORS = 50;

/** The undetected mutants, one line each. */
function survivorLines(report) {
  return Object.entries(report.files).flatMap(([file, f]) =>
    f.mutants
      .filter((m) => UNDETECTED.has(m.status))
      .map(
        (m) =>
          `- \`${file}:${m.location.start.line}:${m.location.start.column}\` ${m.status} ${m.mutatorName}${m.replacement === undefined ? "" : ` → \`${String(m.replacement).replaceAll("`", "'").replaceAll("\n", " ").slice(0, 60)}\``}`,
      ),
  );
}

/** The undetected mutants for a step summary, capped at `MAX_SURVIVORS`. */
function survivors(report) {
  const all = survivorLines(report);
  const shown = all.slice(0, MAX_SURVIVORS);
  if (all.length > MAX_SURVIVORS)
    shown.push(`- … and ${all.length - MAX_SURVIVORS} more`);
  return shown;
}

/** Per-file rows of a report, files with no valid mutant skipped. */
function fileRows(report) {
  return Object.keys(report.files)
    .sort()
    .flatMap((file) => {
      try {
        return [
          row(`\`${file}\``, score({ files: { [file]: report.files[file] } })),
        ];
      } catch {
        return [];
      }
    });
}

/** Markdown for one report (a shard leg): its score, per file, and its survivors. */
export function shardSummary(name, report) {
  const s = score(report);
  return [
    `### Mutation score (${name})`,
    "",
    `${pct(s.score)}: ${s.detected} of ${s.valid} valid mutants detected; ${s.static} of ${s.mutants} mutants static.`,
    "",
    `| File ${HEAD[0]}`,
    `| --- ${HEAD[1]}`,
    ...fileRows(report),
    "",
    ...(s.survived + s.noCoverage > 0
      ? ["Undetected:", "", ...survivors(report), ""]
      : []),
  ].join("\n");
}

const combinedLine = (s) =>
  `**${pct(s.score)}** (${s.detected} of ${s.valid} valid mutants detected). ${s.static} of ${s.mutants} mutants static.`;

/**
 * Markdown for the merged run: combined score, per shard, per file, survivors, errors. With an
 * error it says INCOMPLETE and gives no combined score: a part never reads as the whole.
 */
export function mergeSummary(reports, merged, errors, shards = SHARDS) {
  const lines = ["### Mutation score (combined)", ""];
  let combined;
  try {
    combined = score(merged);
  } catch (e) {
    errors = [...errors, `combined: ${e.message}`];
  }
  const ok = errors.length === 0;
  if (ok) lines.push(combinedLine(combined), "");
  else
    lines.push(
      "**INCOMPLETE**: no combined score.",
      "",
      ...errors.map((e) => `- ${e}`),
      "",
    );
  lines.push(`| Shard ${HEAD[0]}`, `| --- ${HEAD[1]}`);
  for (const shard of Object.keys(shards)) {
    const r = reports[shard];
    if (!r) {
      lines.push(`| ${shard} | missing | | | | |`);
      continue;
    }
    try {
      lines.push(row(shard, score(r)));
    } catch (e) {
      lines.push(`| ${shard} | ${e.message} | | | | |`);
    }
  }
  lines.push(
    "",
    `| File ${HEAD[0]}`,
    `| --- ${HEAD[1]}`,
    ...fileRows(merged),
    "",
  );
  if (combined && combined.survived + combined.noCoverage > 0)
    lines.push("Undetected:", "", ...survivors(merged), "");
  return { markdown: lines.join("\n"), ok };
}

/** Under GitHub's 65,536 characters for an issue body, with room for the run line. */
export const MAX_ISSUE_CHARS = 60_000;

/**
 * The body of the `mutation` issue for a complete merged report: the combined score, the
 * score per file and every undetected mutant, cut (and counted) at `max` characters.
 */
export function issueBody(merged, max = MAX_ISSUE_CHARS) {
  const s = score(merged);
  const all = survivorLines(merged);
  const head = [
    `Mutation score of \`src/engine\`: ${combinedLine(s)}`,
    "",
    "A surviving mutant is a prompt to look, not a defect: add a test for it only when it",
    "shows a behaviour no test asserts (ADR 0299).",
    "",
    `| File ${HEAD[0]}`,
    `| --- ${HEAD[1]}`,
    ...fileRows(merged),
    "",
    all.length === 0
      ? "No mutant survived."
      : `Undetected mutants (${all.length}):`,
    "",
  ].join("\n");
  const more = (n) =>
    `- … and ${n} more (the run's \`mutation-report\` artifact)\n`;
  let body = head;
  for (const [i, line] of all.entries()) {
    const next = `${body}${i === 0 ? "\n" : ""}${line}\n`;
    if (next.length + more(all.length).length > max)
      return `${body}${i === 0 ? "\n" : ""}${more(all.length - i)}`;
    body = next;
  }
  return body;
}

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

/**
 * The shards' reports under `dir`, as CI downloads them. A missing file is left out, for
 * `mergeReports` to name; one that is no mutation report is left out with an error.
 */
export function readReports(dir, shards = SHARDS) {
  const reports = {};
  const errors = [];
  for (const shard of Object.keys(shards)) {
    const path = join(dir, `mutation-report-${shard}`, "mutation.json");
    if (!existsSync(path)) continue;
    try {
      const r = readJson(path);
      if (!Object.values(r.files).every((f) => Array.isArray(f.mutants)))
        throw new Error("a file without mutants");
      reports[shard] = r;
    } catch (e) {
      errors.push(`shard "${shard}": unreadable report (${e.message})`);
    }
  }
  return { reports, errors };
}

function main() {
  const [cmd, arg, flag, issueFile] = process.argv.slice(2);
  if (cmd === "score" && arg) {
    console.log(shardSummary(process.env.STRYKER_SHARD ?? arg, readJson(arg)));
    return;
  }
  if (cmd === "merge" && arg && flag === "--issue" && issueFile) {
    const { reports, errors: unreadable } = readReports(arg);
    const { report, errors } = mergeReports(reports);
    const { markdown, ok } = mergeSummary(reports, report, [
      ...unreadable,
      ...errors,
    ]);
    const out = join(ROOT, "reports/mutation/mutation.json");
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(report));
    if (ok) writeFileSync(issueFile, issueBody(report));
    console.log(markdown);
    process.exitCode = ok ? 0 : 1;
    return;
  }
  console.error(
    "usage: node scripts/mutation-shards.mjs merge <dir> --issue <file> | score <mutation.json>",
  );
  process.exit(2);
}

// realpath: a symlinked checkout must still run the CLI, not silently do nothing.
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
)
  main();
