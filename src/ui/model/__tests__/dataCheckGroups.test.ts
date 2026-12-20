// ADR 0206 (#378): the Dashboard Data check groups its findings by problem, one chip per
// property with that property's detail; portfolio rows first.
import { describe, it, expect } from "vitest";
import { edate, isoDate, type Portfolio } from "../../../engine";
import {
  BASE_DATE,
  assumptions,
  portfolio,
} from "../../../engine/__tests__/support/seed";
import { mixed } from "../../../engine/__tests__/support/mixed";
import { getDict } from "../../../i18n";
import { en } from "../../../i18n/en";
import { cs } from "../../../i18n/cs";
import { ru } from "../../../i18n/ru";
import { fmtCzk, fmtDate, fmtPct } from "../../../lib/format";
import {
  dashboardDataCheck,
  findingFix,
  type DataCheckItem,
} from "../dataCheck";
import { dataCheckGroups, findingText, fixLabel } from "../dataCheckText";

const d = en.dataCheck;
const resetRate = assumptions.postFixationResetRatePa;
const check = (p: Portfolio, asOf: Date, horizonYears = 30, base = BASE_DATE) =>
  dashboardDataCheck(p, { asOf, baseDate: base, horizonYears });
const fiveYears = edate(BASE_DATE, 60); // 07.06.2031

describe("dashboardDataCheck (ADR 0206)", () => {
  it("lists the active properties' findings, the portfolio's own rows first", () => {
    const p: Portfolio = {
      ...portfolio,
      properties: portfolio.properties.map((x) =>
        x.id === "dubova" ? { ...x, active: false } : x,
      ),
    };
    const { attention, defaults } = check(p, fiveYears, 150);
    expect(attention[0]).toMatchObject({ propertyId: null, name: null });
    expect(attention.slice(1).map((r) => r.propertyId)).toEqual([
      "javorova",
      "javorova",
      "lipova",
      "lipova",
    ]);
    expect(defaults.map((r) => r.propertyId)).not.toContain("dubova");
  });
});

describe("dataCheckGroups (ADR 0206 §4)", () => {
  it("the sample at +5 years: two attention lines and two default lines, a chip per property", () => {
    const { attention, defaults } = check(portfolio, fiveYears);
    const a = dataCheckGroups(en, attention, resetRate);
    expect(a.map((g) => g.headline)).toEqual([
      d.valuationStaleGroup("12", 12),
      d.fixationEndedGroup(fmtPct(resetRate)),
    ]);
    const months = en.propertyDetail.monthsCount(60);
    expect(a[0].chips).toEqual([
      {
        propertyId: "javorova",
        name: "Byt Javorova",
        detail: `${months} · 01.06.2026`,
        fix: "records",
      },
      {
        propertyId: "lipova",
        name: "Byt Lipova",
        detail: `${months} · 01.06.2026`,
        fix: "records",
      },
      {
        propertyId: "dubova",
        name: "Byt Dubova",
        detail: `${months} · 01.06.2026`,
        fix: "records",
      },
    ]);
    expect(a[1].chips.map((c) => [c.name, c.detail, c.fix])).toEqual([
      ["Byt Javorova", "17.01.2031", "financing"],
      ["Byt Lipova", "15.01.2029", "financing"],
      ["Byt Dubova", "12.03.2031", "financing"],
    ]);
    const def = dataCheckGroups(en, defaults, resetRate);
    expect(def.map((g) => [g.headline, g.chips.length])).toEqual([
      [d.growthBoth, 3],
      [d.fundingUnknown, 3],
    ]);
    expect(def[0].chips.every((c) => c.detail === null)).toBe(true);
    expect(def[1].chips[0].fix).toBe("editFunding");
  });

  it("keeps different sentences on their own lines", () => {
    const p: Portfolio = {
      ...portfolio,
      properties: portfolio.properties.map((x) =>
        x.id === "lipova"
          ? { ...x, rentIndexOverridePa: assumptions.rentIndexationPa }
          : x,
      ),
    };
    const g = dataCheckGroups(en, check(p, BASE_DATE).defaults, resetRate);
    expect(
      g.map((x) => [x.headline, x.chips.map((c) => c.propertyId)]),
    ).toEqual([
      [d.growthBoth, ["javorova", "dubova"]],
      [d.fundingUnknown, ["javorova", "lipova", "dubova"]],
      [d.growthAppreciation, ["lipova"]],
    ]);
  });

  it("a portfolio row comes first with its own sentence; its chip has no property", () => {
    const { attention } = check(portfolio, BASE_DATE, 150);
    const [first] = dataCheckGroups(en, attention, resetRate);
    expect(first.headline).toBe(
      findingText(en, attention[0].finding, resetRate),
    );
    expect(first.chips).toEqual([
      { propertyId: null, name: null, detail: null, fix: "assumptions" },
    ]);
  });

  it("a fixation gap before a later block keeps its own sentence", () => {
    const item: DataCheckItem = {
      propertyId: "lipova",
      name: "Byt Lipova",
      finding: {
        kind: "fixationEnded",
        block: portfolio.mortgages.find((m) => m.id === "m-lipova")!,
        fixationEnd: isoDate("2029-01-15"),
        until: isoDate("2029-06-01"),
      },
    };
    const [g] = dataCheckGroups(en, [item], resetRate);
    expect(g.headline).toBe(findingText(en, item.finding, resetRate));
    expect(g.chips[0].detail).toBeNull();
  });

  it("gives no valuation and lease ends a line each, the property's value on its chip", () => {
    const lipova = portfolio.properties.find((x) => x.id === "lipova")!;
    const item = (finding: DataCheckItem["finding"]): DataCheckItem => ({
      propertyId: lipova.id,
      name: lipova.name,
      finding,
    });
    const g = dataCheckGroups(
      en,
      [
        item({
          kind: "noValuation",
          purchasePrice: lipova.purchasePrice,
          purchaseDate: lipova.purchaseDate,
          asOf: BASE_DATE,
        }),
        item({ kind: "leaseEnded", endDate: isoDate("2026-04-30") }),
        item({ kind: "leaseEnding", endDate: isoDate("2026-08-31") }),
      ],
      resetRate,
    );
    expect(
      g.map((x) => [x.headline, x.chips[0].detail, x.chips[0].fix]),
    ).toEqual([
      [
        d.noValuationGroup,
        `${fmtCzk(lipova.purchasePrice)} · ${fmtDate(lipova.purchaseDate)}`,
        "records",
      ],
      [d.leaseEndedGroup, "30.04.2026", "records"],
      [d.leaseEndingGroup("3", 3), "31.08.2026", "records"],
    ]);
  });

  it("states each grouped problem in every language", () => {
    for (const t of [en, cs, ru]) {
      const { attention } = check(portfolio, fiveYears);
      const g = dataCheckGroups(t, attention, resetRate);
      expect(g.map((x) => x.headline)).toEqual([
        t.dataCheck.valuationStaleGroup("12", 12),
        t.dataCheck.fixationEndedGroup(fmtPct(resetRate)),
      ]);
      expect(g[0].chips[0].detail).toBe(
        `${t.propertyDetail.monthsCount(60)} · 01.06.2026`,
      );
    }
  });
});

// What the Data check says on the sample and on a portfolio with a pending purchase, a
// development loan and an inactive property, today and later, in every language: each
// line's property, fix and sentence, and the grouped lines with their chips. WORDS holds
// each language's sentences; CASES says which sentence each line and chip has.
// prettier-ignore
const WORDS = {
  en: {
    costs: "Holding costs use the portfolio defaults for: Property tax /yr, Insurance /yr, SVJ /mo, Other /yr, Management (% of collected rent), Maintenance (% of contracted rent).",
    fixation2021: "Loan from 17.01.2021: Its fixation ended on 17.01.2031 and no follow-on block is entered, so the app assumes the reset rate of 4,5 % from then on. Add the terms of the new fixation as a new mortgage block.",
    fixation2022: "Loan from 15.01.2022: Its fixation ended on 15.01.2029 and no follow-on block is entered, so the app assumes the reset rate of 4,5 % from then on. Add the terms of the new fixation as a new mortgage block.",
    fixation2024: "Loan from 12.03.2024: Its fixation ended on 12.03.2031 and no follow-on block is entered, so the app assumes the reset rate of 4,5 % from then on. Add the terms of the new fixation as a new mortgage block.",
    fixationGroup: "The fixation ended and no follow-on block is entered, so the app assumes the reset rate of 4,5 % from the fixation end on. Add the terms of the new fixation as a new mortgage block.",
    funding: "Own cash paid at purchase is not recorded, so Cash invested is not known.",
    fundingFuture: "Own cash for this purchase is not recorded, so Cash invested is not known and the projection derives the down payment: the price less the loan, plus any recorded costs and works.",
    growth: "Uses the portfolio appreciation and rent indexation.",
    months24: "24 months · 01.06.2026",
    months60: "60 months · 01.06.2026",
    noLease: "No lease is in force on 07.06.2026, so rent counts as 0.",
    stale24: "The valuation in use is 24 months old (01.06.2026). Value, equity and LTV start from it as entered: the time between its date and the projection start is not grown.",
    stale60: "The valuation in use is 60 months old (01.06.2026). Value, equity and LTV start from it as entered: the time between its date and the projection start is not grown.",
    staleGroup: "The valuation in use is more than 12 months old. Value, equity and LTV start from it as entered: the time between its date and the projection start is not grown.",
    fix: {edit: "Edit property", editFunding: "Record funding", financing: "Go to Financing", holding: "Go to Holding costs", records: "Go to Records"},
  },
  cs: {
    costs: "Náklady na držbu používají výchozí hodnoty portfolia pro: Daň z nemovitých věcí /rok, Pojištění /rok, SVJ /měs, Ostatní /rok, Správa (% z vybraného nájmu), Údržba (% ze sjednaného nájmu).",
    fixation2021: "Úvěr od 17.01.2021: Fixace skončila 17.01.2031 a není zadán navazující blok, proto aplikace od té doby počítá se sazbou po skončení fixace 4,5 %. Zadejte podmínky nové fixace jako nový blok hypotéky.",
    fixation2022: "Úvěr od 15.01.2022: Fixace skončila 15.01.2029 a není zadán navazující blok, proto aplikace od té doby počítá se sazbou po skončení fixace 4,5 %. Zadejte podmínky nové fixace jako nový blok hypotéky.",
    fixation2024: "Úvěr od 12.03.2024: Fixace skončila 12.03.2031 a není zadán navazující blok, proto aplikace od té doby počítá se sazbou po skončení fixace 4,5 %. Zadejte podmínky nové fixace jako nový blok hypotéky.",
    fixationGroup: "Fixace skončila a není zadán navazující blok, proto aplikace od konce fixace počítá se sazbou po skončení fixace 4,5 %. Zadejte podmínky nové fixace jako nový blok hypotéky.",
    funding: "Vlastní zdroje vložené při koupi nejsou zadané, takže údaj „Vložené vlastní zdroje“ není znám.",
    fundingFuture: "Vlastní zdroje na tento nákup nejsou zadané, takže údaj „Vložené vlastní zdroje“ není znám a projekce platbu při koupi odvodí: cena minus úvěr plus zadané transakční náklady a úpravy.",
    growth: "Používá zhodnocení a indexaci nájmu z předpokladů portfolia.",
    months24: "24 měsíců · 01.06.2026",
    months60: "60 měsíců · 01.06.2026",
    noLease: "K 07.06.2026 neplatí žádný nájem, proto se nájemné počítá jako 0.",
    stale24: "Použité ocenění je staré 24 měsíců (01.06.2026). Hodnota, vlastní kapitál a LTV vycházejí z ocenění tak, jak je zadané: doba mezi jeho datem a začátkem projekce se nezhodnocuje.",
    stale60: "Použité ocenění je staré 60 měsíců (01.06.2026). Hodnota, vlastní kapitál a LTV vycházejí z ocenění tak, jak je zadané: doba mezi jeho datem a začátkem projekce se nezhodnocuje.",
    staleGroup: "Použité ocenění je starší než 12 měsíců. Hodnota, vlastní kapitál a LTV vycházejí z ocenění tak, jak je zadané: doba mezi jeho datem a začátkem projekce se nezhodnocuje.",
    fix: {edit: "Upravit nemovitost", editFunding: "Zadat financování", financing: "Přejít do sekce Financování", holding: "Přejít do sekce Náklady na držbu", records: "Přejít do sekce Záznamy"},
  },
  ru: {
    costs: "Расходы на содержание используют значения портфеля по умолчанию для: Налог на недвижимость /год, Страховка /год, SVJ /мес, Прочее /год, Управление (% от собранной аренды), Обслуживание (% от договорной аренды).",
    fixation2021: "Кредит от 17.01.2021: Фиксация закончилась 17.01.2031, а следующий блок не введён, поэтому приложение с этого момента использует ставку после фиксации 4,5 %. Добавьте условия новой фиксации как новый блок ипотеки.",
    fixation2022: "Кредит от 15.01.2022: Фиксация закончилась 15.01.2029, а следующий блок не введён, поэтому приложение с этого момента использует ставку после фиксации 4,5 %. Добавьте условия новой фиксации как новый блок ипотеки.",
    fixation2024: "Кредит от 12.03.2024: Фиксация закончилась 12.03.2031, а следующий блок не введён, поэтому приложение с этого момента использует ставку после фиксации 4,5 %. Добавьте условия новой фиксации как новый блок ипотеки.",
    fixationGroup: "Фиксация закончилась, а следующий блок не введён, поэтому приложение с конца фиксации использует ставку после фиксации 4,5 %. Добавьте условия новой фиксации как новый блок ипотеки.",
    funding: "Собственные средства, внесённые при покупке, не указаны, поэтому показатель «Вложенные собственные средства» неизвестен.",
    fundingFuture: "Собственные средства на эту покупку не указаны, поэтому показатель «Вложенные собственные средства» неизвестен, а прогноз рассчитывает первоначальный взнос: цена минус кредит плюс указанные расходы на сделку и ремонт.",
    growth: "Использует рост стоимости и индексацию аренды из допущений портфеля.",
    months24: "24 месяца · 01.06.2026",
    months60: "60 месяцев · 01.06.2026",
    noLease: "На 07.06.2026 нет действующей аренды, поэтому арендная плата считается равной 0.",
    stale24: "Используемой оценке 24 месяца (01.06.2026). Стоимость, собственный капитал и LTV исходят из неё в том виде, как она введена: рост за время между её датой и началом прогноза не учитывается.",
    stale60: "Используемой оценке 60 месяцев (01.06.2026). Стоимость, собственный капитал и LTV исходят из неё в том виде, как она введена: рост за время между её датой и началом прогноза не учитывается.",
    staleGroup: "Используемой оценке больше 12 месяцев. Стоимость, собственный капитал и LTV исходят из неё в том виде, как она введена: рост за время между её датой и началом прогноза не учитывается.",
    fix: {edit: "Изменить объект", editFunding: "Указать финансирование", financing: "Перейти к разделу «Финансирование»", holding: "Перейти к разделу «Расходы на содержание»", records: "Перейти к разделу «Записи»"},
  },
} as const;

type WordKey = Exclude<keyof (typeof WORDS)["en"], "fix">;
type Fix = keyof (typeof WORDS)["en"]["fix"];
/** A line: its property, its fix, its sentence's WORDS key. */
type WantLine = [string, Fix, WordKey];
/** A chip: property id, name, detail (a WORDS key after "@", a date, or none), fix. */
type WantChip = [string, string, string | null, Fix];
type WantGroup = [string, WordKey, WantChip[]];
interface WantCheck {
  attention: WantLine[];
  defaults: WantLine[];
  /** The attention list's groups, then the defaults'. */
  groups: [WantGroup[], WantGroup[]];
}

// prettier-ignore
const CASES: [string, Portfolio, Date, WantCheck][] = [
  ["sample today", portfolio, BASE_DATE, {
    attention: [
    ],
    defaults: [
      ["javorova", "edit", "growth"],
      ["javorova", "editFunding", "funding"],
      ["lipova", "edit", "growth"],
      ["lipova", "editFunding", "funding"],
      ["dubova", "edit", "growth"],
      ["dubova", "editFunding", "funding"],
    ],
    groups: [
      [
      ],
      [
        ["growthDefault", "growth", [
          ["javorova", "Byt Javorova", null, "edit"],
          ["lipova", "Byt Lipova", null, "edit"],
          ["dubova", "Byt Dubova", null, "edit"],
        ]],
        ["fundingUnknown", "funding", [
          ["javorova", "Byt Javorova", null, "editFunding"],
          ["lipova", "Byt Lipova", null, "editFunding"],
          ["dubova", "Byt Dubova", null, "editFunding"],
        ]],
      ],
    ],
  }],
  ["sample +5y", portfolio, edate(BASE_DATE, 60), {
    attention: [
      ["javorova", "records", "stale60"],
      ["javorova", "financing", "fixation2021"],
      ["lipova", "records", "stale60"],
      ["lipova", "financing", "fixation2022"],
      ["dubova", "records", "stale60"],
      ["dubova", "financing", "fixation2024"],
    ],
    defaults: [
      ["javorova", "edit", "growth"],
      ["javorova", "editFunding", "funding"],
      ["lipova", "edit", "growth"],
      ["lipova", "editFunding", "funding"],
      ["dubova", "edit", "growth"],
      ["dubova", "editFunding", "funding"],
    ],
    groups: [
      [
        ["valuationStale", "staleGroup", [
          ["javorova", "Byt Javorova", "@months60", "records"],
          ["lipova", "Byt Lipova", "@months60", "records"],
          ["dubova", "Byt Dubova", "@months60", "records"],
        ]],
        ["fixationEnded", "fixationGroup", [
          ["javorova", "Byt Javorova", "17.01.2031", "financing"],
          ["lipova", "Byt Lipova", "15.01.2029", "financing"],
          ["dubova", "Byt Dubova", "12.03.2031", "financing"],
        ]],
      ],
      [
        ["growthDefault", "growth", [
          ["javorova", "Byt Javorova", null, "edit"],
          ["lipova", "Byt Lipova", null, "edit"],
          ["dubova", "Byt Dubova", null, "edit"],
        ]],
        ["fundingUnknown", "funding", [
          ["javorova", "Byt Javorova", null, "editFunding"],
          ["lipova", "Byt Lipova", null, "editFunding"],
          ["dubova", "Byt Dubova", null, "editFunding"],
        ]],
      ],
    ],
  }],
  ["mixed today", mixed, BASE_DATE, {
    attention: [
      ["dev", "records", "noLease"],
    ],
    defaults: [
      ["javorova", "edit", "growth"],
      ["javorova", "editFunding", "funding"],
      ["lipova", "edit", "growth"],
      ["lipova", "editFunding", "funding"],
      ["dubova", "edit", "growth"],
      ["dubova", "editFunding", "funding"],
      ["future", "editFunding", "fundingFuture"],
      ["dev", "edit", "growth"],
      ["dev", "holding", "costs"],
      ["dev", "editFunding", "funding"],
    ],
    groups: [
      [
        ["noLease", "noLease", [
          ["dev", "Dev unit", null, "records"],
        ]],
      ],
      [
        ["growthDefault", "growth", [
          ["javorova", "Byt Javorova", null, "edit"],
          ["lipova", "Byt Lipova", null, "edit"],
          ["dubova", "Byt Dubova", null, "edit"],
          ["dev", "Dev unit", null, "edit"],
        ]],
        ["fundingUnknown", "funding", [
          ["javorova", "Byt Javorova", null, "editFunding"],
          ["lipova", "Byt Lipova", null, "editFunding"],
          ["dubova", "Byt Dubova", null, "editFunding"],
          ["dev", "Dev unit", null, "editFunding"],
        ]],
        ["fundingUnknown", "fundingFuture", [
          ["future", "Future buy", null, "editFunding"],
        ]],
        ["costDefaults", "costs", [
          ["dev", "Dev unit", null, "holding"],
        ]],
      ],
    ],
  }],
  ["mixed +2y", mixed, edate(BASE_DATE, 24), {
    attention: [
      ["javorova", "records", "stale24"],
      ["lipova", "records", "stale24"],
      ["dubova", "records", "stale24"],
      ["dev", "records", "stale24"],
    ],
    defaults: [
      ["javorova", "edit", "growth"],
      ["javorova", "editFunding", "funding"],
      ["lipova", "edit", "growth"],
      ["lipova", "editFunding", "funding"],
      ["dubova", "edit", "growth"],
      ["dubova", "editFunding", "funding"],
      ["future", "edit", "growth"],
      ["future", "holding", "costs"],
      ["future", "editFunding", "fundingFuture"],
      ["dev", "edit", "growth"],
      ["dev", "holding", "costs"],
      ["dev", "editFunding", "funding"],
    ],
    groups: [
      [
        ["valuationStale", "staleGroup", [
          ["javorova", "Byt Javorova", "@months24", "records"],
          ["lipova", "Byt Lipova", "@months24", "records"],
          ["dubova", "Byt Dubova", "@months24", "records"],
          ["dev", "Dev unit", "@months24", "records"],
        ]],
      ],
      [
        ["growthDefault", "growth", [
          ["javorova", "Byt Javorova", null, "edit"],
          ["lipova", "Byt Lipova", null, "edit"],
          ["dubova", "Byt Dubova", null, "edit"],
          ["future", "Future buy", null, "edit"],
          ["dev", "Dev unit", null, "edit"],
        ]],
        ["fundingUnknown", "funding", [
          ["javorova", "Byt Javorova", null, "editFunding"],
          ["lipova", "Byt Lipova", null, "editFunding"],
          ["dubova", "Byt Dubova", null, "editFunding"],
          ["dev", "Dev unit", null, "editFunding"],
        ]],
        ["costDefaults", "costs", [
          ["future", "Future buy", null, "holding"],
          ["dev", "Dev unit", null, "holding"],
        ]],
        ["fundingUnknown", "fundingFuture", [
          ["future", "Future buy", null, "editFunding"],
        ]],
      ],
    ],
  }],
];

describe("the Data check's words", () => {
  for (const lang of ["en", "cs", "ru"] as const)
    for (const [name, p, asOf, want] of CASES)
      it(`${lang}: ${name}`, () => {
        const t = getDict(lang);
        const w = WORDS[lang];
        const word = (key: string) => w[key as WordKey];
        const { attention, defaults } = check(p, asOf);
        const line = (i: DataCheckItem) => {
          const fix = findingFix(i.finding);
          return [
            i.propertyId,
            fix,
            fixLabel(t, fix),
            findingText(t, i.finding, resetRate),
          ];
        };
        const wantLine = ([id, fix, key]: WantLine) => [
          id,
          fix,
          w.fix[fix],
          word(key),
        ];
        expect(attention.map(line)).toEqual(want.attention.map(wantLine));
        expect(defaults.map(line)).toEqual(want.defaults.map(wantLine));
        const groups = (items: DataCheckItem[]) =>
          dataCheckGroups(t, items, resetRate).map((g) => [
            g.kind,
            g.headline,
            g.chips.map((c) => [c.propertyId, c.name, c.detail, c.fix]),
          ]);
        const wantGroups = (gs: WantGroup[]) =>
          gs.map(([kind, key, chips]) => [
            kind,
            word(key),
            chips.map(([id, chipName, detail, fix]) => [
              id,
              chipName,
              detail?.startsWith("@") ? word(detail.slice(1)) : detail,
              fix,
            ]),
          ]);
        expect([groups(attention), groups(defaults)]).toEqual(
          want.groups.map(wantGroups),
        );
      });

  it.each(["en", "cs", "ru"] as const)(
    "%s: every holding cost named in a cost-defaults line",
    (lang) => {
      const text = findingText(
        getDict(lang),
        {
          kind: "costDefaults",
          fields: [
            "propertyTaxYr",
            "insuranceYr",
            "svjMonthly",
            "otherYr",
            "mgmtPctRent",
            "maintPctRent",
          ],
        },
        resetRate,
      );
      expect(text).toBe(WORDS[lang].costs);
    },
  );
});
