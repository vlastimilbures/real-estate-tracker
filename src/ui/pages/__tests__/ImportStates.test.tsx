// @vitest-environment jsdom
//
// The Import page's file rows and its states: one row per file type and what each row
// shows, a file with no data rows, and the transitions between choosing, previewing
// and importing.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Import } from "../Import";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { usePortfolioStore } from "../../../state/portfolioStore";
import {
  CSV_MAX_BYTES,
  parseProperties,
  valuationsTemplate,
} from "../../../state/csv";
import { csvErrorText } from "../../model/importMessages";
import { EMPTY } from "../../../lib/format";
import { en } from "../../../i18n/en";
import { cs } from "../../../i18n/cs";
import { ru } from "../../../i18n/ru";
import { success, failure } from "../../../__tests__/support/result";
import { portfolio } from "../../../engine/__tests__/support/seed";
import { propertiesTemplate } from "../../../import/csv";
import {
  CsvImportProblemsError,
  type CsvImportPreview,
  type ImportItem,
} from "../../../import/csvImport";

const p = en.importPage;
const previewCsv = vi.fn();

// ADR 0212 (#389): the Import page lists its four file types as rows of one panel; each
// row is its own drop target and its controls name the type.
describe("ImportFileRows", () => {
  beforeEach(() => {
    previewCsv.mockReset();
    previewCsv.mockResolvedValue(success({ items: [], problems: [] }));
    act(() => {
      usePortfolioStore.setState({ previewCsv } as never);
    });
  });

  const types = [
    [p.propertiesTitle, "properties.csv"],
    [p.valuationsTitle, "valuations.csv"],
    [p.rentsTitle, "rents.csv"],
    [p.mortgagesTitle, "mortgages.csv"],
  ] as const;

  const rowOf = (title: string) =>
    screen.getByText(title, { selector: ".import-row-type" }).closest("li")!;

  const valuations = () =>
    new File([valuationsTemplate()], "my-valuations.csv", { type: "text/csv" });

  describe("Import files: one panel, one row per type (ADR 0212 §1)", () => {
    it("lists the four types in order with their file names, in one panel", () => {
      renderWithPortfolio(<Import />, { route: "import" });
      expect(screen.getByRole("list").getAttribute("role")).toBe("list");
      const panel = screen
        .getByRole("heading", { name: p.filesTitle })
        .closest("section, .panel") as HTMLElement;
      const rows = within(panel).getAllByRole("listitem");
      expect(
        rows.map((r) => r.querySelector(".import-row-type")?.textContent),
      ).toEqual(types.map(([title]) => title));
      expect(
        rows.map((r) => r.querySelector(".import-row-file")?.textContent),
      ).toEqual(types.map(([, file]) => file));
      expect(within(panel).getByText(p.dropOnRow)).toBeTruthy();
      // The old per-type panels are gone.
      expect(
        screen.queryByRole("heading", { name: p.valuationsTitle }),
      ).toBeNull();
    });

    it("each control's name says its type (§3)", () => {
      renderWithPortfolio(<Import />, { route: "import" });
      for (const [title] of types) {
        const row = rowOf(title);
        expect(
          within(row).getByRole("button", { name: p.chooseFileFor(title) }),
        ).toBeTruthy();
        expect(
          within(row).getByRole("button", { name: p.templateFor(title) }),
        ).toBeTruthy();
      }
    });

    it("a chosen file's name, status and re-upload sit on its row", async () => {
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      const inputs = container.querySelectorAll('input[type="file"]');
      await userEvent.upload(inputs[1] as HTMLInputElement, valuations());
      await waitFor(() => expect(previewCsv).toHaveBeenCalled());
      const row = rowOf(p.valuationsTitle);
      expect(row.querySelector(".import-row-file")?.textContent).toBe(
        "my-valuations.csv",
      );
      expect(within(row).getByText(p.rowsReady(1))).toBeTruthy();
      const again = within(row).getByRole("button", {
        name: p.reuploadFor(p.valuationsTitle, "my-valuations.csv"),
      });
      expect(again.textContent).toBe(p.reuploadShort);
    });
  });

  describe("each row is its own drop target (ADR 0212 §2)", () => {
    it("a file dropped on a row is that row's type, whatever its name", async () => {
      renderWithPortfolio(<Import />, { route: "import" });
      const row = rowOf(p.valuationsTitle);
      fireEvent.dragOver(row, { dataTransfer: { files: [] } });
      expect(row.className).toContain("drag-over");
      // Named like a properties file, dropped on Valuations: read as valuations.
      const f = new File([valuationsTemplate()], "properties.csv", {
        type: "text/csv",
      });
      fireEvent.drop(row, { dataTransfer: { files: [f] } });
      expect(row.className).not.toContain("drag-over");
      await waitFor(() =>
        expect(within(row).getByText(p.rowsReady(1))).toBeTruthy(),
      );
      expect(row.querySelector(".import-row-file.is-chosen")?.textContent).toBe(
        "properties.csv",
      );
      expect(
        rowOf(p.propertiesTitle).querySelector(".import-row-file.is-chosen"),
      ).toBeNull();
      expect(
        within(rowOf(p.propertiesTitle)).queryByText(p.rowsReady(1)),
      ).toBeNull();
    });

    it("moving onto the row's own parts keeps the state; leaving the row clears it", () => {
      renderWithPortfolio(<Import />, { route: "import" });
      const row = rowOf(p.rentsTitle);
      const button = within(row).getByRole("button", {
        name: p.chooseFileFor(p.rentsTitle),
      });
      fireEvent.dragEnter(row);
      fireEvent.dragOver(row, { dataTransfer: { files: [] } });
      // Onto the button: enter there (bubbling to the row), then leave the row's own box.
      fireEvent.dragEnter(button);
      fireEvent.dragLeave(row);
      expect(row.className).toContain("drag-over");
      // Off the button and out of the row.
      fireEvent.dragLeave(button);
      expect(row.className).not.toContain("drag-over");
    });
  });

  describe("a file's errors sit under its row (ADR 0212 §4)", () => {
    it("lists the errors in a table inside the row", async () => {
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      const inputs = container.querySelectorAll('input[type="file"]');
      await userEvent.upload(
        inputs[1] as HTMLInputElement,
        new File(
          [
            "property_name,valid_from,valid_to,market_value\nByt Javorova,not-a-date,,10200000\n",
          ],
          "v.csv",
          { type: "text/csv" },
        ),
      );
      const row = rowOf(p.valuationsTitle);
      await waitFor(() =>
        expect(within(row).getByText(p.errorsBadge(1))).toBeTruthy(),
      );
      expect(row.querySelector("table")).not.toBeNull();
      // The table's region names its file type, so two files' errors read apart
      // (ADR 0225 §1).
      expect(
        within(row).getByRole("region", {
          name: p.errorsTableName(p.valuationsTitle, 1),
        }),
      ).toBeTruthy();
    });
  });

  describe("an oversize file is refused before it is read (ADR 0053)", () => {
    /** A one-byte file that claims `size`, with its read spied on. */
    const claiming = (size: number) => {
      const f = new File(["x"], "big.csv", { type: "text/csv" });
      Object.defineProperty(f, "size", { value: size });
      return { f, read: vi.spyOn(f, "arrayBuffer") };
    };

    it("over the limit: today's refusal, and the file is never read", async () => {
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      const { f, read } = claiming(CSV_MAX_BYTES + 1);
      const inputs = container.querySelectorAll('input[type="file"]');
      await userEvent.upload(inputs[0] as HTMLInputElement, f);
      const row = rowOf(p.propertiesTitle);
      await waitFor(() =>
        expect(within(row).getByText(p.errorsBadge(1))).toBeTruthy(),
      );
      expect(read).not.toHaveBeenCalled();
      // The same refusal the parser gives a file of that many bytes.
      const parsed = parseProperties(new Uint8Array(CSV_MAX_BYTES + 1));
      expect(parsed.errors).toHaveLength(1);
      const cells = Array.from(
        row.querySelectorAll("tbody td"),
        (td) => td.textContent,
      );
      expect(cells).toEqual([
        p.wholeFile,
        EMPTY,
        csvErrorText(en, parsed.errors[0]!.error),
      ]);
      expect(cells[2]).toBe(p.errFileTooLarge(2));
    });

    it("dropped over the limit: refused, and the file is never read", async () => {
      renderWithPortfolio(<Import />, { route: "import" });
      const { f, read } = claiming(CSV_MAX_BYTES + 1);
      const row = rowOf(p.propertiesTitle);
      fireEvent.drop(row, { dataTransfer: { files: [f] } });
      await waitFor(() =>
        expect(within(row).getByText(p.errFileTooLarge(2))).toBeTruthy(),
      );
      expect(read).not.toHaveBeenCalled();
    });

    it("at the limit: the file is read", async () => {
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      const { f, read } = claiming(CSV_MAX_BYTES);
      const inputs = container.querySelectorAll('input[type="file"]');
      await userEvent.upload(inputs[0] as HTMLInputElement, f);
      await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    });
  });

  describe("translated names (ADR 0212 §3)", () => {
    it("cs and ru name the type in each control, starting with the visible text", () => {
      for (const t of [en, cs, ru]) {
        const visible = (s: string) => s.replace(/…$/, "");
        expect(
          t.importPage.chooseFileFor(t.importPage.valuationsTitle),
        ).toMatch(new RegExp(`^${visible(t.importPage.chooseFile)}`));
        expect(
          t.importPage.reuploadFor(t.importPage.valuationsTitle, "v.csv"),
        ).toMatch(new RegExp(`^${visible(t.importPage.reuploadShort)}`));
        expect(
          t.importPage.chooseFileFor(t.importPage.valuationsTitle),
        ).toContain(t.importPage.valuationsTitle);
        expect(
          t.importPage.templateFor(t.importPage.valuationsTitle),
        ).toContain(t.importPage.valuationsTitle);
        expect(
          t.importPage.reuploadFor(t.importPage.valuationsTitle, "v.csv"),
        ).toContain("v.csv");
      }
    });
  });
});

// ADR 0185 §5: a file with no data rows is not shown as success. Its badge says so, and
// "already up to date" needs at least one record in the preview.
describe("ImportNoRows", () => {
  beforeEach(() => {
    previewCsv.mockReset();
    previewCsv.mockResolvedValue(success({ items: [], problems: [] }));
    act(() => {
      usePortfolioStore.setState({ previewCsv } as never);
    });
  });

  describe("a CSV file with no data rows (ADR 0185 §5)", () => {
    it("shows a neutral no-data badge and no up-to-date line", async () => {
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      const input = container.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      await userEvent.upload(
        input,
        new File(["name,purchase_date,purchase_price\n"], "properties.csv", {
          type: "text/csv",
        }),
      );
      await waitFor(() => expect(previewCsv).toHaveBeenCalled());
      expect(screen.getByText(p.noDataRows)).toBeTruthy();
      expect(screen.queryByText(p.rowsReady(0))).toBeNull();
      expect(screen.queryByText(p.nothingToImport)).toBeNull();
    });
  });
});

// The Import page's transitions as they are, pinned before its state moves into a reducer
// (ADR 0096, ADR 0240): when it previews, what a change drops, and what Import offers in
// each state. The other Import tests cover the rest: the replaced-file and stored-data
// resets (ImportPreview), success and failure (ImportDone), focus (ImportFocusAfterImport).
describe("ImportTransitions", () => {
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
  const unchanged: ImportItem = { ...add, kind: "unchanged" };

  const plan = (items: ImportItem[]): CsvImportPreview => ({
    items,
    problems: [],
  });
  const refused: CsvImportPreview = {
    items: [],
    problems: [
      {
        file: "rents",
        row: 2,
        field: "property_name",
        problem: { code: "unknownProperty", value: "Nope" },
      },
    ],
  };
  const importCsv = vi.fn();

  beforeEach(() => {
    previewCsv.mockReset();
    importCsv.mockReset();
    act(() => {
      usePortfolioStore.setState({ importCsv, previewCsv } as never);
    });
  });

  /** A promise the test settles: `settle(value)` resolves it. */
  function later<T>() {
    let settle: (value: T) => void = () => {};
    const promise = new Promise<T>((resolve) => {
      settle = resolve;
    });
    return { promise, settle };
  }

  async function choose(
    container: HTMLElement,
    content = propertiesTemplate(),
  ) {
    const input = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    await userEvent.upload(
      input,
      new File([content], "properties.csv", { type: "text/csv" }),
    );
  }

  const importButton = () =>
    document.getElementById("import-run") as HTMLButtonElement;
  const render = () => renderWithPortfolio(<Import />, { route: "import" });

  describe("Import transitions (ADR 0096, ADR 0240)", () => {
    it("no file: no Import panel and no preview", () => {
      render();
      expect(
        screen.queryByRole("heading", { level: 2, name: p.importTitle }),
      ).toBeNull();
      expect(importButton()).toBeNull();
      expect(previewCsv).not.toHaveBeenCalled();
    });

    it("a file with errors: says so, previews nothing and disables Import", async () => {
      const { container } = render();
      await choose(container, "name;address\nA;B\n");
      expect(await screen.findByText(p.fixErrors)).toBeTruthy();
      expect(importButton().disabled).toBe(true);
      expect(importButton().textContent).toBe(p.importSelected);
      expect(previewCsv).not.toHaveBeenCalled();
    });

    it("a store change while a file has errors previews nothing", async () => {
      const { container } = render();
      await choose(container, "name;address\nA;B\n");
      await screen.findByText(p.fixErrors);
      act(() => usePortfolioStore.setState({ portfolio: { ...portfolio } }));
      expect(previewCsv).not.toHaveBeenCalled();
      expect(importButton().disabled).toBe(true);
    });

    it("while the preview runs: Import is disabled and names no scope", async () => {
      const next = later<CsvImportPreview>();
      previewCsv.mockReturnValueOnce(next.promise.then(success));
      const { container } = render();
      await choose(container);
      await waitFor(() => expect(previewCsv).toHaveBeenCalledTimes(1));
      expect(importButton().disabled).toBe(true);
      expect(importButton().textContent).toBe(p.importSelected);

      act(() => next.settle(plan([add])));
      await waitFor(() => expect(importButton().disabled).toBe(false));
      expect(importButton().textContent).toBe(p.importScope(1, 1, 0));
    });

    it("a preview that arrives after its file was replaced is never shown", async () => {
      const first = later<CsvImportPreview>();
      previewCsv.mockReturnValueOnce(first.promise.then(success));
      previewCsv.mockResolvedValueOnce(success(plan([add, update])));
      const { container } = render();
      await choose(container);
      await choose(container);
      await screen.findByRole("button", { name: p.importScope(2, 1, 1) });

      await act(async () => first.settle(plan([add])));
      expect(
        screen.queryByRole("button", { name: p.importScope(1, 1, 0) }),
      ).toBeNull();
      expect(importButton().textContent).toBe(p.importScope(2, 1, 1));
    });

    it("nothing to write: says so and disables Import", async () => {
      previewCsv.mockResolvedValue(success(plan([unchanged])));
      const { container } = render();
      await choose(container);
      expect(await screen.findByText(p.nothingToImport)).toBeTruthy();
      expect(importButton().disabled).toBe(true);
      expect(importButton().textContent).toBe(p.importSelected);
    });

    it("asking and cancelling the confirm does not preview again", async () => {
      previewCsv.mockResolvedValue(success(plan([update])));
      const { container } = render();
      await choose(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 0, 1) }),
      );
      expect(screen.getByText(p.confirmOverwriteMsg(1))).toBeTruthy();
      // The confirm takes Import's place while it is open (ADR 0290 §3).
      expect(importButton()).toBeNull();
      await userEvent.click(
        screen.getByRole("button", { name: en.common.cancel }),
      );
      expect(screen.queryByText(p.confirmOverwriteMsg(1))).toBeNull();
      expect(importButton().disabled).toBe(false);
      expect(previewCsv).toHaveBeenCalledTimes(1);
      expect(importCsv).not.toHaveBeenCalled();
    });

    it("a replaced file closes the confirm row", async () => {
      previewCsv.mockResolvedValue(success(plan([update])));
      const { container } = render();
      await choose(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 0, 1) }),
      );
      expect(screen.getByText(p.confirmOverwriteMsg(1))).toBeTruthy();
      await choose(container);
      expect(screen.queryByText(p.confirmOverwriteMsg(1))).toBeNull();
      await waitFor(() => expect(previewCsv).toHaveBeenCalledTimes(2));
      expect(importCsv).not.toHaveBeenCalled();
    });

    it("while importing: Import and the confirm buttons are disabled", async () => {
      previewCsv.mockResolvedValue(success(plan([update])));
      const run = later<unknown>();
      importCsv.mockReturnValueOnce(run.promise);
      const { container } = render();
      await choose(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 0, 1) }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: p.confirmOverwrite(1, 1) }),
      );
      expect(importCsv).toHaveBeenCalledTimes(1);
      expect(importButton().disabled).toBe(true);
      expect(importButton().textContent).toBe(p.importing);
      expect(screen.queryByText(p.confirmOverwriteMsg(1))).toBeNull();

      await act(async () =>
        run.settle(failure(new Error("database is locked"))),
      );
      expect(importButton().textContent).toBe(p.importScope(1, 0, 1));
    });

    it("a failed import keeps the files and the preview, and does not preview again", async () => {
      previewCsv.mockResolvedValue(success(plan([add])));
      importCsv.mockResolvedValueOnce(failure(new Error("database is locked")));
      const { container } = render();
      await choose(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      );
      await waitFor(() => expect(importCsv).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(importButton().disabled).toBe(false));
      expect(importButton().textContent).toBe(p.importScope(1, 1, 0));
      expect(
        screen.getByText("properties.csv", { selector: "span.num" }),
      ).toBeTruthy();
      expect(previewCsv).toHaveBeenCalledTimes(1);
    });

    it("a plan refused at the click stays until the file changes, which previews again", async () => {
      previewCsv.mockResolvedValue(success(plan([add])));
      importCsv.mockResolvedValueOnce(
        failure(new CsvImportProblemsError(refused)),
      );
      const { container } = render();
      await choose(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      );
      expect(
        await screen.findByText(p.errUnknownProperty("Nope")),
      ).toBeTruthy();
      expect(previewCsv).toHaveBeenCalledTimes(1);

      await choose(container);
      expect(screen.queryByText(p.errUnknownProperty("Nope"))).toBeNull();
      expect(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      ).toBeTruthy();
      expect(previewCsv).toHaveBeenCalledTimes(2);
    });

    it("a plan refused at the click goes on a store change, which previews again", async () => {
      previewCsv.mockResolvedValue(success(plan([add])));
      importCsv.mockResolvedValueOnce(
        failure(new CsvImportProblemsError(refused)),
      );
      const { container } = render();
      await choose(container);
      await userEvent.click(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      );
      await screen.findByText(p.errUnknownProperty("Nope"));

      act(() => usePortfolioStore.setState({ portfolio: { ...portfolio } }));
      expect(screen.queryByText(p.errUnknownProperty("Nope"))).toBeNull();
      expect(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      ).toBeTruthy();
      expect(previewCsv).toHaveBeenCalledTimes(2);
    });

    it("a failed preview goes on a store change, which previews again", async () => {
      previewCsv.mockResolvedValueOnce(
        failure(new Error("database is locked")),
      );
      previewCsv.mockResolvedValueOnce(success(plan([add])));
      const { container } = render();
      await choose(container);
      await waitFor(() => expect(previewCsv).toHaveBeenCalledTimes(1));
      expect(await screen.findByText(/could not be checked/)).toBeTruthy();
      expect(importButton().disabled).toBe(true);

      act(() => usePortfolioStore.setState({ portfolio: { ...portfolio } }));
      expect(
        await screen.findByRole("button", { name: p.importScope(1, 1, 0) }),
      ).toBeTruthy();
      expect(screen.queryByText(/could not be checked/)).toBeNull();
      expect(previewCsv).toHaveBeenCalledTimes(2);
    });
  });
});
