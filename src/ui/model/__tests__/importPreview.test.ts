import { describe, it, expect } from "vitest";
import {
  changeValues,
  fieldLabel,
  groupByFile,
  importCounts,
  itemLabel,
} from "../importPreview";
import { getDict } from "../../../i18n";
import { en } from "../../../i18n/en";
import { fmtCzk, fmtPct } from "../../../lib/format";
import type { ImportItem } from "../../../import/csvImport";

const item = (over: Partial<ImportItem>): ImportItem => ({
  file: "properties",
  row: 2,
  kind: "add",
  propertyId: "byt-a",
  propertyName: "Byt A",
  date: null,
  changes: [],
  ...over,
});

describe("groupByFile (ADR 0096)", () => {
  it("groups per file in panel order under the translated title (UX-034)", () => {
    const cs = getDict("cs");
    const groups = groupByFile(cs, [
      item({ file: "rents", date: "2025-01-01" }),
      item({ row: 3, kind: "update" }),
      item({ row: 4, kind: "unchanged" }),
      item({ file: "valuations", date: "2026-01-01" }),
    ]);
    expect(
      groups.map((g) => [
        g.title,
        g.added.length,
        g.updated.length,
        g.unchanged,
      ]),
    ).toEqual([
      [cs.importPage.propertiesTitle, 0, 1, 1],
      [cs.importPage.valuationsTitle, 1, 0, 0],
      [cs.importPage.rentsTitle, 1, 0, 0],
    ]);
  });
});

describe("importCounts", () => {
  it("counts adds and updates, not unchanged rows", () => {
    expect(
      importCounts([
        item({}),
        item({ kind: "update" }),
        item({ kind: "unchanged" }),
      ]),
    ).toEqual({ added: 1, updated: 1, replacing: 0 });
  });

  it("counts the added loan blocks that stop saved loan events (ADR 0160)", () => {
    const replaces = [{ kind: "prepayment" as const, date: "2032-01-17" }];
    expect(
      importCounts([
        item({ replaces }),
        item({ replaces: [] }),
        item({ noEffect: true }),
      ]),
    ).toEqual({ added: 3, updated: 0, replacing: 1 });
  });
});

describe("itemLabel", () => {
  it("names a property, and a child row by property and display date", () => {
    expect(itemLabel(item({}))).toBe("Byt A");
    expect(itemLabel(item({ date: "2026-06-01" }))).toBe("Byt A · 01.06.2026");
  });
});

const pair = (before: string, after: string) => ({ before, after });

describe("fieldLabel (ADR 0290 §1)", () => {
  it("names a changed column by its form label in the UI language", () => {
    expect(fieldLabel(en, "purchase_price")).toBe(
      en.propertyForm.purchasePrice,
    );
    const cs = getDict("cs");
    expect(fieldLabel(cs, "purchase_price")).toBe(
      cs.propertyForm.purchasePrice,
    );
    expect(fieldLabel(en, "size_m2")).toBe(en.propertyForm.size);
    expect(fieldLabel(en, "market_value")).toBe(
      en.propertyDetail.fieldMarketValue,
    );
    expect(fieldLabel(en, "end_date")).toBe(en.propertyDetail.fieldEndDate);
    expect(fieldLabel(en, "interest_rate_pa")).toBe(
      en.propertyDetail.fieldInterestRate,
    );
    expect(fieldLabel(en, "contract_maturity_date")).toBe(
      en.propertyDetail.fieldContractMaturity,
    );
  });

  it("has a label for every column an update can change", () => {
    const columns = [
      ...["address", "type", "size_m2", "garage", "purchase_date"],
      ...[
        "purchase_price",
        "appreciation_override_pa",
        "rent_index_override_pa",
      ],
      ...["own_cash", "transaction_costs", "initial_works", "valid_to"],
      ...["market_value", "end_date", "monthly_rent", "initial_principal"],
      ...["fixation_years", "interest_rate_pa", "monthly_instalment"],
      ...["loan_term_years", "contract_maturity_date"],
    ];
    for (const lang of ["en", "cs", "ru"] as const) {
      const t = getDict(lang);
      for (const c of columns) expect(fieldLabel(t, c), c).not.toBe(c);
    }
  });

  it("falls back to the column's own name for a column it does not know", () => {
    expect(fieldLabel(en, "no_such_column")).toBe("no_such_column");
  });
});

describe("changeValues", () => {
  it("formats money, rates, dates, flags and empty values for display", () => {
    expect(
      changeValues(en, {
        field: "purchase_price",
        before: "5000000",
        after: "5100000",
      }),
    ).toEqual(pair(fmtCzk("5000000"), fmtCzk("5100000")));
    expect(
      changeValues(en, {
        field: "interest_rate_pa",
        before: "0.0169",
        after: "0.0199",
      }),
    ).toEqual(pair(fmtPct("0.0169", 2), fmtPct("0.0199", 2)));
    expect(
      changeValues(en, {
        field: "end_date",
        before: null,
        after: "2026-08-31",
      }),
    ).toEqual(pair("—", "31.08.2026"));
    expect(
      changeValues(en, { field: "garage", before: "0", after: "1" }),
    ).toEqual(pair("No", "Yes"));
    expect(
      changeValues(en, { field: "address", before: "A", after: null }),
    ).toEqual(pair("A", "—"));
  });

  // ADR 0185 §4: a change must not read as "7 908 Kč → 7 908 Kč".
  it("shows both sides at full precision when they format alike", () => {
    const instalment = changeValues(en, {
      field: "monthly_instalment",
      before: "7908",
      after: "7908.4",
    });
    expect(
      [instalment.before, instalment.after].map((v) => v.replace(/\s/g, " ")),
    ).toEqual(["7 908,00 Kč", "7 908,40 Kč"]);
    expect(
      changeValues(en, {
        field: "interest_rate_pa",
        before: "0.0169",
        after: "0.01694",
      }),
    ).toEqual(pair(fmtPct("0.0169", 4), fmtPct("0.01694", 4)));
  });

  it("falls back to the stored text when even that precision reads the same", () => {
    expect(
      changeValues(en, {
        field: "monthly_instalment",
        before: "7908",
        after: "7908.004",
      }),
    ).toEqual(pair("7908", "7908.004"));
  });

  it("formats the funding amounts as money (ADR 0119 §8)", () => {
    for (const field of ["own_cash", "transaction_costs", "initial_works"])
      expect(
        changeValues(en, { field, before: null, after: "850000" }),
      ).toEqual(pair("—", fmtCzk("850000")));
  });
});

// Every column an update can change, with a before and an after (the row keys,
// valid_from and start_date, never differ on a matched row): text as typed, a yes/no in
// the user's language, dates as dd.mm.yyyy, money and rates by their column, and other
// numbers as typed.
const NUMBERS: [string | null, string | null][] = [
  ["0.0512", "0.05124"],
  ["1250000", null],
  ["1250000.4", "1250000.45"],
];
const DATES: [string | null, string | null][] = [
  ["2026-01-01", "2027-02-03"],
  [null, "2027-02-03"],
];
/** NUMBERS in a money column. Two sides that read the same in whole Kč are shown to the
 *  haléř, and as stored when even that reads the same (ADR 0185 §4). */
const MONEY = [
  "0.0512 → 0.05124",
  "1 250 000 Kč → —",
  "1 250 000,40 Kč → 1 250 000,45 Kč",
];
/** NUMBERS in a rate column: two sides that read the same are shown to four decimals. */
const RATE = [
  "5,1200 % → 5,1240 %",
  "125 000 000,00 % → —",
  "125 000 040,00 % → 125 000 045,00 %",
];

describe("the import preview's change text", () => {
  // prettier-ignore
  const CHANGES: [string, [string | null, string | null][], string[]][] = [
    ["name", [["Byt A", "Byt B"]], ["Byt A → Byt B"]],
    ["address", [[null, "Praha"]], ["— → Praha"]],
    ["type", [["2+kk", "3+kk"]], ["2+kk → 3+kk"]],
    ["size_m2", NUMBERS, ["0.0512 → 0.05124", "1250000 → —", "1250000.4 → 1250000.45"]],
    ["garage", [["0", "1"]], ["@garage"]],
    ["purchase_date", DATES, ["01.01.2026 → 03.02.2027", "— → 03.02.2027"]],
    ["purchase_price", NUMBERS, MONEY],
    ["appreciation_override_pa", NUMBERS, RATE],
    ["rent_index_override_pa", NUMBERS, RATE],
    ["own_cash", NUMBERS, MONEY],
    ["transaction_costs", NUMBERS, MONEY],
    ["initial_works", NUMBERS, MONEY],
    ["valid_to", DATES, ["01.01.2026 → 03.02.2027", "— → 03.02.2027"]],
    ["market_value", NUMBERS, MONEY],
    ["end_date", DATES, ["01.01.2026 → 03.02.2027", "— → 03.02.2027"]],
    ["monthly_rent", NUMBERS, MONEY],
    ["initial_principal", NUMBERS, MONEY],
    ["fixation_years", NUMBERS, ["0.0512 → 0.05124", "1250000 → —", "1250000.4 → 1250000.45"]],
    ["interest_rate_pa", NUMBERS, RATE],
    ["monthly_instalment", NUMBERS, MONEY],
    ["loan_term_years", NUMBERS, ["0.0512 → 0.05124", "1250000 → —", "1250000.4 → 1250000.45"]],
    ["contract_maturity_date", DATES, ["01.01.2026 → 03.02.2027", "— → 03.02.2027"]],
  ];
  const GARAGE = { en: "No → Yes", cs: "Ne → Ano", ru: "Нет → Да" } as const;

  it.each(["en", "cs", "ru"] as const)("%s", (lang) => {
    const t = getDict(lang);
    for (const [field, pairs, expected] of CHANGES)
      expect(
        // The Current and New cells, pinned as one "before → after" line (ADR 0290).
        pairs.map(([before, after]) => {
          const v = changeValues(t, { field, before, after });
          return `${v.before} → ${v.after}`;
        }),
        field,
      ).toEqual(expected.map((e) => (e === "@garage" ? GARAGE[lang] : e)));
  });
});
