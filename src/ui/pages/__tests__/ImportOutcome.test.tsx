// @vitest-environment jsdom
//
// After Import is pressed: success clears the files, a failure reaches the notice, and
// focus lands on Import, the report or the Import panel. These files mock
// state/diagnostics' logFailure, so they stay apart from the other Import tests.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Import } from "../Import";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { useUiStore } from "../../../state/uiStore";
import { propertiesTemplate } from "../../../import/csv";
import { en } from "../../../i18n/en";
import { failure, success } from "../../../__tests__/support/result";
import {
  CsvImportProblemsError,
  type CsvImportPreview,
  type CsvImportReport,
  type ImportItem,
} from "../../../import/csvImport";
import { deferred, type Deferred } from "../../../__tests__/support/deferred";

vi.mock("../../../state/diagnostics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../state/diagnostics")>()),
  logFailure: vi.fn(),
}));

// UX-038: after a successful import the loaded files are cleared, so the same files
// cannot be imported twice by a second click.
describe("ImportDone", () => {
  const added = {
    file: "properties" as const,
    row: 2,
    kind: "add" as const,
    propertyId: "byt-javorova",
    propertyName: "Byt Javorova",
    date: null,
    changes: [],
  };
  const importCsv = vi.fn(async (): Promise<unknown> =>
    success({ items: [added] }),
  );
  // ADR 0096: the page previews the plan before it offers the import.
  const previewCsv = vi.fn(async () =>
    success({
      items: [added],
      problems: [],
    }),
  );

  beforeEach(() =>
    act(() => {
      usePortfolioStore.setState({ importCsv, previewCsv } as never);
    }),
  );

  describe("Import after success (UX-038)", () => {
    it("clears the loaded files and offers no second import", async () => {
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      const input = container.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      const file = new File([propertiesTemplate()], "properties.csv", {
        type: "text/csv",
      });
      await userEvent.upload(input, file);
      const run = await screen.findByRole("button", {
        name: en.importPage.importScope(1, 1, 0),
      });
      await userEvent.click(run);
      await waitFor(() => expect(importCsv).toHaveBeenCalledTimes(1));
      await screen.findByText(en.importPage.reportTitle);
      expect(
        screen.queryByRole("button", {
          name: en.importPage.importScope(1, 1, 0),
        }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: en.importPage.importSelected }),
      ).toBeNull();
      expect(
        screen.queryByText("properties.csv", { selector: "span.num" }),
      ).toBeNull();
    });
  });

  describe("Import failure (ADR 0154)", () => {
    it("is reported in the notice, which follows the owner to any page", async () => {
      importCsv.mockResolvedValueOnce(failure(new Error("database is locked")));
      const { container } = renderWithPortfolio(<Import />, {
        route: "import",
      });
      const input = container.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      await userEvent.upload(
        input,
        new File([propertiesTemplate()], "properties.csv", {
          type: "text/csv",
        }),
      );
      await userEvent.click(
        await screen.findByRole("button", {
          name: en.importPage.importScope(1, 1, 0),
        }),
      );
      await waitFor(() =>
        expect(useUiStore.getState().failure).toMatchObject({
          action: "import",
        }),
      );
      expect(screen.getByRole("alert").textContent).toMatch(
        /^The import failed and was rolled back/,
      );
    });
  });
});

// ADR 0248 §2–§3 (#549): Import disables itself while it runs, and its overwrite confirm
// leaves the page when the import starts, so focus falls to <body>. After a failure it
// goes to Import; after a success, which clears the files and the Import panel, to the
// report heading; after a plan refused at the click, which disables Import, to the
// Import panel heading. Focus the user moved stays where it is.
describe("ImportFocusAfterImport", () => {
  const p = en.importPage;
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
  const refused = new CsvImportProblemsError({
    items: [],
    problems: [
      {
        file: "rents",
        row: 2,
        field: "property_name",
        problem: { code: "unknownProperty", value: "Nope" },
      },
    ],
  });

  let run: Deferred<CsvImportReport>;
  let items: ImportItem[];

  beforeEach(() => {
    run = deferred();
    items = [add];
    act(() => {
      usePortfolioStore.setState({
        importCsv: () => run.promise.then(success, failure),
        previewCsv: async () =>
          success<CsvImportPreview>({
            items,
            problems: [],
          }),
      } as never);
    });
  });

  /** Import under any of its labels: the scope, Importing… or the label with no plan. */
  const importLabels = [
    p.importScope(1, 1, 0),
    p.importScope(2, 1, 1),
    p.importing,
    p.importSelected,
  ];
  const importButton = () =>
    screen.getByRole("button", {
      name: (name) => importLabels.includes(name),
    });
  const heading = (name: string) =>
    screen.getByRole("heading", { level: 2, name });

  /** Choose a properties file and press Import (and the overwrite confirm, with `update`). */
  async function startImport(withUpdate = false) {
    if (withUpdate) items = [add, update];
    const { container } = renderWithPortfolio(
      <>
        <Import />
        <button type="button">Elsewhere</button>
      </>,
      { route: "import" },
    );
    await userEvent.upload(
      container.querySelector('input[type="file"]') as HTMLInputElement,
      new File([propertiesTemplate()], "properties.csv", { type: "text/csv" }),
    );
    await userEvent.click(
      await screen.findByRole("button", {
        name: withUpdate ? p.importScope(2, 1, 1) : p.importScope(1, 1, 0),
      }),
    );
    if (withUpdate)
      await userEvent.click(
        screen.getByRole("button", { name: p.confirmOverwrite(1, 2) }),
      );
    expect(importButton()).toHaveProperty("disabled", true);
    // The focus fixup for the disabled button (or the confirm that left), fired now.
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    expect(document.activeElement).toBe(document.body);
  }

  describe("Import: focus after the outcome (ADR 0248 §2–§3)", () => {
    it("a failed import puts focus back on Import (#549)", async () => {
      await startImport();
      await act(async () => run.reject(new Error("database is locked")));
      expect(importButton()).toHaveProperty("disabled", false);
      expect(document.activeElement).toBe(importButton());
    });

    it("a successful import focuses the report heading (#549)", async () => {
      await startImport();
      await act(async () => run.resolve({ items: [add] }));
      expect(document.activeElement).toBe(heading(p.reportTitle));
    });

    it("a plan refused at the click focuses the Import panel heading (#549)", async () => {
      await startImport();
      await act(async () => run.reject(refused));
      expect(importButton()).toHaveProperty("disabled", true);
      expect(document.activeElement).toBe(heading(p.importTitle));
    });

    it("a failed import from the overwrite confirm focuses Import (#549)", async () => {
      await startImport(true);
      await act(async () => run.reject(new Error("database is locked")));
      expect(importButton()).toHaveProperty("disabled", false);
      expect(document.activeElement).toBe(importButton());
    });

    it("a successful import from the overwrite confirm focuses the report heading (#549)", async () => {
      await startImport(true);
      await act(async () => run.resolve({ items: [add, update] }));
      expect(document.activeElement).toBe(heading(p.reportTitle));
    });

    it("leaves focus where the user moved it during the import", async () => {
      await startImport();
      const elsewhere = screen.getByRole("button", { name: "Elsewhere" });
      act(() => elsewhere.focus());
      await act(async () => run.resolve({ items: [add] }));
      expect(heading(p.reportTitle)).toBeTruthy();
      expect(document.activeElement).toBe(elsewhere);
    });
  });
});
