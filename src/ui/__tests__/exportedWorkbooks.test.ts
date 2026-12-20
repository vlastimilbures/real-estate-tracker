// Every Excel export the app has, read back from the saved file: the file name, each
// sheet's name, frozen panes, column widths and row count, a bold header row, and every
// cell's value and number format as the model's columns write it (ADR 0010, ADR 0145,
// ADR 0159). The header row and the first two rows of each sheet are also literal
// values, so a column that shows the wrong field fails here.
import { describe, it, expect, vi, beforeEach } from "vitest";
import ExcelJS from "exceljs";
import { exportTableXlsx, exportWorkbookXlsx } from "../exportXlsx";
import {
  isoDate,
  portfolioProjection,
  propertySchedules,
  rate,
  type Assumptions,
  type Portfolio,
} from "../../engine";
import { assumptions, portfolio } from "../../engine/__tests__/support/seed";
import { withEvents } from "../../engine/__tests__/support/events";
import { mixed } from "../../engine/__tests__/support/mixed";
import { en } from "../../i18n/en";
import { cs } from "../../i18n/cs";
import type { Dictionary } from "../../i18n";
import { projectionSeries } from "../model/projection";
import { projectionExport } from "../model/tableContext";
import { amortizationColumns } from "../model/propertyDetail";
import { compareWorkbook } from "../model/compareXlsx";
import {
  cellFmt,
  cellValue,
  xlsxSheet,
  type XlsxSheetCells,
} from "../model/xlsxExport";
import type { Mode } from "../model/lens";
import { compareResult } from "./support/compareResult";

const save = vi.hoisted(() => vi.fn());
vi.mock("../../platform/saveFile", () => ({ saveFile: save }));

beforeEach(() => {
  save.mockReset();
  save.mockResolvedValue({ kind: "saved", filename: "x.xlsx" });
});

/** What a sheet's layout should be. */
interface Layout {
  name: string;
  widths: number[];
  rowCount: number;
}

/** A written cell as [value, number format, bold]. */
type Written = [unknown, string | null, boolean];

/** The saved workbook, read back. */
async function saved() {
  const [{ filename, data }] = save.mock.calls.at(-1) as [
    { filename: string; data: Uint8Array },
  ];
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data.buffer as ArrayBuffer);
  return { filename, sheets: wb.worksheets };
}

/** Each row of a sheet as its written cells, `columns` wide. */
function rowsOf(ws: ExcelJS.Worksheet, columns: number): Written[][] {
  const out: Written[][] = [];
  ws.eachRow({ includeEmpty: true }, (row) => {
    const cells: Written[] = [];
    for (let i = 1; i <= columns; i++) {
      const c = row.getCell(i);
      cells.push([c.value ?? null, c.numFmt ?? null, c.font?.bold === true]);
    }
    out.push(cells);
  });
  return out;
}

/** What the writer should put in a sheet: the bold headers, each cell as its kind writes
 *  it, then a blank row and the notes as text. */
function expectedRows(sheet: XlsxSheetCells): Written[][] {
  const width = sheet.headers.length;
  const pad = (cells: Written[]): Written[] => [
    ...cells,
    ...Array.from({ length: width - cells.length }, (): Written => [
      null,
      null,
      false,
    ]),
  ];
  const cell = (c: XlsxSheetCells["rows"][number][number]): Written => {
    const v = cellValue(c.kind, c.value);
    return [v, cellFmt(c.kind, v) ?? null, false];
  };
  return [
    sheet.headers.map((h): Written => [h, cellFmt("text", h) ?? null, true]),
    ...sheet.rows.map((cells) => cells.map(cell)),
    ...(sheet.notes.length > 0
      ? [
          pad([]),
          ...sheet.notes.map((n) => pad([cell({ kind: "text", value: n })])),
        ]
      : []),
  ];
}

/** The saved file against the sheets it was built from and their expected layout. */
async function expectWorkbook(
  key: string,
  filename: string,
  sheets: XlsxSheetCells[],
  layouts: Layout[],
) {
  const file = await saved();
  expect(file.filename).toBe(filename);
  expect(file.sheets.map((ws) => ws.name)).toEqual(layouts.map((l) => l.name));
  file.sheets.forEach((ws, i) => {
    const sheet = sheets[i]!;
    const layout = layouts[i]!;
    // The header row and the first column stay in view.
    expect(ws.views).toMatchObject([{ state: "frozen", xSplit: 1, ySplit: 1 }]);
    expect(
      ws.columns.map((c) => c.width),
      ws.name,
    ).toEqual(layout.widths);
    expect(ws.rowCount, ws.name).toBe(layout.rowCount);
    const rows = rowsOf(ws, sheet.headers.length);
    expect(
      rows
        .slice(0, 3)
        .map((r) => r.map(([v]) => (v instanceof Date ? v.toISOString() : v))),
      `${key}, ${ws.name}`,
    ).toEqual(FIRST_ROWS[key]![i]);
    expect(rows, ws.name).toEqual(expectedRows(sheet));
  });
}

/** Each case's sheets, their header row and first two rows as literal values (a date
 *  as its ISO string): what each column holds, checked apart from the model's columns. */
// prettier-ignore
const FIRST_ROWS: Record<string, unknown[][][]> = {
  "amortization exports (Property detail) › development loan with events, en": [
    [
      ["Month", "Due date", "Rate", "Instalment", "Interest", "Principal", "Drawn", "Prepaid", "Prepayment fee", "End balance"],
      [1, "2026-07-01T00:00:00.000Z", 0.049, 8167, 8167, 0, 0, 0, 0, 2000000],
      [2, "2026-08-01T00:00:00.000Z", 0.049, 8167, 8167, 0, 0, 0, 0, 2000000],
    ],
  ],
  "amortization exports (Property detail) › loan events, cs": [
    [
      ["Měsíc", "Datum splatnosti", "Sazba", "Splátka", "Úrok", "Jistina", "Mimořádně splaceno", "Poplatek za mimořádnou splátku", "Konečný zůstatek"],
      [1, "2026-06-17T00:00:00.000Z", 0.0169, 6722, 2102, 4620, 0, 0, 1487652],
      [2, "2026-07-17T00:00:00.000Z", 0.0169, 6722, 2095, 4627, 0, 0, 1483026],
    ],
  ],
  "amortization exports (Property detail) › seed, en": [
    [
      ["Month", "Due date", "Rate", "Instalment", "Interest", "Principal", "End balance"],
      [1, "2026-06-17T00:00:00.000Z", 0.0169, 6722, 2314, 4408, 1638499],
      [2, "2026-07-17T00:00:00.000Z", 0.0169, 6722, 2308, 4414, 1634085],
    ],
  ],
  "projection exports (Projections and Property detail) › mixed with events, en, real": [
    [
      ["Year", "Period", "Value", "Purchases & construction", "Debt", "Undrawn", "Equity", "LTV", "Gross rent", "Effective", "Holding", "NOI", "Interest", "Principal", "Debt svc", "Net CF", "Cash to owner", "DSCR", "New debt", "Prepaid", "Prepayment fees"],
      [2026, "opening", 35730000, null, 11364770, 2500000, 24365230, 0.363, null, null, null, null, null, null, null, null, null, null, null, null, null],
      [2027, "Jul 2026 – Jun 2027", 37813854, 1463415, 12092085, 975610, 25721769, 0.337, 859313, 816347, 236818, 579529, 455488, 312569, 768058, -188528, -334870, 0.75, 1463415, 146341, 0],
    ],
  ],
  "projection exports (Projections and Property detail) › mixed, cs, nominal": [
    [
      ["Rok", "Období", "Hodnota", "Nákupy a výstavba", "Dluh", "Nečerpáno", "Kapitál", "LTV", "Hrubý nájem", "Efektivní", "Náklady", "NOI", "Úrok", "Jistina", "Dluh. služba", "Čistý CF", "Hotovost vlastníkovi", "DSCR", "Nový dluh"],
      [2026, "počátek", 35730000, null, 11515405, 2500000, 24214595, 0.367, null, null, null, null, null, null, null, null, null, null, null],
      [2027, "čvc 2026 – čvn 2027", 38759200, 1500000, 12698937, 1000000, 26060263, 0.345, 880796, 836756, 242738, 594018, 470791, 316468, 787259, -193242, -193242, 0.75, 1500000],
    ],
  ],
  "projection exports (Projections and Property detail) › seed, calendar years, en, nominal": [
    [
      ["Year", "Value", "Debt", "Equity", "LTV", "Gross rent", "Effective", "Holding", "NOI", "Interest", "Principal", "Debt svc", "Net CF", "Cash to owner", "DSCR"],
      [2025, 28730000, 9643892, 19086108, 0.336, null, null, null, null, null, null, null, null, null, null],
      [2026, 29298966, 9332207, 19966760, 0.319, 853192, 810532, 211287, 599245, 334699, 311686, 646384, -47139, -47139, 0.93],
    ],
  ],
  "projection exports (Projections and Property detail) › seed, cs, real": [
    [
      ["Rok", "Období", "Hodnota", "Dluh", "Kapitál", "LTV", "Hrubý nájem", "Efektivní", "Náklady", "NOI", "Úrok", "Jistina", "Dluh. služba", "Čistý CF", "Hotovost vlastníkovi", "DSCR"],
      [2026, "počátek", 28730000, 9515405, 19214595, 0.331, null, null, null, null, null, null, null, null, null, null],
      [2027, "čvc 2026 – čvn 2027", 29150439, 8974573, 20175866, 0.308, 859313, 816347, 211318, 605029, 321870, 308749, 630619, -25589, -25589, 0.96],
    ],
  ],
  "projection exports (Projections and Property detail) › seed, en, nominal": [
    [
      ["Year", "Period", "Value", "Debt", "Equity", "LTV", "Gross rent", "Effective", "Holding", "NOI", "Interest", "Principal", "Debt svc", "Net CF", "Cash to owner", "DSCR"],
      [2026, "opening", 28730000, 9515405, 19214595, 0.331, null, null, null, null, null, null, null, null, null, null],
      [2027, "Jul 2026 – Jun 2027", 29879200, 9198937, 20680263, 0.308, 880796, 836756, 216601, 620155, 329916, 316468, 646384, -26229, -26229, 0.96],
    ],
  ],
  "the Scenario compare workbook › nominal": [
    [
      ["Metric", "base", "shock"],
      ["Starting equity", 19214595, 19214595],
      ["Δ net worth vs Base (without cash)", null, 0],
    ],
    [
      ["Year", "base", "shock"],
      [2026, 19214595, 19214595],
      [2027, 20680263, 20680263],
    ],
    [
      ["Year", "base", "shock"],
      [2026, null, null],
      [2027, -26229, -28983],
    ],
    [
      ["Year", "base", "shock"],
      [2026, 0.331, 0.331],
      [2027, 0.308, 0.308],
    ],
  ],
  "the Scenario compare workbook › real": [
    [
      ["Metric", "base", "shock"],
      ["Starting equity", 19214595, 19214595],
      ["Δ net worth vs Base (without cash)", null, -6969877],
    ],
    [
      ["Year", "base", "shock"],
      [2026, 19214595, 19214595],
      [2027, 20175866, 19060150],
    ],
    [
      ["Year", "base", "shock"],
      [2026, null, null],
      [2027, -25589, -26713],
    ],
    [
      ["Year", "base", "shock"],
      [2026, 0.331, 0.331],
      [2027, 0.308, 0.308],
    ],
  ],
};

const calendarYears: Assumptions = {
  ...assumptions,
  baseDate: isoDate("2025-12-31"),
};

describe("projection exports (Projections and Property detail)", () => {
  // prettier-ignore
  const cases: [string, Dictionary, Portfolio, Assumptions, Mode, Layout][] = [
    ["seed, en, nominal", en, portfolio, assumptions, "nominal",
      { name: "Projection", rowCount: 35, widths: [10, 21, 15, 14, 15, 10, 14, 14, 12, 14, 12, 12, 12, 14, 15, 10] }],
    ["seed, cs, real", cs, portfolio, assumptions, "real",
      { name: "Projekce", rowCount: 35, widths: [10, 21, 15, 14, 15, 10, 13, 12, 12, 12, 12, 12, 14, 13, 22, 10] }],
    ["mixed with events, en, real", en, withEvents(mixed), assumptions, "real",
      { name: "Projection", rowCount: 35, widths: [10, 21, 15, 26, 15, 14, 15, 10, 14, 14, 12, 14, 12, 12, 14, 14, 16, 10, 14, 12, 17] }],
    ["mixed, cs, nominal", cs, mixed, assumptions, "nominal",
      { name: "Projekce", rowCount: 35, widths: [10, 21, 16, 19, 15, 14, 16, 10, 14, 14, 12, 14, 12, 12, 14, 14, 22, 10, 14] }],
    ["seed, calendar years, en, nominal", en, portfolio, calendarYears, "nominal",
      { name: "Projection", rowCount: 35, widths: [10, 15, 14, 15, 10, 14, 14, 12, 14, 12, 12, 12, 14, 15, 10] }],
  ];
  for (const [name, t, p, a, mode, layout] of cases) {
    it(name, async () => {
      const rows = projectionSeries(portfolioProjection(p, a), mode, a);
      const table = projectionExport(
        t,
        { name: "Portfolio", id: "portfolio" },
        rows,
        mode,
        a.baseDate,
      );
      await exportTableXlsx(table);
      await expectWorkbook(
        `projection exports (Projections and Property detail) › ${name}`,
        `portfolio-projection-${mode}.xlsx`,
        [
          xlsxSheet({
            name: table.sheetName,
            columns: table.columns(table.rows),
            rows: table.rows,
            notes: table.notes,
          }),
        ],
        [layout],
      );
    });
  }
});

describe("amortization exports (Property detail)", () => {
  // prettier-ignore
  const cases = [
    ["seed, en", en, portfolio, "javorova",
      { name: "Amortization", rowCount: 363, widths: [10, 12, 10, 12, 10, 11, 14] }],
    ["loan events, cs", cs, withEvents(portfolio), "javorova",
      { name: "Splátkový kalendář", rowCount: 363, widths: [10, 18, 10, 10, 10, 10, 20, 32, 18] }],
    ["development loan with events, en", en, withEvents(mixed), "dev",
      { name: "Amortization", rowCount: 363, widths: [10, 12, 10, 12, 11, 11, 14, 12, 16, 14] }],
  ] as const;
  for (const [name, t, p, id, layout] of cases) {
    it(name, async () => {
      const rows = propertySchedules(
        p.mortgages.filter((m) => m.propertyId === id),
        [id],
        assumptions,
      ).get(id)!.rows;
      await exportTableXlsx({
        filename: `${id}-amortization.xlsx`,
        sheetName: t.xlsx.sheetNames.amortization,
        columns: (shown) => amortizationColumns(t, shown),
        rows,
        notes: [id],
      });
      await expectWorkbook(
        `amortization exports (Property detail) › ${name}`,
        `${id}-amortization.xlsx`,
        [
          xlsxSheet({
            name: t.xlsx.sheetNames.amortization,
            columns: amortizationColumns(t, rows),
            rows,
            notes: [id],
          }),
        ],
        [{ ...layout, widths: [...layout.widths] }],
      );
    });
  }
});

describe("the Scenario compare workbook", () => {
  const results = [
    compareResult("base"),
    compareResult("shock", "shock", {
      inflationShock: { deltaPa: rate("0.06"), durationYears: 3 },
    }),
  ];
  // prettier-ignore
  const widths = {
    nominal: [[36, 15, 15], [10, 15, 15], [10, 14, 14], [10, 10, 10]],
    real: [[36, 15, 16], [10, 15, 15], [10, 13, 13], [10, 10, 10]],
  };
  for (const mode of ["nominal", "real"] as const) {
    it(mode, async () => {
      const book = compareWorkbook(en, results, mode);
      await exportWorkbookXlsx(book);
      const names = ["Key figures", "Net worth", "Net cash flow", "LTV"];
      await expectWorkbook(
        `the Scenario compare workbook › ${mode}`,
        `scenario-compare-${mode}.xlsx`,
        book.sheets,
        names.map((name, i) => ({
          name,
          widths: widths[mode][i]!,
          rowCount: i === 0 ? 13 : 34,
        })),
      );
    });
  }
});
