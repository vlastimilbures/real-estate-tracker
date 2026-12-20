// `pnpm check` (#461): the one gate list, its runner, the documents generated from it, and
// the documents and workflow that must agree with it.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_SLACK } from "../check-coverage-ratchet.mjs";
import {
  GATES,
  LAYOUT_TAG,
  MENU_CHANGED,
  MENU_PATHS,
  ciSteps,
  command,
  generateDocs,
  renderContributing,
  replaceBlock,
  runGates,
  select,
} from "../gates.mjs";
import { jobSteps, readWorkflow } from "./support/workflow.mjs";

const read = (file) =>
  readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const pkg = JSON.parse(read("package.json"));

/** Every command a gate stands for: its own, what it covers, what ci.yml runs for it. */
const known = (g) => [
  command(g),
  g.run,
  ...(g.covers ?? []),
  ...ciSteps(g).map((s) => s.run),
];

/** The variables `env` as a step sets them, its job's included. */
const setsEnv = (step, job, env) =>
  Object.entries(env).every(
    ([k, v]) => String(step.env?.[k] ?? job.env?.[k]) === v,
  );

/**
 * Where a parsed workflow and the list disagree: a gate (not nightly or weekly) with a
 * CI command no step runs as one of its lines, or runs without the gate's variables;
 * a job or a step with continue-on-error. `[]` when none.
 */
function ciProblems(workflow, gates = GATES) {
  const steps = jobSteps(workflow);
  const problems = [];
  for (const g of gates.filter((g) => !["nightly", "weekly"].includes(g.where)))
    for (const spec of ciSteps(g)) {
      const found = steps.filter((s) => s.lines.includes(spec.run));
      if (found.length === 0)
        problems.push(`${g.id}: no step runs \`${spec.run}\``);
      else if (
        spec.env &&
        !found.some((s) => setsEnv(s, workflow.jobs[s.job], spec.env))
      )
        problems.push(
          `${g.id}: no \`${spec.run}\` step sets ${JSON.stringify(spec.env)}`,
        );
    }
  for (const [id, job] of Object.entries(workflow.jobs))
    problems.push(
      ...jobProblems(id, job, steps),
      ...shardProblems(id, job, steps),
    );
  for (const s of steps)
    if (s.keys.includes("continue-on-error"))
      problems.push(`a step in ${s.job} has continue-on-error`);
  return problems;
}

/** The line an aggregate runs for each job it needs. */
const resultCheck = (job) => `[[ "\${{ needs.${job}.result }}" == success ]]`;

/**
 * What is wrong with a job: continue-on-error; for an aggregate (a job with `needs`), an
 * `if:` that does not start with `!cancelled()` (a failed job would skip it, and a skipped
 * required check counts as passed), or a job it needs whose result it does not check.
 */
function jobProblems(id, job, steps) {
  const problems = [];
  if ("continue-on-error" in job)
    problems.push(`job ${id} has continue-on-error`);
  const needs = [job.needs ?? []].flat();
  if (needs.length > 0 && !String(job.if).startsWith("!cancelled()"))
    problems.push(`job ${id} runs only if \`${job.if}\`, not !cancelled()`);
  const lines = steps.filter((s) => s.job === id).flatMap((s) => s.lines);
  for (const n of needs)
    if (!lines.includes(resultCheck(n)))
      problems.push(`job ${id} does not check \`${resultCheck(n)}\``);
  return problems;
}

/**
 * A job with a `matrix.shard` list must list shards 1..N for each `--shard …/N` it runs,
 * with no `include` or `exclude`: a dropped shard would quietly stop testing its screens.
 */
function shardProblems(id, job, steps) {
  const shards = job.strategy?.matrix?.shard;
  if (!shards) return [];
  const { include, exclude } = job.strategy.matrix;
  if (!Array.isArray(shards) || include || exclude)
    return [`job ${id}: shard matrix must be a plain list`];
  const counts = steps
    .filter((s) => s.job === id)
    .flatMap((s) => s.lines)
    .flatMap((l) => [...l.matchAll(/--shard [^/]+\/(\d+)/g)].map((m) => +m[1]));
  return [...new Set(counts)]
    .filter(
      (n) =>
        shards.join() !== Array.from({ length: n }, (_, i) => i + 1).join(),
    )
    .map((n) => `job ${id} runs shards [${shards}], not 1..${n}`);
}

describe("the gate list", () => {
  it("has unique ids and unique commands", () => {
    const ids = GATES.map((g) => g.id);
    const commands = GATES.map(command);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(commands).size).toBe(commands.length);
  });

  // `pnpm exec`, `pnpm audit` and `pnpm vitest` run a built-in or a binary, not a script.
  it("names only pnpm scripts that exist", () => {
    const scripts = GATES.flatMap(known)
      .flatMap((c) => c.split("&&"))
      .map((c) => c.trim().match(/^pnpm (?!exec |audit |vitest )(\S+)/)?.[1])
      .filter(Boolean);
    expect(scripts.length).toBeGreaterThan(10);
    for (const s of scripts) expect(pkg.scripts, s).toHaveProperty([s]);
  });

  it("puts every gate in one place and says why a CI gate is not local", () => {
    for (const g of GATES) {
      expect(["check", "release", "ci", "nightly", "weekly"]).toContain(
        g.where,
      );
      expect(g.what.length).toBeGreaterThan(0);
      if (g.where === "ci" || g.where === "release") expect(g.why).toBeTruthy();
    }
  });

  it("runs the check gates in order, the release adding the two audits", () => {
    expect(select().map((g) => g.id)).toEqual([
      "format",
      "typecheck",
      "lint",
      "depcruise",
      "depcruise-baseline",
      "size-baseline",
      "knip",
      "knip-prod",
      "adr",
      "test",
      "coverage-ratchet",
      "cargo-fmt",
      "clippy",
      "cargo-test",
    ]);
    expect(select({ release: true }).map((g) => g.id)).toEqual([
      ...select().map((g) => g.id),
      "audit",
      "cargo-audit",
    ]);
  });

  it("wires pnpm check and check:release to the list", () => {
    expect(pkg.scripts.check).toBe("node scripts/gates.mjs");
    expect(pkg.scripts["check:release"]).toBe(
      "node scripts/gates.mjs --release",
    );
    expect(pkg.scripts["gates:docs"]).toBe(
      "node scripts/gates.mjs --write-docs",
    );
  });

  // #619: with the default worker count the heavy engine tests time out when another
  // job runs; the hook keeps to two workers, as the full suite does.
  it("caps the pre-commit hook's vitest workers at 2", () => {
    const vitest = Object.values(pkg["lint-staged"]).filter((c) =>
      String(c).startsWith("vitest "),
    );
    expect(vitest).toEqual([
      "vitest related --run --passWithNoTests --maxWorkers=2",
    ]);
  });

  // #499: the PR gate fails only on a broken floor; the nightly run lists the floors
  // that lag by more than the slack.
  it("states the coverage ratchet's slack from check-coverage-ratchet.mjs", () => {
    const pr = GATES.find((g) => g.id === "coverage-ratchet");
    expect(pr.what).toContain("below its floor");
    expect(pr.what).not.toContain("points");
    const nightly = GATES.find((g) => g.id === "coverage-raise");
    expect(nightly.where).toBe("nightly");
    expect(nightly.run).toBe("pnpm coverage:ratchet --raise");
    expect(nightly.what).toContain(`more than ${MAX_SLACK} points below`);
  });
});

describe("runGates", () => {
  const gates = [
    { id: "a", run: "A" },
    { id: "b", run: "B", env: { TZ: "UTC" } },
    { id: "c", run: "C" },
  ];

  it("runs every gate in order and reports success", () => {
    const ran = [];
    const log = [];
    const r = runGates(gates, {
      exec: (g) => (ran.push(g.id), 0),
      log: (s) => log.push(s),
    });
    expect(r).toEqual({ ok: true });
    expect(ran).toEqual(["a", "b", "c"]);
    expect(log[1]).toContain("[2/3] b: TZ=UTC B");
    expect(log.at(-1)).toContain("all 3 gates passed");
  });

  it("stops at the first failure and names it", () => {
    const ran = [];
    const log = [];
    const r = runGates(gates, {
      exec: (g) => (ran.push(g.id), g.id === "b" ? 2 : 0),
      log: (s) => log.push(s),
    });
    expect(r).toEqual({ ok: false, failed: "b" });
    expect(ran).toEqual(["a", "b"]);
    expect(log.at(-1)).toContain('gate "b" failed (exit 2): TZ=UTC B');
  });
});

describe("the generated documents", () => {
  const sample = [
    { id: "x", run: "pnpm x", what: "x works", where: "check" },
    {
      id: "y",
      run: "grep -E 'a|b' f",
      what: "y works",
      where: "ci",
      why: "slow",
      readme: "Y",
    },
    { id: "z", run: "pnpm z", what: "z works", where: "release", why: "net" },
    { id: "n", run: "pnpm n", env: { N: "1" }, what: "n", where: "nightly" },
    { id: "w", run: "pnpm w", what: "w", where: "weekly" },
  ];

  it("CONTRIBUTING lists the local gates, then the release and CI extras, then the scheduled runs", () => {
    const md = renderContributing(sample);
    expect(md).toContain("| `pnpm x` | x works |");
    expect(md).toContain("| `pnpm z` | z works | net |");
    expect(md).toContain("| `grep -E 'a\\|b' f` | y works | slow |");
    expect(md).toContain("| `N=1 pnpm n` | n | Nightly |");
    expect(md).toContain("| `pnpm w` | w | Weekly |");
    expect(md.indexOf("pnpm z")).toBeLessThan(md.indexOf("grep"));
    expect(md.indexOf("grep")).toBeLessThan(md.indexOf("pnpm n"));
  });

  // CONTRIBUTING "Checks" is the one place every gate is listed; the README links it.
  it("CONTRIBUTING.md lists every gate once, the scheduled ones included", () => {
    const md = renderContributing();
    const contributing = read("CONTRIBUTING.md");
    for (const g of GATES) {
      const cell = `\`${command(g).replaceAll("|", "\\|")}\``;
      expect(md.split(`| ${cell} |`).length - 1, g.id).toBe(1);
      expect(contributing, g.id).toContain(cell);
    }
  });

  it("README.md carries no gates block and links CONTRIBUTING.md#checks", () => {
    const readme = read("README.md");
    expect(readme).not.toContain("<!-- gates:");
    expect(readme).toContain("(CONTRIBUTING.md#checks)");
  });

  it("replaces the text between the markers only", () => {
    const doc = "a\n<!-- gates:start -->\nold\n<!-- gates:end -->\nb\n";
    expect(replaceBlock(doc, "new")).toBe(
      "a\n<!-- gates:start -->\n\nnew\n\n<!-- gates:end -->\nb\n",
    );
  });

  it("fails when a marker is missing", () => {
    expect(() => replaceBlock("a\n<!-- gates:start -->\n", "x")).toThrow(
      /gates:end/,
    );
    expect(() => replaceBlock("<!-- gates:end -->", "x")).toThrow(
      /gates:start/,
    );
  });

  it("CONTRIBUTING.md holds the current tables (pnpm gates:docs)", async () => {
    const docs = await generateDocs();
    expect(docs.map((d) => d.file)).toEqual(["CONTRIBUTING.md"]);
    for (const d of docs) expect(d.current, d.file).toBe(d.expected);
  });
});

describe("the documents that point at the list", () => {
  it("CLAUDE.md §6 names only commands the list runs", () => {
    const section = read("CLAUDE.md").split("## 6.")[1].split("\n## ")[0];
    const done = section
      .split("\n- ")
      .find((b) => b.startsWith("A change is done"));
    const named = [...done.matchAll(/`(pnpm [^`]+)`/g)].map((m) => m[1]);
    expect(named).toEqual(
      expect.arrayContaining(["pnpm test", "pnpm typecheck", "pnpm knip"]),
    );
    const local = select().flatMap(known);
    for (const c of named.filter((c) => c !== "pnpm check"))
      expect(local, c).toContain(c);
    expect(done).toContain("Prettier");
    expect(local).toContain("pnpm exec prettier --check .");
  });

  it("the PR template names pnpm check and no other gate", () => {
    const template = read(".github/pull_request_template.md");
    expect(template).toContain("`pnpm check` passes");
    for (const g of GATES) expect(template).not.toContain(g.run);
    expect(template).not.toMatch(/`pnpm (test|lint|typecheck|knip|depcruise)`/);
  });

  it("the release script's checks are exactly pnpm check:release", () => {
    const script = read("scripts/release-macos.sh");
    const block = script.match(/step "Checks"\n([\s\S]*?)\nfi\n/)?.[1];
    expect(block?.trim()).toBe("pnpm check:release");
  });

  it("docs/release.md names pnpm check:release", () => {
    expect(read("docs/release.md")).toContain("`pnpm check:release`");
  });
});

describe("ci.yml runs every gate (read only; #459 owns the workflow)", () => {
  const ci = readWorkflow("ci.yml");
  /** A copy of ci.yml with `edit` applied to the step whose `run` has the line `line`. */
  const breakStep = (line, edit) => {
    const copy = structuredClone(ci);
    const step = jobSteps(copy).find((s) => s.lines.includes(line));
    expect(step, line).toBeDefined();
    edit(copy.jobs[step.job].steps.find((s) => s.run === step.run));
    return copy;
  };

  it("runs each gate's CI commands, with its variables, and lets none fail quietly", () => {
    expect(ciProblems(ci)).toEqual([]);
  });

  it("fails a gate whose line is gone", () => {
    const broken = breakStep("pnpm knip:prod", (s) => {
      s.run = s.run.replace("pnpm knip:prod", "true");
    });
    expect(ciProblems(broken)).toEqual([
      "knip-prod: no step runs `pnpm knip:prod`",
    ]);
  });

  it("fails a gate step with other variables", () => {
    const broken = breakStep("pnpm test", (s) => {
      s.env.TZ = "UTC";
    });
    expect(ciProblems(broken)).toEqual([
      'tz-negative: no `pnpm test` step sets {"TZ":"Pacific/Pago_Pago"}',
    ]);
  });

  it("fails continue-on-error on a step or a job", () => {
    const step = breakStep("pnpm lint", (s) => {
      s["continue-on-error"] = true;
    });
    expect(ciProblems(step)).toEqual([
      "a step in frontend-static has continue-on-error",
    ]);
    const job = structuredClone(ci);
    job.jobs.rust["continue-on-error"] = true;
    expect(ciProblems(job)).toEqual(["job rust has continue-on-error"]);
  });

  it("fails an aggregate that a failed job would skip, or that stops checking a job", () => {
    const skipped = structuredClone(ci);
    skipped.jobs.axe.if = "success()";
    expect(ciProblems(skipped)).toEqual([
      "job axe runs only if `success()`, not !cancelled()",
    ]);
    const unchecked = breakStep(resultCheck("axe-shard"), (s) => {
      s.run = "true";
    });
    expect(ciProblems(unchecked)).toEqual([
      `job axe does not check \`${resultCheck("axe-shard")}\``,
    ]);
  });

  it("fails a shard matrix that does not list every shard", () => {
    const dropped = structuredClone(ci);
    dropped.jobs["axe-shard"].strategy.matrix.shard = [1, 2];
    expect(ciProblems(dropped)).toEqual([
      "job axe-shard runs shards [1,2], not 1..6",
    ]);
  });

  it("fails a shard matrix that is not a plain list", () => {
    const excluded = structuredClone(ci);
    excluded.jobs["axe-shard"].strategy.matrix.exclude = [{ shard: 3 }];
    expect(ciProblems(excluded)).toEqual([
      "job axe-shard: shard matrix must be a plain list",
    ]);
  });

  // A miss installs the browser with its libraries, a hit the libraries alone (#496).
  it.each(["ci.yml", "e2e.yml"])(
    "%s installs the Playwright browser from a cache keyed on its version",
    (file) => {
      const steps = jobSteps(readWorkflow(file));
      const line = (l) => steps.find((s) => s.lines.includes(l));
      expect(line("pnpm exec playwright install --with-deps chromium").if).toBe(
        "steps.playwright-cache.outputs.cache-hit != 'true'",
      );
      expect(line("pnpm exec playwright install-deps chromium").if).toBe(
        "steps.playwright-cache.outputs.cache-hit == 'true'",
      );
      expect(read(`.github/workflows/${file}`)).toContain(
        "key: playwright-${{ runner.os }}-${{ steps.playwright.outputs.version }}",
      );
    },
  );

  it("selects the Czech / Russian layout screens by the harness's tag (#496)", async () => {
    const { LAYOUT_TAG: harnessTag } =
      await import("../../ux-capture/layoutScreens.ts");
    expect(LAYOUT_TAG).toBe(harnessTag);
    const i18n = GATES.find((g) => g.id === "axe-i18n");
    expect(i18n.run).toContain(`--grep ${harnessTag} `);
    expect(ciSteps(i18n)[0].run).toMatch(new RegExp(`--grep ${harnessTag}$`));
    expect(read(".github/workflows/ci.yml")).toContain(
      `--grep ${harnessTag}\n`,
    );
  });
});

// The owner, 2026-11-27: the macOS menu job does its work only when the built menu can
// change, and is a required check, so the job always runs and reports; its steps wait on
// a path check, and a push to main always runs the test.
describe("the macOS menu job runs its test only when the menu can change", () => {
  const ci = read(".github/workflows/ci.yml");
  const all = jobSteps(readWorkflow("ci.yml"));
  const steps = all.filter((s) => s.job === "rust-macos");
  const check = steps.find((s) => s.lines[0] === "paths=(");

  it("pins the paths that can change the built menu", () => {
    expect(MENU_PATHS).toEqual([
      ".github/workflows/ci.yml",
      "rust-toolchain.toml",
      "src-tauri/Cargo.lock",
      "src-tauri/Cargo.toml",
      "src-tauri/icons/menu-settings@2x.rgba",
      "src-tauri/src/menu.rs",
      "src-tauri/tests/menu_built.rs",
      "src-tauri/tests/menu_built.txt",
    ]);
  });

  it("lets only the menu test wait on the path check", () => {
    expect(MENU_CHANGED).toBe("steps.menu-paths.outputs.changed == 'true'");
    for (const s of all)
      if (s.job !== "rust-macos") expect(s.if, s.name).not.toBe(MENU_CHANGED);
  });

  it("checks exactly those paths, first, and gates every later step on it", () => {
    expect(check, "the path check step").toBeDefined();
    expect(check.keys).toEqual(["name", "id", "env", "run"]);
    expect(check.if).toBeUndefined();
    expect(check.env).toEqual({ EVENT: "${{ github.event_name }}" });
    expect(check.lines.slice(1, MENU_PATHS.length + 2)).toEqual([
      ...MENU_PATHS,
      ")",
    ]);
    const [checkout, ...rest] = steps;
    expect(checkout.keys).toEqual(["uses", "with"]);
    expect(rest[0]).toBe(check);
    expect(rest.length).toBeGreaterThan(1);
    for (const s of rest.slice(1)) expect(s.if, s.lines[0]).toBe(MENU_CHANGED);
    // HEAD^1 of the pull request's merge commit is the base branch.
    const job = ci.split("\n  rust-macos:\n")[1].split("\n  # ──")[0];
    expect(job).toContain("        with:\n          fetch-depth: 2\n");
  });

  // menu-paths.test.mjs runs the check itself.
});
