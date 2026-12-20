// @vitest-environment jsdom
//
// The Import preview and report: adds and updates, the changes table and the overwrite
// confirm, stored loan events, and the summary lists' default open state.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, screen, waitFor, within, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Import } from "../Import";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { useUiStore } from "../../../state/uiStore";
import { portfolio } from "../../../engine/__tests__/support/seed";
import { propertiesTemplate } from "../../../import/csv";
import {
  CsvImportProblemsError,
  type CsvImportPreview,
  type ImportItem,
} from "../../../import/csvImport";
import { en } from "../../../i18n/en";
import { failure, success } from "../../../__tests__/support/result";
import { fmtCzk } from "../../../lib/format";
import { ImportSummary } from "../ImportPanels";

const p = en.importPage;
const plan = (items: ImportItem[]): CsvImportPreview => ({
  items,
  problems: [],
});
const previewCsv = vi.fn();
const importCsv = vi.fn();

// ADR 0096 (#34): the Import page previews adds and updates, asks before overwriting,
// shows a problem found at the click (ADR 0229), and keeps the report with links.
describe("ImportPreview", () => {
  const add: ImportItem = {
    file: "properties",
    row: 2,
    kind: "add",
    propertyId: "byt-javorova",
    propertyName: "Byt Javorova",
    date: null,
    changes: [],
  };
  const update: ImportItem = {
    ...add,
    row: 3,
    kind: "update",
    propertyId: "byt-lipova",
    propertyName: "Byt Lipova",
    changes: [{ field: "address", before: "Lipova 5", after: "Lipova 7" }],
  };

  beforeEach(() => {
    previewCsv.mockReset();
    importCsv.mockReset();
    act(() => {
      usePortfolioStore.setState({ importCsv, previewCsv } as never);
    });
  });

  async function choosePropertiesFile(container: HTMLElement) {
    const input = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await userEvent.upload(
      input,
      new File([propertiesTemplate()], "properties.csv", { type: "text/csv" }),
    );
  }

  describe("Import preview (ADR 0096)", () => {
    it("a date before 1900 is refused with a message that names the floor (ADR 0149)", async () => {
      const [header] = propertiesTemplate().split("\n");
      const csv = `${header}\nA,,,,,1850-01-01,100,,,,,\n`;
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      const input = container.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      await userEvent.upload(
        input,
        new File([csv], "properties.csv", { type: "text/csv" }),
      );
      expect(
        await screen.findByText(p.errEarlyDate("1850-01-01", "1900-01-01")),
      ).toBeTruthy();
    });

    it("a failed preview shows why Import is unavailable (#122)", async () => {
      previewCsv.mockResolvedValue(failure(new Error("disk I/O error")));
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);

      await waitFor(() => expect(previewCsv).toHaveBeenCalled());
      expect(
        await screen.findByText(
          /could not be checked against your saved data.*disk I\/O error/,
        ),
      ).toBeTruthy();
    });

    it("the failed-preview banner cannot be dismissed (ADR 0175, #258 item 7)", async () => {
      previewCsv.mockResolvedValue(failure(new Error("disk I/O error")));
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);

      const banner = (await screen.findByText(/could not be checked/)).closest(
        '[role="alert"]',
      ) as HTMLElement;
      expect(
        within(banner).queryByRole("button", { name: en.common.dismiss }),
      ).toBeNull();
    });

    it("the failed-preview error goes once the files are previewed again (ADR 0147)", async () => {
      previewCsv.mockResolvedValueOnce(failure(new Error("disk I/O error")));
      previewCsv.mockResolvedValue(success(plan([add])));
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);
      await screen.findByText(/could not be checked/);

      await choosePropertiesFile(container);

      expect(
        await screen.findByRole("button", { name: p.willAdd(1) }),
      ).toBeTruthy();
      expect(screen.queryByText(/could not be checked/)).toBeNull();
    });

    it("imports a pure-add plan on the first press, with the chosen rows", async () => {
      previewCsv.mockResolvedValue(success(plan([add])));
      importCsv.mockResolvedValue(
        success({
          items: [add],
        }),
      );
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);

      expect(
        await screen.findByRole("button", { name: p.willAdd(1) }),
      ).toBeTruthy();
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      );

      await waitFor(() => expect(importCsv).toHaveBeenCalledTimes(1));
      // The import is sent the chosen rows only and builds its own plan (ADR 0229).
      expect(importCsv.mock.calls[0]).toEqual([
        expect.objectContaining({ properties: expect.any(Array) }),
      ]);
      expect(screen.queryByText(p.confirmOverwriteMsg(1))).toBeNull();
    });

    it("shows each update's changes and asks before overwriting", async () => {
      previewCsv.mockResolvedValue(success(plan([add, update])));
      importCsv.mockResolvedValue(
        success({
          items: [add, update],
        }),
      );
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);

      // ADR 0290 §1: the change as a Field / Current / New row.
      const changes = await screen.findByRole("table", { name: "Byt Lipova" });
      const [, row] = within(changes).getAllByRole("row");
      expect(
        within(row!)
          .getAllByRole("cell")
          .map((c) => c.textContent),
      ).toEqual(["Lipova 5", "Lipova 7"]);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(2, 1, 1) }),
      );
      expect(screen.getByText(p.confirmOverwriteMsg(1))).toBeTruthy();
      expect(importCsv).not.toHaveBeenCalled();

      await userEvent.click(
        screen.getByRole("button", { name: p.confirmOverwrite(1, 2) }),
      );
      await waitFor(() => expect(importCsv).toHaveBeenCalledTimes(1));
      // The import is sent the chosen rows only and builds its own plan (ADR 0229).
      expect(importCsv.mock.calls[0]).toEqual([
        expect.objectContaining({ properties: expect.any(Array) }),
      ]);
    });

    it("Cancel on the confirm row imports nothing", async () => {
      previewCsv.mockResolvedValue(success(plan([update])));
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 0, 1) }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: en.common.cancel }),
      );
      expect(screen.queryByText(p.confirmOverwriteMsg(1))).toBeNull();
      expect(importCsv).not.toHaveBeenCalled();
    });

    it("a change to the stored data closes the confirm row and previews again", async () => {
      previewCsv.mockResolvedValue(success(plan([update])));
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 0, 1) }),
      );
      expect(screen.getByText(p.confirmOverwriteMsg(1))).toBeTruthy();
      const calls = previewCsv.mock.calls.length;

      act(() => usePortfolioStore.setState({ portfolio: { ...portfolio } }));
      expect(screen.queryByText(p.confirmOverwriteMsg(1))).toBeNull();
      await waitFor(() => expect(previewCsv).toHaveBeenCalledTimes(calls + 1));
      expect(importCsv).not.toHaveBeenCalled();
    });

    it("a replaced file hides the old preview until the new one is shown (ADR 0240, #437)", async () => {
      let resolveNext: (value: CsvImportPreview) => void = () => {};
      previewCsv.mockResolvedValueOnce(success(plan([add])));
      previewCsv.mockReturnValueOnce(
        new Promise<CsvImportPreview>((resolve) => {
          resolveNext = resolve;
        }).then(success),
      );
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);
      await screen.findByRole("button", { name: p.importScope(1, 1, 0) });

      await choosePropertiesFile(container);
      await waitFor(() => expect(previewCsv).toHaveBeenCalledTimes(2));

      expect(screen.queryByRole("button", { name: p.willAdd(1) })).toBeNull();
      const button = screen.getByRole("button", {
        name: p.importSelected,
      }) as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      await userEvent.click(button);
      expect(importCsv).not.toHaveBeenCalled();

      act(() => resolveNext(plan([add, update])));
      const next = (await screen.findByRole("button", {
        name: p.importScope(2, 1, 1),
      })) as HTMLButtonElement;
      expect(next.disabled).toBe(false);
    });

    it("a change to the stored data hides the old preview until the new one is shown (ADR 0240, #437)", async () => {
      let resolveNext: (value: CsvImportPreview) => void = () => {};
      previewCsv.mockResolvedValueOnce(success(plan([add])));
      previewCsv.mockReturnValueOnce(
        new Promise<CsvImportPreview>((resolve) => {
          resolveNext = resolve;
        }).then(success),
      );
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);
      await screen.findByRole("button", { name: p.importScope(1, 1, 0) });

      act(() => usePortfolioStore.setState({ portfolio: { ...portfolio } }));
      await waitFor(() => expect(previewCsv).toHaveBeenCalledTimes(2));

      expect(screen.queryByRole("button", { name: p.willAdd(1) })).toBeNull();
      const button = screen.getByRole("button", {
        name: p.importSelected,
      }) as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      await userEvent.click(button);
      expect(importCsv).not.toHaveBeenCalled();

      act(() => resolveNext(plan([add, update])));
      const next = (await screen.findByRole("button", {
        name: p.importScope(2, 1, 1),
      })) as HTMLButtonElement;
      expect(next.disabled).toBe(false);
    });

    it("a plan with problems shows them and offers no import", async () => {
      previewCsv.mockResolvedValue(
        success({
          items: [],
          problems: [
            {
              file: "rents",
              row: 2,
              field: "property_name",
              problem: { code: "unknownProperty", value: "Nope" },
            },
          ],
        }),
      );
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);
      expect(
        await screen.findByText(p.errUnknownProperty("Nope")),
      ).toBeTruthy();
      expect(
        (
          screen.getByRole("button", {
            name: p.importSelected,
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
    });

    it("a problem found at the click shows the problems and offers no import (ADR 0229)", async () => {
      previewCsv.mockResolvedValue(success(plan([add])));
      const problems: CsvImportPreview["problems"] = [
        {
          file: "rents",
          row: 2,
          field: "property_name",
          problem: { code: "unknownProperty", value: "Nope" },
        },
      ];
      importCsv.mockResolvedValue(
        failure(new CsvImportProblemsError({ items: [], problems })),
      );
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await choosePropertiesFile(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      );

      expect(
        await screen.findByText(p.errUnknownProperty("Nope")),
      ).toBeTruthy();
      // The import is sent the chosen rows only: it builds its own plan.
      expect(importCsv.mock.calls).toEqual([
        [expect.objectContaining({ properties: expect.any(Array) })],
      ]);
      expect(
        (
          screen.getByRole("button", {
            name: p.importSelected,
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
      expect(screen.queryByText(p.reportTitle)).toBeNull();
      expect(useUiStore.getState().failure).toBeNull();
    });
  });

  describe("Import report (ADR 0096)", () => {
    it("survives leaving the page and links to each property", async () => {
      previewCsv.mockResolvedValue(success(plan([add])));
      importCsv.mockResolvedValue(
        success({
          items: [add],
        }),
      );
      const first = renderWithPortfolio(<Import />, { route: "import" });
      await choosePropertiesFile(first.container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      );
      await screen.findByText(p.reportTitle);
      first.unmount();

      // Back on the page later: the report is still there.
      renderWithPortfolio(<Import />, { route: "import" });
      expect(screen.getByText(p.reportTitle)).toBeTruthy();
      await userEvent.click(screen.getByRole("button", { name: p.added(1) }));
      await userEvent.click(
        screen.getByRole("button", { name: "Byt Javorova" }),
      );
      expect(useUiStore.getState().route).toBe("property");
      expect(useUiStore.getState().selectedPropertyId).toBe("byt-javorova");
    });
  });
});

// ADR 0290: an update's changes as a Field / Current / New table, and one action bar for
// the overwrite confirm (ADR 0096, ADR 0143).
describe("ImportOverwriteBar", () => {
  const add: ImportItem = {
    file: "properties",
    row: 2,
    kind: "add",
    propertyId: "byt-javorova",
    propertyName: "Byt Javorova",
    date: null,
    changes: [],
  };
  const update: ImportItem = {
    ...add,
    row: 3,
    kind: "update",
    propertyId: "byt-lipova",
    propertyName: "Byt Lipova",
    changes: [
      { field: "purchase_price", before: "4080000", after: "4200000" },
      { field: "no_such_column", before: "a", after: "b" },
    ],
  };

  beforeEach(() => {
    previewCsv.mockReset();
    importCsv.mockReset();
    act(() => {
      usePortfolioStore.setState({ importCsv, previewCsv } as never);
    });
  });

  async function preview(items: ImportItem[]) {
    previewCsv.mockResolvedValue(success(plan(items)));
    const { container } = renderWithPortfolio(<Import />, { route: "import" });
    await userEvent.upload(
      container.querySelector('input[type="file"]') as HTMLInputElement,
      new File([propertiesTemplate()], "properties.csv", { type: "text/csv" }),
    );
  }

  const importButtons = () =>
    screen.queryAllByRole("button", { name: /^Import / });

  describe("Import: the changes table (ADR 0290 §1)", () => {
    it("names each changed field by its form label, the CSV key after it", async () => {
      await preview([add, update]);
      const table = await screen.findByRole("table", { name: "Byt Lipova" });
      const headers = within(table)
        .getAllByRole("columnheader")
        .map((h) => h.textContent);
      expect(headers).toEqual([p.colField, p.colCurrent, p.colNew]);
      const [, price, unknown] = within(table).getAllByRole("row");
      const cells = within(price!).getAllByRole("cell");
      expect(within(price!).getByRole("rowheader").textContent).toBe(
        `${en.propertyForm.purchasePrice} purchase_price`,
      );
      expect(cells.map((c) => c.textContent)).toEqual([
        fmtCzk("4080000"),
        fmtCzk("4200000"),
      ]);
      expect(within(unknown!).getByRole("rowheader").textContent).toBe(
        "no_such_column",
      );
    });

    it("lists the added records without browser bullets", async () => {
      await preview([add, update]);
      await screen.findByRole("table", { name: "Byt Lipova" });
      const added = screen.getByText("Byt Javorova").closest("ul");
      expect(added?.className).toContain("import-records");
    });
  });

  describe("Import: one action bar for the overwrite confirm (ADR 0290 §3)", () => {
    it("swaps Import for one danger button naming both counts", async () => {
      importCsv.mockResolvedValue(success({ items: [add, update] }));
      await preview([add, update]);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(2, 1, 1) }),
      );
      expect(importButtons()).toEqual([]);
      const confirm = screen.getByRole("button", {
        name: p.confirmOverwrite(1, 2),
      });
      expect(confirm.className).toBe("btn danger filled");
      expect(
        screen.getByRole("button", { name: en.common.cancel }).className,
      ).toBe("btn ghost");
      // The message describes both buttons; focus is on Cancel (ADR 0143 §3).
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: en.common.cancel }),
      );
      const described = (b: HTMLElement) =>
        document.getElementById(b.getAttribute("aria-describedby") ?? "")
          ?.textContent;
      expect(described(confirm)).toBe(p.confirmOverwriteMsg(1));
      expect(described(document.activeElement as HTMLElement)).toBe(
        p.confirmOverwriteMsg(1),
      );

      await userEvent.click(confirm);
      await waitFor(() => expect(importCsv).toHaveBeenCalledTimes(1));
    });

    it("Cancel brings back Import, focused, and imports nothing", async () => {
      await preview([add, update]);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(2, 1, 1) }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: en.common.cancel }),
      );
      const run = screen.getByRole("button", { name: p.importScope(2, 1, 1) });
      expect(document.activeElement).toBe(run);
      expect(
        screen.queryByRole("button", { name: p.confirmOverwrite(1, 2) }),
      ).toBeNull();
      expect(importCsv).not.toHaveBeenCalled();
    });

    it("Escape cancels the bar and puts focus back on Import (ADR 0173)", async () => {
      await preview([add, update]);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(2, 1, 1) }),
      );
      await userEvent.keyboard("{Escape}");
      expect(
        screen.queryByRole("button", { name: p.confirmOverwrite(1, 2) }),
      ).toBeNull();
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: p.importScope(2, 1, 1) }),
      );
      expect(importCsv).not.toHaveBeenCalled();
    });

    it("an import that only adds asks nothing and keeps the primary button", async () => {
      importCsv.mockResolvedValue(success({ items: [add] }));
      await preview([add]);
      const run = await screen.findByRole("button", {
        name: p.importScope(1, 1, 0),
      });
      expect(run.className).toBe("btn primary");
      await userEvent.click(run);
      await waitFor(() => expect(importCsv).toHaveBeenCalledTimes(1));
      expect(
        screen.queryByRole("button", { name: en.common.cancel }),
      ).toBeNull();
    });
  });
});

// ADR 0160 (#116): the Import page says how a CSV meets the loan events stored on a
// mortgage block: a refusal names the stored event, an added block lists the events it
// stops and asks first, and a block without effect is noted.
describe("ImportStoredEvents", () => {
  const issue = en.propertyDetail.eventIssue;

  const block: ImportItem = {
    file: "mortgages",
    row: 2,
    kind: "add",
    propertyId: "byt-javorova",
    propertyName: "Byt Javorova",
    date: "2031-01-17",
    changes: [],
  };
  const replacing: ImportItem = {
    ...block,
    replaces: [
      { kind: "recast", date: "2033-01-17" },
      { kind: "prepayment", date: "2040-01-17" },
    ],
  };
  const update: ImportItem = {
    ...block,
    row: 3,
    kind: "update",
    date: "2021-01-17",
    changes: [{ field: "interest_rate_pa", before: "0.0169", after: "0.0179" }],
  };

  beforeEach(() => {
    previewCsv.mockReset();
    importCsv.mockReset();
    importCsv.mockResolvedValue(
      success({
        items: [replacing],
      }),
    );
    act(() => {
      usePortfolioStore.setState({ importCsv, previewCsv } as never);
    });
  });

  /** Any valid file starts a preview; its plan comes from the mock. */
  async function chooseFile(container: HTMLElement) {
    const input = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await userEvent.upload(
      input,
      new File([propertiesTemplate()], "properties.csv", { type: "text/csv" }),
    );
  }

  describe("Import and stored loan events (ADR 0160)", () => {
    it("a refusal names the stored event and its date, not a CSV column", async () => {
      previewCsv.mockResolvedValue(
        success({
          items: [],
          problems: [
            {
              file: "mortgages",
              row: 2,
              field: "",
              problem: {
                code: "storedEvent",
                list: "prepayments",
                date: "2045-01-17",
                rule: "EVENT_AFTER_SCHEDULE_END",
              },
            },
          ],
        }),
      );
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await chooseFile(container);
      expect(
        await screen.findByText(
          p.errStoredEvent(
            p.storedEventKind.prepayments,
            "17.01.2045",
            en.inputRules.EVENT_AFTER_SCHEDULE_END,
          ),
        ),
      ).toBeTruthy();
      expect(
        screen.queryByText("prepayments", { selector: "code" }),
      ).toBeNull();
    });

    it("an added block lists the events it stops and asks before importing", async () => {
      previewCsv.mockResolvedValue(success(plan([replacing])));
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await chooseFile(container);

      expect(
        await screen.findByText(
          p.replacedEvent(issue.RECAST_REPLACED("17.01.2033")),
        ),
      ).toBeTruthy();
      expect(
        screen.getByText(
          p.replacedEvent(issue.PREPAYMENT_REPLACED("17.01.2040")),
        ),
      ).toBeTruthy();

      await userEvent.click(
        screen.getByRole("button", { name: p.importScope(1, 1, 0) }),
      );
      expect(screen.getByText(p.confirmReplaceMsg(1))).toBeTruthy();
      expect(screen.queryByText(p.confirmOverwriteMsg(0))).toBeNull();
      expect(importCsv).not.toHaveBeenCalled();

      await userEvent.click(
        screen.getByRole("button", { name: p.confirmReplace }),
      );
      await waitFor(() => expect(importCsv).toHaveBeenCalledTimes(1));
      // The import is sent the chosen rows only and builds its own plan (ADR 0229).
      expect(importCsv.mock.calls[0]).toEqual([
        expect.objectContaining({ properties: expect.any(Array) }),
      ]);
    });

    it("Cancel on the replace confirmation imports nothing", async () => {
      previewCsv.mockResolvedValue(success(plan([replacing])));
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await chooseFile(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: en.common.cancel }),
      );
      expect(screen.queryByText(p.confirmReplaceMsg(1))).toBeNull();
      expect(importCsv).not.toHaveBeenCalled();
    });

    it("a portfolio change closes the replace confirmation (#286)", async () => {
      previewCsv.mockResolvedValue(success(plan([replacing])));
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await chooseFile(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      );
      expect(screen.getByText(p.confirmReplaceMsg(1))).toBeTruthy();

      act(() => usePortfolioStore.setState({ portfolio: { ...portfolio } }));
      expect(screen.queryByText(p.confirmReplaceMsg(1))).toBeNull();
      expect(importCsv).not.toHaveBeenCalled();
    });

    it("with updates too, the confirm row names both and keeps the overwrite button", async () => {
      previewCsv.mockResolvedValue(success(plan([replacing, update])));
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await chooseFile(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(2, 1, 1) }),
      );
      expect(screen.getByText(p.confirmOverwriteMsg(1))).toBeTruthy();
      expect(screen.getByText(p.confirmReplaceMsg(1))).toBeTruthy();
      expect(
        screen.getByRole("button", { name: p.confirmOverwrite(1, 2) }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: p.confirmReplace }),
      ).toBeNull();
    });

    it("a block without effect is noted and imports on the first press", async () => {
      previewCsv.mockResolvedValue(
        success(plan([{ ...block, date: "2021-01-07", noEffect: true }])),
      );
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      await chooseFile(container);
      expect(await screen.findByText(p.noEffectNote)).toBeTruthy();

      await userEvent.click(
        screen.getByRole("button", { name: p.importScope(1, 1, 0) }),
      );
      await waitFor(() => expect(importCsv).toHaveBeenCalledTimes(1));
      expect(screen.queryByText(p.confirmReplaceMsg(1))).toBeNull();
    });

    it("the report keeps the replaced events", async () => {
      act(() =>
        useUiStore.setState({
          lastImport: {
            items: [replacing],
          },
        }),
      );
      renderWithPortfolio(<Import />, { route: "import" });
      expect(
        screen.getByText(p.replacedEvent(issue.RECAST_REPLACED("17.01.2033"))),
      ).toBeTruthy();
    });
  });
});

// ADR 0203 §3 (#381), ADR 0160: the Import lists keep their default open state. An add
// list opens when one of its adds has notes; the update list opens in the preview and is
// shut in the report.
describe("ImportSummaryDisclosure", () => {
  const add: ImportItem = {
    file: "mortgages",
    row: 2,
    kind: "add",
    propertyId: "byt-javorova",
    propertyName: "Byt Javorova",
    date: "2031-01-17",
    changes: [],
  };
  const addWithNotes: ImportItem = {
    ...add,
    replaces: [{ kind: "recast", date: "2033-01-17" }],
  };
  const update: ImportItem = {
    ...add,
    row: 3,
    kind: "update",
    date: "2021-01-17",
    changes: [{ field: "interest_rate_pa", before: "0.0169", after: "0.0179" }],
  };

  const expanded = (name: string) =>
    screen.getByRole("button", { name }).getAttribute("aria-expanded");

  describe("ImportSummary default open state (ADR 0203 §3, ADR 0160)", () => {
    it("opens an add list when an add has notes, in the preview and the report", () => {
      const { unmount } = render(
        <ImportSummary items={[addWithNotes]} mode="preview" />,
      );
      expect(expanded(p.willAdd(1))).toBe("true");
      unmount();
      render(<ImportSummary items={[addWithNotes]} mode="report" />);
      expect(expanded(p.added(1))).toBe("true");
    });

    it("keeps an add list without notes shut", () => {
      render(<ImportSummary items={[add]} mode="preview" />);
      expect(expanded(p.willAdd(1))).toBe("false");
    });

    it("opens the update list in the preview and keeps it shut in the report", () => {
      const { unmount } = render(
        <ImportSummary items={[update]} mode="preview" />,
      );
      expect(expanded(p.willUpdate(1))).toBe("true");
      unmount();
      render(<ImportSummary items={[update]} mode="report" />);
      expect(expanded(p.updated(1))).toBe("false");
    });

    it("takes the new default when a new preview gives an add notes", () => {
      const { rerender } = render(
        <ImportSummary items={[add]} mode="preview" />,
      );
      expect(expanded(p.willAdd(1))).toBe("false");
      rerender(<ImportSummary items={[addWithNotes]} mode="preview" />);
      expect(expanded(p.willAdd(1))).toBe("true");
    });
  });
});
