// P3 i18n completeness: en/cs/ru must expose identical key sets with the same leaf kind
// and function arity, and every leaf must render. `Dictionary = typeof en` already makes
// tsc reject a missing key; this also catches kind/arity drift, empty strings and
// interpolations that print "undefined"/"NaN". Plural coverage is pinned as today's.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { en } from "../en";
import { cs } from "../cs";
import { ru } from "../ru";
import { leaves, type Tree } from "./support/leaves";
import { COMMAND_ERROR_CODES } from "../../platform/commandError";

const DICTS = { en, cs, ru } as const;
type Lang = keyof typeof DICTS;
const LANGS = Object.keys(DICTS) as Lang[];

const L = Object.fromEntries(
  LANGS.map((l) => [l, leaves(DICTS[l] as unknown as Tree)]),
) as Record<Lang, Map<string, unknown>>;

type Fn = (...args: unknown[]) => unknown;
const render = (f: unknown, n: number) => String((f as Fn)(n, n, n));
const kind = (v: unknown) =>
  typeof v === "function" ? `function/${(v as Fn).length}` : typeof v;

/** Year ranges ("Yrs 1–n") hold a literal 1 that collides with the count 1 (ADR 0084);
 *  so does the monthly hint's "÷ 12" (ADR 0088). */
const RANGE_LABELS = new Set([
  "dashboard.kpiCumulativeCashToOwner",
  "dashboard.kpiSumPrincipalRepaid",
  "dashboard.kpiSumPrincipalRepaidNominal",
  "dashboard.monthlyHint",
  // "Yrs 1–N" (ADR 0103).
  "dashboard.financingTotalInterest",
  "dashboard.financingTotalInterestReal",
  // The accepted CSV spellings "1/0" (ADR 0113).
  "importPage.errInvalidBoolean",
]);

/** Keys whose output changes form (not just the digit) across counts 1 / 2 / 5. */
function countInflected(lang: Lang): string[] {
  return [...L[lang]]
    .filter(([k, v]) => typeof v === "function" && !RANGE_LABELS.has(k))
    .filter(
      ([, v]) =>
        new Set([1, 2, 5].map((n) => render(v, n).split(String(n)).join("#")))
          .size > 1,
    )
    .map(([k]) => k);
}

describe("i18n dictionaries — completeness", () => {
  it("en, cs and ru have identical key sets", () => {
    const keys = [...L.en.keys()].sort();
    expect(keys.length).toBeGreaterThan(600);
    for (const l of LANGS) expect([...L[l].keys()].sort(), l).toEqual(keys);
  });

  it("every key has the same leaf kind and function arity in all languages", () => {
    for (const [k, v] of L.en)
      for (const l of LANGS)
        expect(kind(L[l].get(k)), `${l} ${k}`).toBe(kind(v));
  });

  it("no string leaf is empty", () => {
    for (const l of LANGS)
      for (const [k, v] of L[l])
        if (typeof v === "string")
          expect(v.trim().length, `${l} ${k}`).toBeGreaterThan(0);
  });

  it("every function leaf renders without 'undefined' / 'NaN' for counts 0…25", () => {
    for (const l of LANGS)
      for (const [k, v] of L[l])
        if (typeof v === "function")
          for (let n = 0; n <= 25; n++) {
            const s = render(v, n);
            expect(s.trim().length, `${l} ${k}(${n})`).toBeGreaterThan(0);
            expect(s, `${l} ${k}(${n})`).not.toMatch(/undefined|NaN/);
          }
  });
});

// DR-149: every key has a caller. Components alias a namespace (`const tb = t.backup;
// tb.title`), so a key counts as used when a non-test source file reads it as
// `.ns.key` or through such an alias. Namespaces read by a computed key
// (`t.nav[n.navKey]`, `t.dataErrors[e.code]`) count a key as used when the source names
// it: the item list's `navKey: "dashboard"`, or the error code's `"DB_INTEGRITY"` literal.
const COMPUTED: Record<string, (k: string) => string> = {
  dataErrors: (k) => `"${k}"`,
  // Read by the failed command's code (ADR 0271, ui/model/commandErrorText.ts).
  commandErrors: (k) => `"${k}"`,
  inputRules: (k) => `"${k}"`,
  nav: (k) => `navKey: "${k}"`,
  shell: (k) => `labelKey: "${k}"`,
};

/** Non-test app sources outside src/i18n (the dictionaries define keys, never read them). */
function sources(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter(
      (f) =>
        /\.tsx?$/.test(f) &&
        !/__tests__|\.test\./.test(f) &&
        !f.startsWith("i18n"),
    )
    .map((f) => readFileSync(join(dir, f), "utf8"));
}

describe("i18n dictionaries — usage", () => {
  it("every key is read by the app (DR-149)", () => {
    const files = sources(join(__dirname, "..", ".."));
    // Aliases of a namespace per file, scanned once per namespace (not once per key).
    const aliasCache = new Map<string, string[][]>();
    const aliasesOf = (ns: string): string[][] => {
      let hit = aliasCache.get(ns);
      if (!hit) {
        const alias = new RegExp(
          `(\\w+)\\s*(?:=\\s*[\\w.()]*\\.${ns};|:\\s*Dictionary\\["${ns}"\\])`,
          "g",
        );
        hit = files.map((f) => [...f.matchAll(alias)].map(([, a = ""]) => a));
        aliasCache.set(ns, hit);
      }
      return hit;
    };
    const used = (i: number, ns: string, rest: string): boolean => {
      const f = files[i] ?? "";
      // `t.ns.rest`, or an alias: `const x = t.ns;` / `x: Dictionary["ns"]`, then `x.rest`.
      if (new RegExp(`\\.${ns}\\.${rest}\\b`).test(f)) return true;
      return (aliasesOf(ns)[i] ?? []).some((a) =>
        new RegExp(`\\b${a}\\.${rest}\\b`).test(f),
      );
    };
    const unused = [...L.en.keys()].filter((key) => {
      const [ns = "", ...rest] = key.split(".");
      // A leaf list (`monthsShort`) is read by index.
      if (rest.length === 0)
        return !files.some((f) => new RegExp(`\\.${ns}\\b`).test(f));
      const named = COMPUTED[ns];
      if (named && files.some((f) => f.includes(named(rest[0] ?? ""))))
        return false;
      // A nested object read whole (`b.tables[table]`, `[sd.value, sd.debt]`) uses its leaves.
      return !rest.some((_, i) =>
        files.some((_f, fi) => used(fi, ns, rest.slice(0, i + 1).join("\\."))),
      );
    });
    expect(unused).toEqual([]);
  });
});

describe("i18n dictionaries — plural forms", () => {
  it("Czech count strings use one / few / many (1 · 2–4 · 0, 5+)", () => {
    const f = L.cs.get("importPage.errorsBadge");
    expect([1, 2, 4, 5, 0].map((n) => render(f, n))).toEqual([
      "1 chyba",
      "2 chyby",
      "4 chyby",
      "5 chyb",
      "0 chyb",
    ]);
  });

  it("Russian count strings follow CLDR incl. the 11–14 exception", () => {
    const f = L.ru.get("importPage.errorsBadge");
    expect([1, 2, 5, 11, 21, 22].map((n) => render(f, n))).toEqual([
      "1 ошибка",
      "2 ошибки",
      "5 ошибок",
      "11 ошибок",
      "21 ошибка",
      "22 ошибки",
    ]);
  });

  it("backup age in months reads naturally in every language (ADR 0178)", () => {
    const months = (lang: "en" | "cs" | "ru") =>
      [1, 2, 5, 13].map((n) => render(L[lang].get("backup.agoMonths"), n));
    expect(months("en")).toEqual([
      "1 month ago",
      "2 months ago",
      "5 months ago",
      "13 months ago",
    ]);
    expect(months("cs")).toEqual([
      "před 1 měsícem",
      "před 2 měsíci",
      "před 5 měsíci",
      "před 13 měsíci",
    ]);
    expect(months("ru")).toEqual([
      "1 месяц назад",
      "2 месяца назад",
      "5 месяцев назад",
      "13 месяцев назад",
    ]);
  });

  it("the Data check counts agree in number with their verb (ADR 0206)", () => {
    const counts = (lang: "cs" | "ru") =>
      [1, 2, 5, 21].map((n) =>
        render(L[lang].get("dataCheck.needAttention"), n),
      );
    expect(counts("cs")).toEqual([
      "1 položka vyžaduje pozornost",
      "2 položky vyžadují pozornost",
      "5 položek vyžaduje pozornost",
      "21 položek vyžaduje pozornost",
    ]);
    expect(counts("ru")).toEqual([
      "1 пункт требует внимания",
      "2 пункта требуют внимания",
      "5 пунктов требуют внимания",
      "21 пункт требует внимания",
    ]);
    expect(render(L.cs.get("dataCheck.useDefaults"), 2)).toBe(
      "2 položky používají výchozí hodnoty portfolia",
    );
    expect(render(L.ru.get("dataCheck.useDefaults"), 5)).toBe(
      "5 пунктов используют значения портфеля по умолчанию",
    );
  });

  it("every language inflects the same count strings (DR-111, UX-034)", () => {
    const rest = [
      "properties.subtitle",
      "propertyDetail.yrs",
      // Development tranches (ADR 0167).
      "propertyDetail.tranches",
      "propertyDetail.drawdownTotal",
      "propertyDetail.monthsCount",
      // Amortization disclosure (ADR 0107).
      "propertyDetail.showAmortization",
      "propertyDetail.amortizationMonths",
      // Compare holds MAX_COMPARE scenarios (#169).
      "scenarios.addedCompareFull",
      "scenarios.duplicatedCompareFull",
      "scenarios.listHint",
      // Rate shock reach (ADR 0100).
      "scenarios.reachHits",
      "importPage.rowsReady",
      "importPage.errorsBadge",
      // The error table's region, with its file type (ADR 0225 §1).
      "importPage.errorsTableName",
      "importPage.importScope",
      "importPage.confirmOverwrite",
      "importPage.confirmOverwriteMsg",
      // Added loan blocks that stop saved loan events (ADR 0160).
      "importPage.confirmReplaceMsg",
      // A short CSV line's cell count (#169).
      "importPage.errMalformedRow",
      // Backup recency (ADR 0110).
      "backup.agoDays",
      "backup.agoWeeks",
      "backup.agoMonths",
      // Out-of-range values a restore asks about (ADR 0148).
      "backup.warnOutOfRange",
    ];
    // Error summary count (ADR 0095); every property deactivated (ADR 0155); the backup
    // reminder's age (ADR 0110).
    const common = [
      "common.fieldsNeedAttention",
      "common.allInactiveTitle",
      // The recast maturity cap, passed in (#441).
      "inputRules.INVALID_RECAST_MATURITY",
      "shell.backupHintOld",
    ];
    // Financing & upcoming panel (ADR 0103).
    const financing = [
      "dashboard.financingResettingWithin",
      "dashboard.financingResettingWithinNominal",
      "dashboard.financingLoans",
      // The fixation timeline's name counts the window's years (ADR 0204).
      "dashboard.financingTimeline",
    ];
    // The year word after a stored horizon outside the form range (#260 item 4); the
    // grouped Data check's counts (ADR 0206).
    const dataCheck = [
      "dataCheck.needAttention",
      "dataCheck.useDefaults",
      // The stale and lease-ending thresholds, passed in (#441).
      "dataCheck.valuationStaleGroup",
      "dataCheck.leaseEndingGroup",
      "dataCheck.outOfRangeHorizon",
    ];
    const counted = [...common, ...financing, ...dataCheck, ...rest];
    // English writes the KPI band's horizon caption as a compound ("25-yr"); Czech and
    // Russian count years.
    const withHorizon = [
      ...common,
      "dashboard.bandHorizonCaption",
      ...financing,
      ...dataCheck,
      ...rest,
    ];
    // Czech declines the shock summary's year word; English and Russian abbreviate it
    // ("3y", "3 г."), as the wording log of 2026-10-11 records (#146 R4-04).
    const csShocks = withHorizon.flatMap((k) =>
      k === "scenarios.reachHits"
        ? ["scenarios.sumInflationShock", "scenarios.sumRateShock", k]
        : [k],
    );
    expect(countInflected("en")).toEqual(counted);
    // Russian declines "из N объекта" by the total; Czech and English need no form.
    expect(countInflected("ru")).toEqual([
      ...common,
      "dashboard.subFilter",
      ...withHorizon.slice(common.length),
    ]);
    expect(countInflected("cs")).toEqual(csShocks);
  });

  it("horizon years inflect in every language (ADR 0084, ADR 0088, ADR 0222)", () => {
    const f = (l: Lang) => (n: number) =>
      String((L[l].get("dashboard.bandHorizonCaption") as Fn)(2056, n, "x"));
    expect(f("en")(1)).toBe("In 2056 · 1-yr horizon · x");
    expect([1, 2, 5].map(f("cs"))).toEqual([
      "V roce 2056 · horizont 1 rok · x",
      "V roce 2056 · horizont 2 roky · x",
      "V roce 2056 · horizont 5 let · x",
    ]);
    expect([1, 2, 5, 21].map(f("ru"))).toEqual([
      "В 2056 г. · горизонт 1 год · x",
      "В 2056 г. · горизонт 2 года · x",
      "В 2056 г. · горизонт 5 лет · x",
      "В 2056 г. · горизонт 21 год · x",
    ]);
    for (const l of LANGS) {
      for (const k of [
        "dashboard.projectionTitle",
        "dashboard.kpiCumulativeCashToOwner",
        "dashboard.kpiSumPrincipalRepaid",
        "propertyDetail.projectionTitle",
      ]) {
        const out = render(L[l].get(k), 25);
        expect(out, `${l} ${k}`).toContain("25");
        expect(out, `${l} ${k}`).not.toContain("30");
      }
    }
  });

  it("English and Czech singulars read naturally (DR-111)", () => {
    expect(render(L.en.get("importPage.rowsReady"), 1)).toBe("1 row ready");
    expect(render(L.en.get("importPage.errorsBadge"), 1)).toBe("1 error");
    expect(render(L.en.get("propertyDetail.yrs"), 1)).toBe("1 yr");
    expect(
      [1, 2, 5].map((n) => render(L.cs.get("propertyDetail.yrs"), n)),
    ).toEqual(["1 rok", "2 roky", "5 let"]);
  });
});

describe("i18n dictionaries — the one range message (ADR 0259)", () => {
  it("names an out-of-range whole number with its bounds (UX-069, ADR 0076)", () => {
    const msg = (l: Lang) => DICTS[l].forms.intRange("0", "50");
    expect(msg("en")).toBe("Must be a whole number from 0 to 50");
    expect(msg("cs")).toBe("Musí být celé číslo od 0 do 50");
    expect(msg("ru")).toBe("Должно быть целым числом от 0 до 50");
  });

  it("names the size range and its one decimal place (ADR 0236 §1)", () => {
    const msg = (l: Lang) => DICTS[l].forms.sizeRange("1", "10 000");
    expect(msg("en")).toBe(
      "Must be a number from 1 to 10 000 with at most one decimal place",
    );
    expect(msg("cs")).toBe(
      "Musí být číslo od 1 do 10 000 s nejvýš jedním desetinným místem",
    );
    expect(msg("ru")).toBe(
      "Должно быть числом от 1 до 10 000 не более чем с одним знаком после запятой",
    );
  });

  it.each(LANGS)("%s has no CSV or restore range keys of its own", (l) => {
    for (const key of ["errOutOfRange", "errSizeRange"])
      expect(Object.keys(DICTS[l].importPage)).not.toContain(key);
    for (const key of ["issueOutOfRange", "issueOutOfRangeSize"])
      expect(Object.keys(DICTS[l].backup)).not.toContain(key);
  });
});

// DR-152 (UX-080, ADR 0080): Excel sheet names follow the UI language and stay valid
// for Excel: 1–31 characters, none of []:*?/\ and no leading or trailing apostrophe.
describe("Excel sheet names", () => {
  it.each(LANGS)("%s names are valid Excel sheet names", (lang) => {
    const names = Object.values(DICTS[lang].xlsx.sheetNames);
    // Projection, Amortization and the four Scenario compare sheets (ADR 0108).
    expect(names).toHaveLength(6);
    for (const name of names) {
      expect(name.trim().length).toBeGreaterThan(0);
      expect(name.length).toBeLessThanOrEqual(31);
      expect(name).not.toMatch(/[[\]:*?/\\]/);
      expect(name).not.toMatch(/^'|'$/);
    }
  });
  it("cs and ru names are translated", () => {
    expect(cs.xlsx.sheetNames.projection).not.toBe(
      en.xlsx.sheetNames.projection,
    );
    expect(ru.xlsx.sheetNames.amortization).not.toBe(
      en.xlsx.sheetNames.amortization,
    );
  });
});

// #260 item 4 (wording log): the ru restore warning says the app uses the values in its
// calculations.
describe("ru restore warning", () => {
  it("reads naturally in the singular and the plural", () => {
    expect(ru.backup.warnOutOfRange(1)).toContain(
      "Приложение использует его в расчётах",
    );
    expect(ru.backup.warnOutOfRange(3)).toContain(
      "Приложение использует их в расчётах",
    );
  });
});

// ADR 0182: management is charged on the rent collected, maintenance on the rent
// contracted. The labels (accessible names) and the Guide say which rent each follows.
describe("rent-percentage costs name their base (ADR 0182)", () => {
  const labels = {
    en: [
      "Management (% of collected rent)",
      "Maintenance (% of contracted rent)",
    ],
    cs: ["Správa (% z vybraného nájmu)", "Údržba (% ze sjednaného nájmu)"],
    ru: [
      "Управление (% от собранной аренды)",
      "Обслуживание (% от договорной аренды)",
    ],
  } as const;
  it.each(LANGS)("%s: the Assumptions and property form labels", (l) => {
    const d = DICTS[l];
    expect([d.assumptions.mgmt, d.assumptions.maint]).toEqual(labels[l]);
    expect([
      d.propertyDetail.fieldMgmtPct,
      d.propertyDetail.fieldMaintPct,
    ]).toEqual(labels[l]);
  });
  // 36k + 15 % × 228k + 5 % × 240k = 36k + 34.2k + 12k = 82.2k; NOI 228k − 82.2k.
  const guide = {
    en: {
      formula: "fixed + mgmt% × effective income + maint% × gross rent",
      holding: "36k + 15%×228k + 5%×240k = 82.2k.",
      noi: "228k − 82.2k = 145.8k.",
      ncf: "145.8k − 120k = +25.8k.",
      dscr: "145.8k ÷ 120k = 1.215× (21.5% to spare).",
      netYield: "145.8k ÷ 5.4M = 2.7%.",
    },
    cs: {
      formula: "fixní + správa % × efektivní příjem + údržba % × hrubý nájem",
      holding: "36 k + 15 %×228 k + 5 %×240 k = 82,2 k.",
      noi: "228 k − 82,2 k = 145,8 k.",
      ncf: "145,8 k − 120 k = +25,8 k.",
      dscr: "145,8 k ÷ 120 k = 1,215× (21,5 % rezerva).",
      netYield: "145,8 k ÷ 5,4 M = 2,7 %.",
    },
    ru: {
      formula: "фикс. + управл.% × эффективный доход + обсл.% × валовая аренда",
      holding: "36 k + 15%×228 k + 5%×240 k = 82,2 k.",
      noi: "228 k − 82,2 k = 145,8 k.",
      ncf: "145,8 k − 120 k = +25,8 k.",
      dscr: "145,8 k ÷ 120 k = 1,215× (21,5% запаса).",
      netYield: "145,8 k ÷ 5,4 M = 2,7%.",
    },
  } as const;
  it.each(LANGS)(
    "%s: the Guide example charges management on collected rent",
    (l) => {
      const g = DICTS[l].guide.snapshotDefs;
      expect({
        formula: g.holdingCosts.formula,
        holding: g.holdingCosts.eg,
        noi: g.noi.eg,
        ncf: g.netCashFlow.eg,
        dscr: g.dscr.eg,
        netYield: g.netYield.eg,
      }).toEqual(guide[l]);
    },
  );
});

// ADR 0271 point 2: every BACKUP_* code that reaches a message, and the three fixed
// file-write codes, has its own text in every language, so a new BACKUP_* code cannot be
// missed. BACKUP_TOO_LARGE keeps backup.errTooLarge.
describe("commandErrors cover the codes they translate (ADR 0271)", () => {
  const covered = [
    ...COMMAND_ERROR_CODES.filter(
      (c) => c.startsWith("BACKUP_") && c !== "BACKUP_TOO_LARGE",
    ),
    "SAVED_FILE_MISMATCH",
    "NO_FOLDER",
    "NO_FILE_NAME",
  ].sort();

  it.each(LANGS)("%s has a text for each covered code, and no other", (l) => {
    expect(Object.keys(DICTS[l].commandErrors).sort()).toEqual(covered);
  });
});

// ADR 0284 item 1: the week start is not a language setting; the calendar starts on Monday.
describe("calendar week start", () => {
  it.each(LANGS)("%s has no calendar.weekStartsOn key", (l) => {
    expect(L[l].has("calendar.weekStartsOn")).toBe(false);
  });
});
