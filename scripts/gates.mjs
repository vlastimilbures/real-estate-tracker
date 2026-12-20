// The one list of gates (#461): what a change must pass, where each gate runs, and the
// command that runs it. `pnpm check` runs the local gates in order and stops at the first
// failure; `pnpm check:release` adds the two dependency audits (scripts/release-macos.sh).
// The gate tables in CONTRIBUTING.md and README.md are generated from this list
// (`pnpm gates:docs`), and scripts/__tests__/gates.test.mjs checks them, CLAUDE.md §6, the
// PR template, the release script and ci.yml against it.
//
//   node scripts/gates.mjs               run the check gates
//   node scripts/gates.mjs --release     … and the two dependency audits
//   node scripts/gates.mjs --list        print the gates it would run
//   node scripts/gates.mjs --write-docs  regenerate the CONTRIBUTING.md and README.md tables
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { format, resolveConfig } from "prettier";
import { MAX_SLACK } from "./check-coverage-ratchet.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

/**
 * One gate. `where`: `check` runs in `pnpm check` and CI; `release` also in
 * `pnpm check:release` and CI; `ci` in CI only (`why` says why it is not local);
 * `nightly` in the nightly workflow, `weekly` in its weekly schedule. `covers`: commands
 * this gate already runs, so they are not gates of their own. `ci`: the steps ci.yml runs
 * for it, each `{ run, env }` with the exact shell line and the step's variables, when not
 * `{ run, env }` of the gate itself, and `dir` its `working-directory` when not the
 * repository root. `env`: variables set for the command. `readme`: text for the README
 * table.
 */
// The axe runs as ci.yml sets them up: the run id names the folder axe-check reads.
const AXE_EN = {
  UX_RUN_ID: "ci",
  UX_LANG: "en",
  UX_THEME: "both",
  UX_VIEWPORT: "1280x800,min",
};
const AXE_I18N = {
  UX_RUN_ID: "ci-i18n",
  UX_LANG: "cs,ru",
  UX_THEME: "light",
  UX_VIEWPORT: "1280x800,1200x800,min",
};
// The layout screens' tag: ux-capture/layoutScreens.ts lists them and fails the run when
// one is missing (#496).
export const LAYOUT_TAG = "@layout-i18n";

export const GATES = [
  {
    id: "format",
    run: "pnpm exec prettier --check .",
    what: "Prettier formatting",
    where: "check",
    readme: "Prettier formatting",
  },
  {
    id: "typecheck",
    run: "pnpm typecheck",
    what: "TypeScript strict: the app, the strict config, ux-capture and the Node config",
    where: "check",
    readme: "TypeScript strict",
  },
  {
    id: "lint",
    run: "pnpm lint",
    what: "ESLint with zero warnings (engine purity, function sizes #456); comment references (#457); stylesheets (lint:css)",
    where: "check",
    readme:
      "ESLint with zero warnings, incl. engine-purity rules; function sizes; comment references; stylesheets",
  },
  {
    id: "depcruise",
    run: "pnpm depcruise",
    what: "layer rules, no runtime cycles",
    where: "check",
    readme: "Layer map and cycles",
  },
  {
    id: "depcruise-baseline",
    run: "pnpm depcruise:baseline-check",
    what: "the layer-violation baseline never grows against origin/main",
    where: "check",
    readme: "The layer-violation baseline never grows",
  },
  {
    id: "size-baseline",
    run: "pnpm lint:size:baseline-check",
    what: "the function-size baseline never grows against origin/main",
    where: "check",
    readme: "The function-size baseline never grows",
  },
  {
    id: "knip",
    run: "pnpm knip",
    what: "no unused files, exports or dependencies",
    where: "check",
    readme: "Unused files, exports and dependencies",
  },
  {
    id: "knip-prod",
    run: "pnpm knip:prod",
    what: "the shipped app only: an export only tests use is dead",
    where: "check",
    readme: "The same for the shipped app: an export only tests use is dead",
  },
  {
    id: "adr",
    run: "pnpm adr:check",
    what: "the ADR index is current, Amends / Supersedes links paired",
    where: "check",
    readme: "ADR index current, links paired",
  },
  {
    id: "test",
    run: "pnpm test:coverage",
    what: "full suite + per-folder coverage floors (includes test:parity)",
    where: "check",
    covers: ["pnpm test", "pnpm test:parity"],
    readme:
      "Vitest tests with per-folder coverage floors, incl. the parity targets (±1 Kč, ±0.0001)",
  },
  {
    id: "coverage-ratchet",
    run: "pnpm coverage:ratchet",
    what: "no folder's measured coverage below its floor",
    where: "check",
    readme: "No folder's coverage below its floor",
  },
  {
    id: "cargo-fmt",
    run: "cargo fmt --check --manifest-path src-tauri/Cargo.toml",
    what: "Rust formatting",
    where: "check",
    readme: "Rust formatting",
  },
  {
    id: "clippy",
    run: "cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings",
    what: "Rust lints, warnings are errors",
    where: "check",
    readme: "Rust lints, warnings are errors",
  },
  {
    id: "cargo-test",
    run: "cargo test --manifest-path src-tauri/Cargo.toml",
    what: "Rust integration tests",
    where: "check",
    readme: "Rust integration tests",
  },
  {
    id: "audit",
    run: "pnpm audit --prod --audit-level=high",
    what: "production dependencies have no high advisory",
    where: "release",
    why: "needs the network, and a new advisory fails a change that did not cause it",
    readme: "Production npm dependencies have no high advisory",
  },
  {
    id: "cargo-audit",
    run: "(cd src-tauri && cargo audit)",
    what: "Rust dependencies have no advisory (ignores in src-tauri/.cargo/audit.toml)",
    where: "release",
    ci: [{ run: "cargo audit", dir: "src-tauri" }],
    why: "needs the network, and a new advisory fails a change that did not cause it",
    readme: "Rust dependencies have no advisory",
  },
  {
    id: "build",
    run: "pnpm exec vite build",
    what: "the production frontend build",
    where: "ci",
    why: "slow; the release builds the app anyway",
    readme: "The production frontend build",
  },
  {
    id: "no-sql-js",
    // As ci.yml: grep's 1 (no match) passes; 0 (a match) and 2 (no dist/assets) fail.
    run: "status=0; grep -rlE 'sql-wasm|initSqlJs' dist/assets || status=$?; [ $status = 1 ]",
    what: "sql.js stays out of the bundle (no match passes; a match or no dist/assets fails)",
    ci: [
      { run: "grep -rlE 'sql-wasm|initSqlJs' dist/assets || status=$?" },
      { run: "[[ $status == 1 ]]" },
    ],
    where: "ci",
    why: "needs the build; scripts/release-macos.sh checks its own bundle",
    readme: "sql.js (E2E only) stays out of the app bundle",
  },
  {
    id: "tz-negative",
    run: "pnpm test",
    env: { TZ: "Pacific/Pago_Pago" },
    what: "the suite in UTC−11",
    where: "ci",
    why: "a second full run of the suite",
    readme: "The suite in a negative time zone",
  },
  {
    id: "tz-positive",
    run: "pnpm vitest run src/lib src/ui src/state",
    env: { TZ: "Pacific/Kiritimati" },
    what: "the layers that read local time, in UTC+14",
    where: "ci",
    why: "a second run of those tests",
    readme: "The layers that read local time, in a positive time zone",
  },
  {
    id: "axe",
    run: "pnpm ux:capture && pnpm ux:axe-check ci",
    env: AXE_EN,
    what: "axe scan of every captured screen: English, light and dark, two window sizes (ADR 0078)",
    where: "ci",
    ci: [
      { run: "pnpm ux:capture --shard ${{ matrix.shard }}/6", env: AXE_EN },
      { run: "pnpm ux:axe-check ci" },
    ],
    why: "slow (six CI shards); run it after UI work",
    readme:
      "axe scan of every screen: English, light and dark, two window sizes",
  },
  {
    id: "axe-i18n",
    run: `pnpm ux:capture --grep ${LAYOUT_TAG} && pnpm ux:axe-check ci-i18n`,
    env: AXE_I18N,
    what: "the layout screens in Czech and Russian: nothing clipped or covered, axe clean (ADR 0158)",
    where: "ci",
    ci: [
      {
        run: `pnpm ux:capture --shard \${{ matrix.shard }}/6 --grep ${LAYOUT_TAG}`,
        env: AXE_I18N,
      },
      { run: "pnpm ux:axe-check ci-i18n" },
    ],
    why: "slow (six CI shards); run it after UI work",
    readme: "The layout screens in Czech and Russian, three window sizes",
  },
  {
    id: "vendored-sqlx",
    run: "bash scripts/check-vendored-sqlx-sqlite.sh",
    what: "Cargo.lock uses the vendored sqlx-sqlite, crates.io 0.8.6 plus one line (ADR 0196)",
    where: "ci",
    why: "downloads the published crate",
    readme:
      "Cargo.lock uses the vendored sqlx-sqlite, which differs from crates.io by one line",
  },
  {
    id: "cargo-build",
    run: "cargo build --manifest-path src-tauri/Cargo.toml",
    what: "the Rust shell builds",
    where: "ci",
    why: "the release builds the app anyway",
    readme: "The Rust shell builds",
  },
  {
    id: "menu-macos",
    run: "cargo test --manifest-path src-tauri/Cargo.toml --test menu_built",
    what: "the AppKit menu as built matches src-tauri/tests/menu_built.txt, on a macOS runner (fails if it skips)",
    where: "ci",
    ci: [
      {
        run: 'cargo test --manifest-path src-tauri/Cargo.toml --test menu_built | tee "$log"',
      },
      {
        run: "if ! grep -qE '^menu_built: [0-9]+ lines match$' \"$log\"; then",
      },
    ],
    why: "`pnpm check` runs it on a Mac (cargo test); the Linux CI runner skips it",
    readme: "The AppKit menu as built matches its pin, on macOS",
  },
  {
    id: "mutation",
    run: "pnpm mutation",
    what: "Stryker mutation score on the engine",
    where: "weekly",
    readme: "Stryker mutation score on the engine",
  },
  {
    id: "bench",
    run: "pnpm bench --outputJson bench.json && pnpm bench:check bench.json",
    what: "engine performance budgets (`pnpm bench:check`)",
    where: "nightly",
    readme: "Engine performance budgets, checked by `pnpm bench:check`",
  },
  {
    id: "properties",
    run: "pnpm exec vitest run",
    env: { FC_RUNS: "2000" },
    what: "every fast-check property test with a new seed",
    where: "nightly",
    readme: "Every fast-check property test with a new seed each night",
  },
  {
    id: "coverage-raise",
    run: "pnpm coverage:ratchet --raise",
    what: `lists, in one issue, each coverage floor more than ${MAX_SLACK} points below measured`,
    where: "nightly",
    readme: `One issue lists each coverage floor more than ${MAX_SLACK} points below measured`,
  },
  {
    id: "e2e",
    run: "pnpm test:e2e",
    what: "Playwright smoke tests (optional, ADR 0006; e2e.yml)",
    where: "nightly",
    readme: "Playwright smoke tests (optional, ADR 0006; `e2e.yml`)",
  },
];

/** The gates `pnpm check` runs, in order; `release` appends the dependency audits. */
export function select({ release = false } = {}, gates = GATES) {
  return gates.filter(
    (g) => g.where === "check" || (release && g.where === "release"),
  );
}

/** The command as typed in a shell, its variables first. */
export function command(gate) {
  const env = Object.entries(gate.env ?? {}).map(([k, v]) => `${k}=${v}`);
  return [...env, gate.run].join(" ");
}

function shell(gate) {
  const r = spawnSync(gate.run, {
    shell: true,
    stdio: "inherit",
    cwd: ROOT,
    env: { ...process.env, ...gate.env },
  });
  return r.status ?? 1;
}

/** Runs `gates` in order and stops at the first failure: `{ ok, failed? }`. */
export function runGates(gates, { exec = shell, log = console.log } = {}) {
  for (const [i, gate] of gates.entries()) {
    log(`\n==> [${i + 1}/${gates.length}] ${gate.id}: ${command(gate)}`);
    const status = exec(gate);
    if (status !== 0) {
      log(`\ngate "${gate.id}" failed (exit ${status}): ${command(gate)}`);
      return { ok: false, failed: gate.id };
    }
  }
  log(`\nall ${gates.length} gates passed`);
  return { ok: true };
}

// The macOS menu test runs when its job's path check says a menu input changed: on a
// pull request, one of `MENU_PATHS`; on a push to main, always (owner, 2026-11-27). The
// job itself always runs, so its required check always reports.
export const MENU_CHANGED = "steps.menu-paths.outputs.changed == 'true'";
// What can change the built menu: the menu, its Settings icon, its test and pin, the tauri / muda / objc2
// versions, the toolchain, and the workflow that holds the job.
export const MENU_PATHS = [
  ".github/workflows/ci.yml",
  "rust-toolchain.toml",
  "src-tauri/Cargo.lock",
  "src-tauri/Cargo.toml",
  "src-tauri/icons/menu-settings@2x.rgba",
  "src-tauri/src/menu.rs",
  "src-tauri/tests/menu_built.rs",
  "src-tauri/tests/menu_built.txt",
];

/**
 * The ci.yml steps a gate stands for: exact shell lines with their step `env` and, when
 * not the repository root, their `dir`.
 */
export const ciSteps = (g) => g.ci ?? [{ run: g.run, env: g.env }];

const code = (s) => `\`${s.replaceAll("|", "\\|")}\``;

/** The CONTRIBUTING.md block: the local gates, the release extras, what only CI runs. */
export function renderContributing(gates = GATES) {
  const table = (rows) => [
    "| Command | What it checks | Why not in `pnpm check` |",
    "| --- | --- | --- |",
    ...rows.map((g) => `| ${code(command(g))} | ${g.what} | ${g.why} |`),
  ];
  return [
    "| `pnpm check` runs | What it checks |",
    "| --- | --- |",
    ...select({}, gates).map((g) => `| ${code(command(g))} | ${g.what} |`),
    "",
    "`pnpm check:release` adds the dependency audits, which CI runs too:",
    "",
    ...table(gates.filter((g) => g.where === "release")),
    "",
    "CI also runs:",
    "",
    ...table(gates.filter((g) => g.where === "ci")),
  ].join("\n");
}

const RUNS = {
  check: "`pnpm check`, CI",
  release: "`pnpm check:release`, CI",
  ci: "CI",
  nightly: "Nightly",
  weekly: "Weekly",
};

/** The README.md table: every gate, with where it runs. */
export function renderReadme(gates = GATES) {
  return [
    "| Command | Checks | Runs in |",
    "| --- | --- | --- |",
    ...gates.map(
      (g) =>
        `| ${code(command(g))} | ${g.readme ?? g.what} | ${RUNS[g.where]} |`,
    ),
  ].join("\n");
}

/** `text` with the lines between `<!-- name:start -->` and `<!-- name:end -->` replaced. */
export function replaceBlock(text, body, name = "gates") {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const i = text.indexOf(start);
  const j = text.indexOf(end);
  if (i < 0 || j < i) throw new Error(`needs ${start} … ${end}`);
  return `${text.slice(0, i + start.length)}\n\n${body}\n\n${text.slice(j)}`;
}

/** The two documents as they are and as the list says they should be (formatted). */
export async function generateDocs(root = ROOT, gates = GATES) {
  const docs = [
    ["CONTRIBUTING.md", renderContributing(gates)],
    ["README.md", renderReadme(gates)],
  ];
  return Promise.all(
    docs.map(async ([file, body]) => {
      const path = `${root}${file}`;
      const current = readFileSync(path, "utf8");
      const expected = await format(replaceBlock(current, body), {
        ...(await resolveConfig(path)),
        filepath: path,
      });
      return { file, path, current, expected };
    }),
  );
}

async function main(args) {
  if (args.includes("--write-docs")) {
    for (const d of await generateDocs())
      if (d.current !== d.expected) {
        writeFileSync(d.path, d.expected);
        console.log(`${d.file}: gate table written`);
      } else console.log(`${d.file}: gate table is current`);
    return 0;
  }
  const gates = select({ release: args.includes("--release") });
  if (args.includes("--list")) {
    for (const g of gates) console.log(`${g.id.padEnd(20)}${command(g)}`);
    return 0;
  }
  return runGates(gates).ok ? 0 : 1;
}

// realpath: a symlinked checkout must still run the CLI, not silently do nothing.
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
)
  process.exit(await main(process.argv.slice(2)));
