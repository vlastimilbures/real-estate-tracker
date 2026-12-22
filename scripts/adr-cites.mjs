// The ADR cites `pnpm adr:check` checks. Every `ADR nnnn` in the app's source, the capture
// harness and the living docs has a file in docs/adr. It is a plain text search, so a cite
// in a string counts too. A living doc must also not cite an ADR whose status is
// "Superseded by NNNN": it cites the record that states the rule now. Code may. A
// `Decisions:` paragraph in a living doc (up to the next blank line) lists ADRs as bare
// numbers, `ADR 0003, 0058 and 0081`, so every four-digit number in it is a cite, except one
// in a path, file name or date. The append-only history (the ADRs, the wording log, the
// review records, the changelog) is not read.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const CODE = /^(?:src|src-tauri\/src|ux-capture)\/.+\.(?:tsx?|css|rs)$/;
const TOP_FILES = new Set([
  "README.md",
  "CONTRIBUTING.md",
  "SPEC.md",
  "SECURITY.md",
  "AGENTS.md",
  "CLAUDE.md",
  "ux-capture/README.md",
]);
const LIVING =
  /^(?:docs\/(?!adr\/|reviews\/|decisions\/).+\.md|\.claude\/rules\/[^/]+\.md|\.claude\/skills\/.+\/SKILL\.md)$/;
const isLivingDoc = (path) => TOP_FILES.has(path) || LIVING.test(path);

/** An ADR cite, the number possibly on the next line. */
const CITE = /\bADR\s+(\d{4})\b/g;
const DECISIONS = /^[ \t]*Decisions:[^\n]*(?:\n(?!\s*(?:\n|$))[^\n]*)*/gm;
/** A four-digit number in a `Decisions:` paragraph; not part of a path, file name or date. */
const LISTED = /(?<![\w/.-])\d{4}(?![\w-])/g;

/** The refused cites in one file: `{ path, line, message }`, in text order. `adrs` maps each
 *  ADR number with a file to the one that supersedes it in full, or null. */
export function citeProblems(text, path, adrs) {
  const living = isLivingDoc(path);
  // By position of the number, so a first id after `ADR` in a list counts once.
  const cites = new Map();
  for (const m of text.matchAll(CITE))
    cites.set(m.index + m[0].length - 4, { id: m[1], at: m.index });
  if (living)
    for (const p of text.matchAll(DECISIONS))
      for (const m of p[0].matchAll(LISTED)) {
        const at = p.index + m.index;
        if (!cites.has(at)) cites.set(at, { id: m[0], at });
      }
  return [...cites.values()]
    .sort((a, b) => a.at - b.at)
    .flatMap(({ id, at }) => {
      const by = adrs.get(id);
      const message = !adrs.has(id)
        ? `ADR ${id} has no file in docs/adr`
        : living && by
          ? `ADR ${id} is superseded by ADR ${by}: cite the current record`
          : null;
      const line = text.slice(0, at).split("\n").length;
      return message ? [{ path, line, message }] : [];
    });
}

/** The files the check reads, tracked or new: git leaves out ignored local notes, which
 *  never reach CI. */
function citingFiles(root) {
  // No inherited GIT_* (a hook or `rebase --exec` sets GIT_DIR): git reads `root` (#589).
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")),
  );
  // `-z`: NUL-separated and never quoted, so a non-ASCII name comes back as given.
  const args = ["ls-files", "-z", "--cached", "--others", "--exclude-standard"];
  const out = execFileSync("git", args, {
    cwd: root,
    env,
    encoding: "utf8",
    maxBuffer: 1 << 26,
  });
  return [...new Set(out.split("\0"))].filter(
    (p) => (CODE.test(p) || isLivingDoc(p)) && existsSync(join(root, p)),
  );
}

/** Every refused cite in the repository at `root`, and the files read. `adrs`: the parsed
 *  records (`parseAdr` in adr-index.mjs). */
export function checkCites(adrs, root = ROOT) {
  const known = new Map(adrs.map((a) => [a.number, a.supersededBy]));
  const paths = citingFiles(root);
  const problems = paths.flatMap((p) =>
    citeProblems(readFileSync(join(root, p), "utf8"), p, known),
  );
  return { paths, problems };
}
