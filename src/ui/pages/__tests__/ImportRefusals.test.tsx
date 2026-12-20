// @vitest-environment jsdom
//
// What the Import page refuses: out-of-range values and sizes with the range text, and
// an unknown property, reported once by the import plan.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, screen, waitFor, within, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Import } from "../Import";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { success } from "../../../__tests__/support/result";
import { en } from "../../../i18n/en";
import { useUiStore } from "../../../state/uiStore";
import type { Sql } from "../../../data/sql";
import { openMemorySql } from "../../../data/__tests__/betterSqlite";
import { migrate } from "../../../data/migrations";
import { seedIfEmpty } from "../../../data/seed";

const previewCsv = vi.fn();

// #464: the English text the Import page shows for an out-of-range fixation, a loan term
// of 0, an out-of-range size and a date before the floor, pinned literally so moving the
// input rules cannot change it.
describe("ImportRangeMessages", () => {
  beforeEach(() => {
    previewCsv.mockReset();
    previewCsv.mockResolvedValue(success({ items: [], problems: [] }));
    act(() => {
      usePortfolioStore.setState({ previewCsv } as never);
    });
  });

  /** A table cell whose text is exactly `text`. */
  const cell = (text: string) =>
    screen.getByText((_, el) =>
      el?.tagName === "TD" ? el.textContent === text : false,
    );

  /** Upload `csv` on the row of file input `index` (0 properties … 3 mortgages). */
  async function upload(index: number, name: string, csv: string) {
    const { container } = renderWithPortfolio(<Import />, { route: "import" });
    const input = container.querySelectorAll('input[type="file"]')[
      index
    ] as HTMLInputElement;
    await userEvent.upload(input, new File([csv], name, { type: "text/csv" }));
  }

  describe("Import range messages (English)", () => {
    it("names the size range and the date floor", async () => {
      await upload(
        0,
        "properties.csv",
        "name,size_m2,purchase_date,purchase_price\n" +
          "A,10000.1,2020-01-01,100\n" +
          "B,50,1899-12-31,100\n",
      );
      await waitFor(() =>
        expect(
          cell(
            "Must be a number from 1 to 10 000 with at most one decimal place",
          ),
        ).toBeTruthy(),
      );
      expect(
        cell(
          '"1899-12-31" is before 1900-01-01, the earliest date the app accepts — check the year for a typo',
        ),
      ).toBeTruthy();
    });

    it("names the fixation range and a loan term of 0", async () => {
      await upload(
        3,
        "mortgages.csv",
        "property_name,start_date,initial_principal,fixation_years,interest_rate_pa,monthly_instalment,loan_term_years\n" +
          "Byt Javorova,2020-01-01,1000000,51,0.05,6000,30\n" +
          "Byt Lipova,2020-01-01,1000000,5,0.05,6000,0\n",
      );
      await waitFor(() =>
        expect(cell("Must be a whole number from 0 to 50")).toBeTruthy(),
      );
      expect(
        cell('"0" — the loan term must be at least one year'),
      ).toBeTruthy();
    });
  });
});

// ADR 0236 §1: a CSV size with two or more decimals, or outside the range, is refused
// with a message naming the limit.
describe("ImportSizeRange", () => {
  beforeEach(() => {
    previewCsv.mockReset();
    previewCsv.mockResolvedValue(success({ items: [], problems: [] }));
    act(() => {
      usePortfolioStore.setState({ previewCsv } as never);
    });
  });

  /** The table cells whose text is `text`, spaces of any kind alike. */
  const cells = (text: string) =>
    screen.getAllByText((_, el) =>
      el?.tagName === "TD"
        ? (el.textContent ?? "").replace(/\s/g, " ") ===
          text.replace(/\s/g, " ")
        : false,
    );

  describe("a CSV size the form would refuse (ADR 0236 §1)", () => {
    it("lists the size error naming the range and one decimal place", async () => {
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      const input = container.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      await userEvent.upload(
        input,
        new File(
          [
            "name,size_m2,purchase_date,purchase_price\n" +
              "A,54.55,2020-01-01,100\n" +
              "B,0,2020-01-01,100\n",
          ],
          "properties.csv",
          { type: "text/csv" },
        ),
      );
      // Both rows read the one range message (ADR 0259): 54.55 and the whole size 0,
      // which reads the size's rule, not "a whole number".
      await waitFor(() =>
        expect(cells(en.forms.sizeRange("1", "10 000"))).toHaveLength(2),
      );
    });
  });
});

// ADR 0257 §2: a merged row the import plan refuses for an out-of-range value shows in the
// "Import refused" table with the range text the parse step uses (forms.intRange,
// forms.sizeRange, the one range message of ADR 0259), on its file, row and column.
describe("ImportMergedRange", () => {
  beforeEach(() => {
    previewCsv.mockReset();
    previewCsv.mockResolvedValue(
      success({
        items: [],
        problems: [
          {
            file: "mortgages",
            row: 2,
            field: "fixation_years",
            problem: { code: "outOfRange", value: "60", min: 0, max: 50 },
          },
          {
            file: "mortgages",
            row: 3,
            field: "size_m2",
            problem: { code: "sizeRange", value: "20000", min: 1, max: 10000 },
          },
        ],
      }),
    );
    act(() => {
      usePortfolioStore.setState({ previewCsv } as never);
    });
  });

  describe("a merged row out of range (ADR 0257)", () => {
    it("shows the CSV range text in the Import refused table", async () => {
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      const input = container.querySelectorAll(
        'input[type="file"]',
      )[3] as HTMLInputElement;
      await userEvent.upload(
        input,
        new File(
          [
            "property_name,start_date,initial_principal,fixation_years,interest_rate_pa,monthly_instalment,loan_term_years\n" +
              "Byt Javorova,2020-01-01,1000000,5,0.05,6000,30\n",
          ],
          "mortgages.csv",
          { type: "text/csv" },
        ),
      );
      const refused = await screen.findByRole("region", {
        name: en.importPage.importRefused,
      });
      expect(
        within(refused).getByText("Must be a whole number from 0 to 50"),
      ).toBeTruthy();
      expect(
        within(refused).getByText(
          "Must be a number from 1 to 10 000 with at most one decimal place",
        ),
      ).toBeTruthy();
    });
  });
});

// ADR 0254 on the real store and a seeded in-memory DB: a child file that names an
// unknown property gets no cell error in its file's table and keeps its row; the name is
// reported once, by the import plan, in the "Import refused" table.
describe("ImportUnknownPropertyOnce", () => {
  const p = en.importPage;
  const VH = "property_name,valid_from,valid_to,market_value";
  const PH = "name,purchase_date,purchase_price";

  async function openSeeded(): Promise<Sql> {
    const sql = openMemorySql();
    await migrate(sql);
    await seedIfEmpty(sql);
    return sql;
  }

  beforeEach(async () => {
    await act(() => usePortfolioStore.getState().init(openSeeded));
    act(() => useUiStore.setState({ route: "import" }));
  });

  /** Choose `csv` as the file of the row at `index` (0 properties, 1 valuations). */
  async function choose(
    container: HTMLElement,
    index: number,
    name: string,
    csv: string,
  ) {
    const input = container.querySelectorAll('input[type="file"]')[
      index
    ] as HTMLInputElement;
    await userEvent.upload(input, new File([csv], name, { type: "text/csv" }));
  }

  describe("an unknown property is reported once, by the import plan (ADR 0254)", () => {
    it("a child file naming an unknown property keeps its row and the plan lists the name once", async () => {
      const { container } = render(<Import />);
      await choose(
        container,
        1,
        "valuations.csv",
        `${VH}\nByt Javorova,2027-06-01,,12000000\nByt Neexistujici,2027-06-01,,9000000\n`,
      );

      // The parser keeps both rows: no cell error, the file reads as ready.
      expect(await screen.findByText(p.rowsReady(2))).toBeTruthy();
      expect(screen.queryByText(p.errorsBadge(1))).toBeNull();
      expect(screen.queryByText(p.fixErrors)).toBeNull();

      // The plan refuses the name, once.
      const refused = await screen.findByRole("region", {
        name: p.importRefused,
      });
      expect(
        within(refused).getByText(p.errUnknownProperty("Byt Neexistujici")),
      ).toBeTruthy();
      expect(
        screen.getAllByText(p.errUnknownProperty("Byt Neexistujici")),
      ).toHaveLength(1);
    });

    it("a child row whose property's own row has an error gets no knock-on error", async () => {
      const { container } = render(<Import />);
      // Byt Nova's properties row has no price, so the parser drops it.
      await choose(
        container,
        0,
        "properties.csv",
        `${PH}\nByt Nova,2020-01-01,\n`,
      );
      await choose(
        container,
        1,
        "valuations.csv",
        `${VH}\nByt Nova,2027-06-01,,9000000\n`,
      );

      // Only the properties file's own error; the valuations row is kept.
      expect(await screen.findByText(p.rowsReady(1))).toBeTruthy();
      expect(screen.getAllByText(p.errorsBadge(1))).toHaveLength(1);
      expect(screen.queryByText(p.errUnknownProperty("Byt Nova"))).toBeNull();
    });
  });
});
