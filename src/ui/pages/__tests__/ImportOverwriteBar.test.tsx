// @vitest-environment jsdom
//
// ADR 0290: an update's changes as a Field / Current / New table, and one action bar for
// the overwrite confirm (ADR 0096, ADR 0143).
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Import } from "../Import";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { propertiesTemplate } from "../../../import/csv";
import type { CsvImportPreview, ImportItem } from "../../../import/csvImport";
import { en } from "../../../i18n/en";
import { success } from "../../../__tests__/support/result";
import { fmtCzk } from "../../../lib/format";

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
  changes: [
    { field: "purchase_price", before: "4080000", after: "4200000" },
    { field: "no_such_column", before: "a", after: "b" },
  ],
};

const plan = (items: ImportItem[]): CsvImportPreview => ({
  items,
  problems: [],
});

const previewCsv = vi.fn();
const importCsv = vi.fn();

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
    expect(screen.queryByRole("button", { name: en.common.cancel })).toBeNull();
  });
});
