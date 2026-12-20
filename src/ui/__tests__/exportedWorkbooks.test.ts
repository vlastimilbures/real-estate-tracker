// Every Excel export the app has, read back from the saved file: the file name, each
// sheet's name, frozen panes, column widths and row count, a bold header row, and every
// cell's value and number format as the model's columns write it (ADR 0010, ADR 0145,
// ADR 0159). ScreenMatchesExport.test.tsx ties those columns to the screen.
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
    expect(rowsOf(ws, sheet.headers.length), ws.name).toEqual(
      expectedRows(sheet),
    );
  });
}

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
