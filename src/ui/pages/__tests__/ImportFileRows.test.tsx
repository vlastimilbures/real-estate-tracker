// @vitest-environment jsdom
//
// ADR 0212 (#389): the Import page lists its four file types as rows of one panel; each
// row is its own drop target and its controls name the type.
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
import { success } from "../../../__tests__/support/result";

const p = en.importPage;
const previewCsv = vi.fn();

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
    const { container } = renderWithPortfolio(<Import />, { route: "import" });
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
    const { container } = renderWithPortfolio(<Import />, { route: "import" });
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
    const { container } = renderWithPortfolio(<Import />, { route: "import" });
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
    const { container } = renderWithPortfolio(<Import />, { route: "import" });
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
      expect(t.importPage.chooseFileFor(t.importPage.valuationsTitle)).toMatch(
        new RegExp(`^${visible(t.importPage.chooseFile)}`),
      );
      expect(
        t.importPage.reuploadFor(t.importPage.valuationsTitle, "v.csv"),
      ).toMatch(new RegExp(`^${visible(t.importPage.reuploadShort)}`));
      expect(
        t.importPage.chooseFileFor(t.importPage.valuationsTitle),
      ).toContain(t.importPage.valuationsTitle);
      expect(t.importPage.templateFor(t.importPage.valuationsTitle)).toContain(
        t.importPage.valuationsTitle,
      );
      expect(
        t.importPage.reuploadFor(t.importPage.valuationsTitle, "v.csv"),
      ).toContain("v.csv");
    }
  });
});
