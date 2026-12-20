// `pnpm adr:index` / `pnpm adr:check` on synthetic ADRs, plus the real docs/adr (ADR 0152).
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  checkAdrs,
  generateReadme,
  parseAdr,
  renderIndex,
  replaceIndex,
} from "../adr-index.mjs";

/** A synthetic ADR file: `header` lines go between the heading and `## Context`. */
function adr(number, title, header) {
  return [
    `# ${number}. ${title}`,
    "",
    ...header,
    "",
    "## Context",
    "",
    "Text.",
    "",
  ].join("\n");
}

const parse = (number, slug, title, header) =>
  parseAdr(`${number}-${slug}.md`, adr(number, title, header));

describe("parseAdr", () => {
  it("reads number, title, status and the links, continuation lines included", () => {
    const a = parse("0120", "tranche", "Tranche on a recast payment", [
      "- Status: Accepted",
      "- Date: 2026-10-04",
      "- Source: issue #109 (finding R1-01), PR #180 review",
      "- Amends: [0109](0109-loan.md) §6,",
      "  [0024](0024-draw-timing.md) (a tranche)",
      "- Amended by: ADR 0137 (decisions 1 and 4)",
      "- Related: [0116](0116-x.md)",
    ]);
    expect(a.number).toBe("0120");
    expect(a.title).toBe("Tranche on a recast payment");
    expect(a.status).toBe("Accepted");
    expect(a.amends).toEqual(["0109", "0024"]);
    expect(a.amendedBy).toEqual(["0137"]);
    expect(a.supersedes).toEqual([]);
    expect(a.ids).toEqual(["#109"]);
    expect(a.errors).toEqual([]);
  });

  // One spelling for a delegated acceptance: the dated night-run form below.
  it("refuses the undated delegated form", () => {
    const status = "Accepted (delegated, owner review pending)";
    const a = parse("0198", "x", "X", [
      `- Status: ${status}`,
      "- Date: 2026-11-15",
    ]);
    expect(a.errors).toEqual([
      `0198-x.md: Status "${status}" is not Proposed, Accepted, Accepted (owner-delegated, night run YYYY-MM-DD; owner review pending), Rejected or Superseded by NNNN`,
    ]);
  });

  // Night run 2026-11-16 (#443): the owner delegated a run's decisions; the status names the run.
  it("accepts an owner-delegated night-run acceptance with its date", () => {
    const a = parse("0239", "x", "X", [
      "- Status: Accepted (owner-delegated, night run 2026-11-16; owner review pending)",
      "- Date: 2026-11-16",
    ]);
    expect(a.status).toBe(
      "Accepted (owner-delegated, night run 2026-11-16; owner review pending)",
    );
    expect(a.supersededBy).toBeNull();
    expect(a.errors).toEqual([]);
  });

  it("rejects a night-run status without a full date or the review note", () => {
    for (const status of [
      "Accepted (owner-delegated, night run; owner review pending)",
      "Accepted (owner-delegated, night run 2026-11; owner review pending)",
      "Accepted (owner-delegated, night run 2026-11-16)",
      "Accepted (night run 2026-11-16; owner review pending)",
    ]) {
      const a = parse("0239", "x", "X", [
        `- Status: ${status}`,
        "- Date: 2026-11-16",
      ]);
      expect(a.errors).toEqual([
        `0239-x.md: Status "${status}" is not Proposed, Accepted, Accepted (owner-delegated, night run YYYY-MM-DD; owner review pending), Rejected or Superseded by NNNN`,
      ]);
    }
  });

  it("ignores non-ADR targets, dates and the self-amendment line", () => {
    const a = parse("0133", "ltv", "LTV", [
      "- Status: Accepted",
      "- Date: 2026-10-05",
      "- Amended: 2026-10-06 (after review)",
      "- Amends: SPEC §Snapshot (2026 text) and DR-092",
    ]);
    expect(a.amends).toEqual([]);
    expect(a.amendedBy).toEqual([]);
  });

  it("takes issue IDs from a self-amendment, but not PR numbers", () => {
    const a = parse("0121", "cash", "Cash", [
      "- Status: Accepted",
      "- Date: 2026-10-04",
      "- Source: issue #102",
      "- Amended: 2026-10-04 (issue #185, found by the review of",
      "  PR #183)",
    ]);
    expect(a.ids).toEqual(["#102", "#185"]);
  });

  it("collects D/J/Q source IDs and quoted follow-up decisions", () => {
    const text = [
      adr("0068", "CI", [
        "- Status: Superseded by 0151",
        "- Date: 2026-10-02",
        "- Source IDs: D-68, DR-161 (P10 follow-up F-03, D-71)",
      ]),
      "- **D-69**: a follow-up.",
      "",
    ].join("\n");
    const a = parseAdr("0068-ci.md", text);
    expect(a.status).toBe("Superseded by 0151");
    expect(a.supersededBy).toBe("0151");
    expect(a.ids).toEqual(["D-68", "DR-161", "F-03", "D-71", "D-69"]);
  });

  it("takes programme IDs only from Source IDs, not from free text", () => {
    const a = parse("0109", "loan", "Loan", [
      "- Status: Accepted",
      "- Date: 2026-10-03",
      "- Source: issue #32; design note §1 (D-04)",
    ]);
    expect(a.ids).toEqual(["#32"]);
  });

  // ADR 0272: from 0272 on, a record names its Trigger and Likelihood; Topic is optional.
  it("reads Topic, Trigger and Likelihood", () => {
    const a = parse("0272", "x", "X", [
      "- Status: Accepted",
      "- Date: 2026-11-27",
      "- Topic: Loans: prepayments",
      "- Trigger: the user enters a prepayment larger than the balance",
      "- Likelihood: rare",
    ]);
    expect(a.topic).toBe("Loans: prepayments");
    expect(a.trigger).toBe(
      "the user enters a prepayment larger than the balance",
    );
    expect(a.likelihood).toBe("rare");
    expect(a.errors).toEqual([]);
  });

  it("accepts each likelihood level and n/a for a record that adds no handling", () => {
    for (const likelihood of [
      "routine",
      "plausible",
      "rare (seen once in a bank statement)",
      "practically never",
      "n/a (adds no handling)",
    ]) {
      const a = parse("0300", "x", "X", [
        "- Status: Proposed",
        "- Date: 2026-11-27",
        "- Topic: Process",
        "- Trigger: n/a",
        `- Likelihood: ${likelihood}`,
      ]);
      expect(a.errors).toEqual([]);
    }
  });

  it("requires Trigger and Likelihood from 0272 on", () => {
    const a = parse("0272", "x", "X", [
      "- Status: Accepted",
      "- Date: 2026-11-27",
    ]);
    expect(a.errors).toEqual([
      "0272-x.md: no Trigger line (required from ADR 0272 on)",
      "0272-x.md: no Likelihood line (required from ADR 0272 on)",
    ]);
  });

  // Owner, 2026-11-27 (review of PR #710): Topic is optional; the column fills when present.
  it("passes a record from 0272 on without a Topic line", () => {
    const a = parse("0273", "x", "X", [
      "- Status: Accepted",
      "- Date: 2026-11-27",
      "- Trigger: n/a",
      "- Likelihood: n/a (adds no handling)",
    ]);
    expect(a.topic).toBe("");
    expect(a.errors).toEqual([]);
  });

  it("rejects a likelihood outside the four levels and n/a", () => {
    const a = parse("0273", "x", "X", [
      "- Status: Accepted",
      "- Date: 2026-11-27",
      "- Topic: Loans",
      "- Trigger: a draw after maturity",
      "- Likelihood: unlikely",
    ]);
    expect(a.errors).toEqual([
      '0273-x.md: Likelihood "unlikely" does not start with routine, plausible, rare, practically never or n/a',
    ]);
  });

  it("does not require the new lines before 0272", () => {
    const a = parse("0271", "x", "X", [
      "- Status: Accepted",
      "- Date: 2026-11-27",
    ]);
    expect(a.topic).toBe("");
    expect(a.errors).toEqual([]);
  });

  it("rejects a misspelt key and a header bullet without a colon", () => {
    const a = parse("0130", "x", "X", [
      "- Status: Accepted",
      "- Date: 2026-10-04",
      "- Amended-by: ADR 0139",
      "- Amended by ADR 0140",
    ]);
    expect(a.errors).toEqual([
      '0130-x.md: header line is not "- Key: value": - Amended-by: ADR 0139',
      '0130-x.md: header line is not "- Key: value": - Amended by ADR 0140',
    ]);
    const b = parse("0131", "x", "X", [
      "- Status: Accepted",
      "- Date: 2026-10-04",
      "- Superseeds: ADR 0011",
    ]);
    expect(b.errors).toEqual(['0131-x.md: unknown header key "Superseeds"']);
  });

  it("rejects a link key that names no other ADR", () => {
    const a = parse("0151", "x", "X", [
      "- Status: Accepted",
      "- Date: 2026-10-07",
      "- Superseded in part by: ADR 152 (items 1)",
      "- Supersedes in part: 0151",
      "- Amended by: SPEC §4",
      "- Supersedes: nothing",
      "- Amends: SPEC §Snapshot",
    ]);
    expect(a.errors).toEqual([
      '0151-x.md: "Supersedes" names no other ADR (NNNN)',
      '0151-x.md: "Supersedes in part" names no other ADR (NNNN)',
      '0151-x.md: "Superseded in part by" names no other ADR (NNNN)',
      '0151-x.md: "Amended by" names no other ADR (NNNN)',
    ]);
  });

  it("reports a bad heading, a bad status and a missing date", () => {
    const a = parseAdr(
      "0005-x.md",
      ["# 0006 Wrong", "", "- Status: Done", "", "## Context", ""].join("\n"),
    );
    expect(a.errors).toEqual([
      '0005-x.md: the heading must be "# 0005. Title"',
      '0005-x.md: Status "Done" is not Proposed, Accepted, Accepted (owner-delegated, night run YYYY-MM-DD; owner review pending), Rejected or Superseded by NNNN',
      "0005-x.md: no Date line",
    ]);
  });
});

describe("checkAdrs", () => {
  const ok = (n, header = []) =>
    parse(n, "x", `Title ${n}`, [
      "- Status: Accepted",
      "- Date: 2026-10-07",
      ...header,
    ]);

  it("passes paired links", () => {
    expect(
      checkAdrs([
        ok("0001", ["- Amended by: ADR 0002"]),
        ok("0002", ["- Amends: ADR 0001", "- Supersedes: ADR 0003"]),
        parse("0003", "x", "Old", [
          "- Status: Superseded by 0002",
          "- Date: 2026-10-07",
        ]),
      ]),
    ).toEqual([]);
  });

  it("passes a paired partial supersession", () => {
    expect(
      checkAdrs([
        ok("0001", ["- Superseded in part by: ADR 0002 (items 1 and 2)"]),
        ok("0002", ["- Supersedes in part: [0001](0001-x.md) (items 1 and 2)"]),
      ]),
    ).toEqual([]);
  });

  it("names each one-sided partial supersession (#271)", () => {
    expect(
      checkAdrs([
        ok("0001", ["- Superseded in part by: ADR 0003"]),
        ok("0002", ["- Supersedes in part: ADR 0001, ADR 0009"]),
        ok("0003"),
      ]),
    ).toEqual([
      "0001 says Superseded in part by 0003, but 0003 has no Supersedes in part 0001",
      "0002 supersedes in part 0001, but 0001 has no Superseded in part by 0002",
      "0002 supersedes in part 0009, which does not exist",
    ]);
  });

  it("names each one-sided link", () => {
    expect(
      checkAdrs([
        ok("0001", ["- Amended by: ADR 0003"]),
        ok("0002", ["- Amends: ADR 0001", "- Supersedes: ADR 0003"]),
        ok("0003"),
        parse("0004", "x", "Old", [
          "- Status: Superseded by 0002",
          "- Date: 2026-10-07",
        ]),
      ]),
    ).toEqual([
      "0001 says Amended by 0003, but 0003 has no Amends 0001",
      "0002 amends 0001, but 0001 has no Amended by 0002",
      "0002 supersedes 0003, but 0003 is not Superseded by 0002",
      "0004 is Superseded by 0002, but 0002 has no Supersedes 0004",
    ]);
  });

  it("reports duplicate numbers, missing targets and parse errors", () => {
    const bad = parseAdr("0009-y.md", "# 0009 No dot\n\n## Context\n");
    expect(
      checkAdrs([
        ok("0001", ["- Amends: ADR 0042"]),
        parse("0001", "dup", "Dup", [
          "- Status: Accepted",
          "- Date: 2026-10-07",
        ]),
        bad,
      ]),
    ).toEqual([
      "0001 is used twice: 0001-x.md, 0001-dup.md",
      "0001 amends 0042, which does not exist",
      ...bad.errors,
    ]);
  });
});

describe("renderIndex and replaceIndex", () => {
  const adrs = [
    parse("0011", "private", "Private repo | real seed", [
      "- Status: Superseded by 0081",
      "- Date: 2026-09-30",
      "- Source IDs: D-11",
      "- Topic: Process | repo",
    ]),
    parse("0003", "czech", "Czech practice", [
      "- Status: Accepted",
      "- Amended by: [0150](0150-x.md), ADR 0081",
      "- Date: 2026-09-30",
      "- Source IDs: D-03",
    ]),
    parse("0068", "branch", "No branch protection", [
      "- Status: Accepted",
      "- Superseded in part by: ADR 0151 (items (1) and (2))",
      "- Amended by: ADR 0081",
      "- Date: 2026-10-02",
      "- Source IDs: D-68",
    ]),
  ];

  it("sorts by number, shows topic, status and amendments, escapes pipes", () => {
    expect(renderIndex(adrs).split("\n")).toEqual([
      "| ADR | Title | Topic | Status | IDs |",
      "| --- | --- | --- | --- | --- |",
      "| [0003](0003-czech.md) | Czech practice |  | Accepted · amended by 0081, 0150 | D-03 |",
      "| [0011](0011-private.md) | Private repo \\| real seed | Process \\| repo | Superseded by 0081 | D-11 |",
      "| [0068](0068-branch.md) | No branch protection |  | Accepted · partly superseded by 0151 · amended by 0081 | D-68 |",
    ]);
  });

  it("replaces only the text between the markers", () => {
    const readme = [
      "# ADRs",
      "<!-- adr-index:start -->",
      "old table",
      "<!-- adr-index:end -->",
      "## Judgment calls",
    ].join("\n");
    expect(replaceIndex(readme, "NEW")).toBe(
      [
        "# ADRs",
        "<!-- adr-index:start -->",
        "",
        "NEW",
        "",
        "<!-- adr-index:end -->",
        "## Judgment calls",
      ].join("\n"),
    );
    expect(() => replaceIndex("# no markers", "NEW")).toThrow(
      "adr-index:start",
    );
  });
});

describe("generateReadme", () => {
  it("flags a file that is not named NNNN-short-slug.md", async () => {
    const dir = `${mkdtempSync(join(tmpdir(), "adr-"))}/`;
    writeFileSync(
      `${dir}README.md`,
      "# ADRs\n\n<!-- adr-index:start -->\n<!-- adr-index:end -->\n",
    );
    writeFileSync(
      `${dir}0001-ok.md`,
      adr("0001", "Ok", ["- Status: Accepted", "- Date: 2026-10-07"]),
    );
    writeFileSync(
      `${dir}151-short.md`,
      adr("0151", "Short", ["- Status: Accepted", "- Date: 2026-10-07"]),
    );
    const { errors, expected } = await generateReadme(dir);
    expect(errors).toEqual([
      "151-short.md: an ADR file is named NNNN-short-slug.md",
    ]);
    expect(expected).toContain("[0001](0001-ok.md)");
  });
});
