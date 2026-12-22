// Generates docs/adr/README.md (all but its "Writing a new ADR" section) and
// docs/adr/legacy-ids.md from the ADR headers, and checks
// the headers (ADR 0152): heading, Status, Date, links to existing ADRs, and both sides of
// every Amends / Amended-by, Supersedes / Superseded-by and Supersedes in part /
// Superseded in part by link. From ADR 0272 on, every record also names its Trigger and
// Likelihood (ADR 0272); older records are not checked for them. An optional Topic line
// (`Area: subject`) places the record under its area in the index.
// `pnpm adr:index` writes the index; `pnpm adr:check` (CI) fails on errors, on drift and on
// a refused ADR cite in the source or the living docs (adr-cites.mjs).
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { format, resolveConfig } from "prettier";
import { checkCites } from "./adr-cites.mjs";

const DIR = fileURLToPath(new URL("../docs/adr/", import.meta.url));
const STATUS =
  /^(Proposed|Accepted|Accepted \(owner-delegated, night run \d{4}-\d{2}-\d{2}; owner review pending\)|Rejected|Superseded by (0\d{3}))$/;
// ADR numbers stay below 1000, so a 4-digit number starting with 0 is an ADR, not a year.
const ADR_REF = /\b0\d{3}\b/g;
// Programme IDs count only on `Source IDs`; free-text lines contribute issue numbers.
const ID = /\b(?:DR|UX|D|J|Q|F)-\d+\b|(?<!PR )#\d+\b/g;
const ISSUE = /(?<!PR )#\d+\b/g;
// A misspelt key (say `Amended-by`) would hide a link from the check, so keys are a closed set.
const KEYS = new Set([
  "Status",
  "Date",
  "Source",
  "Source IDs",
  "Supersedes",
  "Supersedes in part",
  "Superseded in part by",
  "Amends",
  "Amended by",
  "Amended",
  "Replaces",
  "Related",
  "Builds on",
  "Extends",
  "Completes",
  "Implementation",
  "Topic",
  "Trigger",
  "Likelihood",
]);
// ADR 0272: the first record that must carry Trigger and Likelihood.
const FIRST_WITH_LIKELIHOOD = "0272";
const LIKELIHOOD = /^(routine|plausible|rare|practically never|n\/a)\b/;

const unique = (xs) => [...new Set(xs)];

/** Header fields of one ADR file: the bullets up to the first `## `, continuation lines joined. */
function headerFields(file, lines, errors) {
  const fields = [];
  for (const line of lines.slice(1)) {
    if (line.startsWith("## ")) break;
    const m = line.match(/^- ([A-Za-z ]+):\s*(.*)$/);
    if (m) {
      if (!KEYS.has(m[1])) errors.push(`${file}: unknown header key "${m[1]}"`);
      fields.push({ key: m[1], value: m[2] });
    } else if (line.startsWith("- "))
      errors.push(`${file}: header line is not "- Key: value": ${line}`);
    else if (/^\s+\S/.test(line) && fields.length > 0)
      fields[fields.length - 1].value += ` ${line.trim()}`;
  }
  return fields;
}

/** ADR 0272: Trigger and a Likelihood level (or n/a when the record adds no handling). */
function checkLikelihood(file, values, errors) {
  for (const key of ["Trigger", "Likelihood"])
    if (values(key).length === 0)
      errors.push(
        `${file}: no ${key} line (required from ADR ${FIRST_WITH_LIKELIHOOD} on)`,
      );
  const likelihood = values("Likelihood")[0];
  if (likelihood !== undefined && !LIKELIHOOD.test(likelihood))
    errors.push(
      `${file}: Likelihood "${likelihood}" does not start with routine, plausible, rare, practically never or n/a`,
    );
}

/** Parses one ADR file. `errors` holds problems local to the file. */
export function parseAdr(file, text) {
  const number = file.slice(0, 4);
  const lines = text.split("\n");
  const errors = [];
  const heading = lines[0].match(/^# (\d{4})\. (.+)$/);
  if (!heading || heading[1] !== number)
    errors.push(`${file}: the heading must be "# ${number}. Title"`);
  const fields = headerFields(file, lines, errors);
  const values = (key) =>
    fields.filter((f) => f.key === key).map((f) => f.value);
  const refs = (key) =>
    unique(values(key).flatMap((v) => v.match(ADR_REF) ?? [])).filter(
      (n) => n !== number,
    );

  const status = values("Status")[0];
  const s = status?.match(STATUS);
  if (status === undefined) errors.push(`${file}: no Status line`);
  else if (!s)
    errors.push(
      `${file}: Status "${status}" is not Proposed, Accepted, Accepted (owner-delegated, night run YYYY-MM-DD; owner review pending), Rejected or Superseded by NNNN`,
    );
  if (values("Date").length === 0) errors.push(`${file}: no Date line`);
  // `Amends` may cite SPEC sections alone; these keys exist only to link ADRs.
  for (const key of [
    "Supersedes",
    "Supersedes in part",
    "Superseded in part by",
    "Amended by",
  ])
    if (values(key).length > 0 && refs(key).length === 0)
      errors.push(`${file}: "${key}" names no other ADR (NNNN)`);

  if (number >= FIRST_WITH_LIKELIHOOD) checkLikelihood(file, values, errors);

  const followUps = [...text.matchAll(/^- \*\*(D-\d+)\*\*/gm)].map((m) => m[1]);
  const ids = unique([
    ...values("Source IDs").flatMap((v) => v.match(ID) ?? []),
    ...["Source", "Amended"]
      .flatMap(values)
      .flatMap((v) => v.match(ISSUE) ?? []),
    ...followUps,
  ]);

  return {
    number,
    file,
    title: heading ? heading[2] : "",
    topic: values("Topic")[0] ?? "",
    trigger: values("Trigger")[0] ?? "",
    likelihood: values("Likelihood")[0] ?? "",
    status: status ?? "",
    supersededBy: s?.[2] ?? null,
    amends: refs("Amends"),
    amendedBy: refs("Amended by"),
    supersedes: refs("Supersedes"),
    supersedesInPart: refs("Supersedes in part"),
    supersededInPartBy: refs("Superseded in part by"),
    ids,
    errors,
  };
}

/** All errors across the ADR set: duplicates, then links, then per-file problems. */
export function checkAdrs(adrs) {
  const errors = [];
  const byNumber = new Map();
  for (const a of adrs) {
    const seen = byNumber.get(a.number);
    if (seen) errors.push(`${a.number} is used twice: ${seen.file}, ${a.file}`);
    else byNumber.set(a.number, a);
  }
  const link = (a, targets, verb, paired, other) => {
    for (const t of targets) {
      const b = byNumber.get(t);
      if (!b) errors.push(`${a.number} ${verb} ${t}, which does not exist`);
      else if (!paired(b))
        errors.push(`${a.number} ${verb} ${t}, but ${t} ${other}`);
    }
  };
  for (const a of adrs) {
    link(
      a,
      a.amends,
      "amends",
      (b) => b.amendedBy.includes(a.number),
      `has no Amended by ${a.number}`,
    );
    link(
      a,
      a.amendedBy,
      "says Amended by",
      (b) => b.amends.includes(a.number),
      `has no Amends ${a.number}`,
    );
    link(
      a,
      a.supersedes,
      "supersedes",
      (b) => b.supersededBy === a.number,
      `is not Superseded by ${a.number}`,
    );
    link(
      a,
      a.supersededBy ? [a.supersededBy] : [],
      "is Superseded by",
      (b) => b.supersedes.includes(a.number),
      `has no Supersedes ${a.number}`,
    );
    link(
      a,
      a.supersedesInPart,
      "supersedes in part",
      (b) => b.supersededInPartBy.includes(a.number),
      `has no Superseded in part by ${a.number}`,
    );
    link(
      a,
      a.supersededInPartBy,
      "says Superseded in part by",
      (b) => b.supersedesInPart.includes(a.number),
      `has no Supersedes in part ${a.number}`,
    );
  }
  return [...errors, ...adrs.flatMap((a) => a.errors)];
}

const cell = (s) => s.replaceAll("|", "\\|");
const list = (xs) => [...xs].sort().join(", ");
const byNum = (a, b) => a.number.localeCompare(b.number);
const link = (a) => `[${a.number}](${a.file})`;

const OTHER = "Other";
const SUPERSEDED = "Superseded records";
const GENERATED = ["README.md", "legacy-ids.md"];
/** A problem in the docs/adr files that `run` reports as a message, not a stack trace. */
class UsageError extends Error {}
const MISSING_README =
  'docs/adr/README.md is missing: restore it from git; its "## Writing a new ADR" section is written by hand';

/** The area of a Topic line: the text before its first colon. */
const topicArea = (topic) => topic.split(":")[0].trim();
/** The links searched, in order, for an area when a record has no Topic line. */
const AREA_LINKS = [
  (a) => (a.supersededBy ? [a.supersededBy] : []),
  (a) => a.supersededInPartBy,
  (a) => a.amendedBy,
  (a) => a.amends,
  (a) => a.supersedes,
  (a) => a.supersedesInPart,
];

/** A record's area: its own Topic's, else the first linked record's own Topic's, else Other. */
export function areaOf(adr, byNumber) {
  if (adr.topic) return topicArea(adr.topic);
  for (const links of AREA_LINKS)
    for (const n of [...links(adr)].sort()) {
      const topic = byNumber.get(n)?.topic;
      if (topic) return topicArea(topic);
    }
  return OTHER;
}

/** GitHub's heading anchor. */
const anchor = (heading) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .replaceAll(" ", "-");

function statusText(a) {
  return [
    a.status,
    a.supersededInPartBy.length > 0 &&
      `partly superseded by ${list(a.supersededInPartBy)}`,
    a.amendedBy.length > 0 && `amended by ${list(a.amendedBy)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** One table; `topic` gives the Topic cell of a record. */
function table(adrs, topic) {
  return [
    "| ADR | Title | Topic | Status |",
    "| --- | --- | --- | --- |",
    ...adrs.map(
      (a) =>
        `| ${link(a)} | ${cell(a.title)} | ${cell(topic(a))} | ${statusText(a)} |`,
    ),
  ];
}

/** The active records by area, areas in name order and Other last. */
function groupByArea(adrs) {
  const byNumber = new Map(adrs.map((a) => [a.number, a]));
  const groups = new Map();
  for (const a of adrs.filter((x) => !x.supersededBy).sort(byNum)) {
    const area = areaOf(a, byNumber);
    groups.set(area, [...(groups.get(area) ?? []), a]);
  }
  const names = [...groups.keys()]
    .filter((n) => n !== OTHER)
    .sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  if (groups.has(OTHER)) names.push(OTHER);
  return names.map((name) => ({ name, adrs: groups.get(name) }));
}

/** The index body: a contents line, one table per area, then the superseded records
 *  collapsed (unformatted Markdown; the README keeps it out of Prettier's column padding). */
export function renderIndex(adrs) {
  const groups = groupByArea(adrs);
  const superseded = adrs.filter((a) => a.supersededBy).sort(byNum);
  const contents = [...groups, { name: SUPERSEDED, adrs: superseded }]
    .map((g) => `[${g.name}](#${anchor(g.name)}) (${g.adrs.length})`)
    .join(" · ");
  const subject = (a) => a.topic.split(":").slice(1).join(":").trim();
  const count = superseded.length;
  return [
    `Areas: ${contents}`,
    ...groups.flatMap((g) => [
      "",
      `### ${g.name}`,
      "",
      ...table(g.adrs, subject),
    ]),
    "",
    `### ${SUPERSEDED}`,
    "",
    "<details>",
    `<summary>${count} superseded record${count === 1 ? "" : "s"}</summary>`,
    "",
    ...table(superseded, (a) => a.topic),
    "",
    "</details>",
  ].join("\n");
}

const README_HEAD = `# Architecture Decision Records

Each file records one decision: its context, the decision itself and its consequences. The
[index](#index) groups them by area. The legacy programme ids (\`D-nn\`, \`J-nn\`, \`Q-nn\` and
others), how they map to ADR numbers, and each ADR's source ids are in
[legacy-ids.md](legacy-ids.md).

\`pnpm adr:index\` generates this file from the ADR headers (ADR 0152), all but the "Writing a
new ADR" section, which is edited by hand.`;

const INDEX_HEAD = `## Index

Generated by \`pnpm adr:index\` from the ADR headers (ADR 0152); do not edit it by hand. A
record sits under the area of its \`Topic:\` line (the text before the first colon), and the
Topic column shows the rest. A record without a Topic line takes the area of the first linked
record that has one (looking at superseded by, superseded in part by, amended by, amends,
supersedes and supersedes in part, in that order); the rest are under Other. Superseded
records are collapsed at the end. Status shows the ADR's own status, the ADRs that supersede
part of it and the ADRs that amend it.`;

const WRITING = "## Writing a new ADR";
const INDEX = "\n## Index\n";

/** The hand-written "Writing a new ADR" section of `readme`, up to the index. */
export function writingSection(readme) {
  const start = readme.indexOf(`${WRITING}\n`);
  const end = readme.indexOf(INDEX, start);
  if (start < 0 || end < 0)
    throw new UsageError(
      `docs/adr/README.md needs a "${WRITING}" section before "## Index"`,
    );
  return readme.slice(start, end).trimEnd();
}

/** The whole README (unformatted): generated parts around the kept Writing section. */
export function renderReadme(readme, adrs) {
  return [
    README_HEAD,
    writingSection(readme),
    INDEX_HEAD,
    // Prettier would pad each column to its widest cell, doubling the file's size.
    "<!-- prettier-ignore-start -->",
    renderIndex(adrs),
    "<!-- prettier-ignore-end -->",
    "",
  ].join("\n\n");
}

const LEGACY_HEAD = `# Legacy ids

Generated by \`pnpm adr:index\` from the ADR headers (ADR 0152); do not edit it by hand. The
[ADR index](README.md) lists the decisions by area.

## How ADRs are numbered

The ADRs were written at the end of the 2026 refactor programme from its decision log. For
\`D-01\` to \`D-70\`, an ADR's number matches the programme decision it records (\`D-23\` → \`0023\`),
so the many code comments that cite \`D-nn\` resolve directly. A \`D-nn\` without its own ADR
(a phase gate or a narrow follow-up, such as D-69) is quoted inside the ADR it refines
("Related follow-up decisions"). \`D-71\` and later do **not** map by number (D-72 is not ADR
0072). Where an ADR records one, it is under [Source ids by ADR](#source-ids-by-adr); the rest
survive only in code comments.

Other IDs seen in code comments:

- \`J-nn\` (judgment calls) and \`Q-nn\` (open questions) were answered by a \`D-nn\`;
  [the table below](#judgment-calls-and-open-questions) maps them.
- \`DR-nnn\` (debt register), \`UX-nnn\` (user-visible changes) and \`P-nn\` (phases) are legacy IDs
  from the 2026 refactor programme's internal registers, retired by ADR 0081. They are kept in
  comments for traceability; open items are summarised in [\`docs/roadmap.md\`](../roadmap.md).`;

const SOURCE_IDS_HEAD = `## Source ids by ADR

Each ADR's programme ids (its \`Source IDs\` line), the issue numbers on its \`Source\` and
\`Amended\` lines, and the follow-up decisions it quotes.`;

// The one open question no ADR lists among its Source IDs: answered in prose.
const ANSWERED_IN_PROSE = {
  "Q-03": {
    note: "Day count 30E/360 per one bank statement (#153)",
    adr: "0021",
  },
};
const JQ = /^([JQ])-(\d+)$/;
const jqOrder = (x, y) => {
  const [, xl, xn] = x.match(JQ);
  const [, yl, yn] = y.match(JQ);
  return xl === yl ? Number(xn) - Number(yn) : xl < yl ? -1 : 1;
};

/** The judgment calls and open questions, each with the ADRs that answer it. */
function answeredBy(adrs) {
  const byNumber = new Map(adrs.map((a) => [a.number, a]));
  const answers = new Map();
  for (const a of [...adrs].sort(byNum))
    for (const id of a.ids.filter((i) => JQ.test(i)))
      answers.set(id, [...(answers.get(id) ?? []), link(a)]);
  for (const [id, { note, adr }] of Object.entries(ANSWERED_IN_PROSE))
    if (!answers.has(id) && byNumber.has(adr))
      answers.set(id, [`${note}; ${link(byNumber.get(adr))}`]);
  return [...answers.keys()]
    .sort(jqOrder)
    .map((id) => `| ${id} | ${answers.get(id).join(", ")} |`);
}

/** docs/adr/legacy-ids.md (unformatted Markdown). */
export function renderLegacyIds(adrs) {
  const withIds = adrs.filter((a) => a.ids.length > 0).sort(byNum);
  return [
    LEGACY_HEAD,
    "## Judgment calls and open questions",
    ["| ID | Answered by |", "| --- | --- |", ...answeredBy(adrs)].join("\n"),
    SOURCE_IDS_HEAD,
    [
      "| ADR | Title | IDs |",
      "| --- | --- | --- |",
      ...withIds.map(
        (a) => `| ${link(a)} | ${cell(a.title)} | ${a.ids.join(", ")} |`,
      ),
    ].join("\n"),
    "",
  ].join("\n\n");
}

const readIfAny = (path) =>
  existsSync(path) ? readFileSync(path, "utf8") : "";

async function formatted(path, text) {
  return format(text, { ...(await resolveConfig(path)), filepath: path });
}

/** Reads `dir`, checks it and builds the README and legacy-ids.md it should have. */
export async function generateDocs(dir = DIR) {
  const names = readdirSync(dir)
    .filter((f) => f.endsWith(".md") && !GENERATED.includes(f))
    .sort();
  const stray = names
    .filter((f) => !/^\d{4}-[a-z0-9-]+\.md$/.test(f))
    .map((f) => `${f}: an ADR file is named NNNN-short-slug.md`);
  const adrs = names
    .filter((f) => /^\d{4}-/.test(f))
    .map((f) => parseAdr(f, readFileSync(`${dir}${f}`, "utf8")));
  const readme = `${dir}README.md`;
  const legacy = `${dir}legacy-ids.md`;
  const readmeNow = readIfAny(readme);
  if (!readmeNow) throw new UsageError(MISSING_README);
  const files = [
    { path: readme, current: readmeNow, raw: renderReadme(readmeNow, adrs) },
    { path: legacy, current: readIfAny(legacy), raw: renderLegacyIds(adrs) },
  ];
  for (const f of files) f.expected = await formatted(f.path, f.raw);
  return { errors: [...stray, ...checkAdrs(adrs)], files, adrs };
}
/** `pnpm adr:index` (writes) or `pnpm adr:check` (`check`: compares); the exit code and
 *  the messages to print. */
export async function run(dir, check) {
  let generated;
  try {
    generated = await generateDocs(dir);
  } catch (error) {
    if (error instanceof UsageError)
      return { code: 1, messages: [error.message] };
    throw error;
  }
  const { errors, files } = generated;
  const stale = files.filter((f) => f.current !== f.expected);
  const name = (f) => `docs/adr/${f.path.slice(f.path.lastIndexOf("/") + 1)}`;
  if (check) {
    const messages = [
      ...errors,
      ...stale.map((f) => `${name(f)} is out of date: run pnpm adr:index`),
    ];
    const ok = messages.length === 0;
    if (ok) messages.push("ADR index is current; links are paired");
    return { code: ok ? 0 : 1, messages };
  }
  for (const f of stale) writeFileSync(f.path, f.expected);
  const done =
    stale.length === 0 ? "ADR index is current" : "ADR index written";
  return { code: errors.length > 0 ? 1 : 0, messages: [...errors, done] };
}

async function main() {
  const check = process.argv.includes("--check");
  const { code, messages } = await run(DIR, check);
  for (const m of messages) (code === 0 ? console.log : console.error)(m);
  const cites = check ? checkCites((await generateDocs()).adrs).problems : [];
  for (const p of cites) console.error(`${p.path}:${p.line}: ${p.message}`);
  process.exit(cites.length > 0 ? 1 : code);
}

// realpath: a symlinked checkout must still run the CLI, not silently do nothing.
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
)
  await main();
