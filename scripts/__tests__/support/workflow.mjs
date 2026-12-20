// The workflows as the `yaml` library reads them, for tests that check what CI runs.
import { readFileSync } from "node:fs";
import { parse } from "yaml";

/** `.github/workflows/<name>`, parsed. */
export const readWorkflow = (name) =>
  parse(
    readFileSync(
      new URL(`../../../.github/workflows/${name}`, import.meta.url),
      "utf8",
    ),
  );

/**
 * Every step of a parsed workflow, in order: the step's own keys plus `job` (its job's
 * id), `keys` (the step's keys, in order) and `lines` (its `run`, one trimmed line each,
 * blank lines dropped; `[]` for a step with no `run`).
 */
export const jobSteps = (workflow) =>
  Object.entries(workflow.jobs ?? {}).flatMap(([job, j]) =>
    (j.steps ?? []).map((step) => ({
      ...step,
      job,
      keys: Object.keys(step),
      lines: String(step.run ?? "")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
    })),
  );
