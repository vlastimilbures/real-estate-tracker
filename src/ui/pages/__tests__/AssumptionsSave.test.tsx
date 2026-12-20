// @vitest-environment jsdom
//
// The Assumptions save: parsing every field, the save row in the Settings top bar and
// its error summary, and focus after a failed save.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsPage } from "../Settings";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import {
  usePortfolioStore,
  type MutationResult,
} from "../../../state/portfolioStore";
import { getDict } from "../../../i18n";
import type { Assumptions } from "../../../engine";
import { assumptions } from "../../../engine/__tests__/support/seed";
import { hasUnsavedChanges, useUiStore } from "../../../state/uiStore";
import { deferred, type Deferred } from "../../../__tests__/support/deferred";
import { en } from "../../../i18n/en";

const startsWith = (label: string) =>
  new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);

// Assumptions save parsing (ADR 0074 typed values): every field is required, a blank or
// bad field shows its kind's format hint, and money defaults are 0 or more like every
// other form (ADR 0075, DR-176).
describe("AssumptionsSave", () => {
  const en = getDict("en");
  const save = vi.fn<(a: Assumptions) => Promise<{ ok: true }>>(async () => ({
    ok: true,
  }));

  beforeEach(() => {
    save.mockClear();
    act(() => usePortfolioStore.setState({ saveAssumptions: save }));
  });

  async function setField(label: string, text: string) {
    const input = screen.getByLabelText(startsWith(label));
    await userEvent.clear(input);
    if (text) await userEvent.type(input, text);
  }

  describe("Assumptions save", () => {
    it("saves the parsed values", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await setField(en.assumptions.other, "500");
      await setField(en.assumptions.inflation, "3");
      await userEvent.click(
        screen.getByRole("button", { name: en.common.saveChanges }),
      );
      expect(save).toHaveBeenCalledTimes(1);
      const next = save.mock.calls[0]![0];
      expect(next.defaults.otherYr.toString()).toBe("500");
      expect(next.inflationPa.toString()).toBe("0.03");
      expect(next.baseDate.getTime()).toBe(assumptions.baseDate.getTime());
      expect(next.horizonYears).toBe(assumptions.horizonYears);
      expect(
        next.defaults.propertyTaxYr.equals(assumptions.defaults.propertyTaxYr),
      ).toBe(true);
    });

    it("rejects a negative money default with the amount hint (ADR 0075)", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await setField(en.assumptions.other, "-500");
      await userEvent.click(
        screen.getByRole("button", { name: en.common.saveChanges }),
      );
      expect(save).not.toHaveBeenCalled();
      const field = screen
        .getByLabelText(startsWith(en.assumptions.other))
        .closest(".field")!;
      expect(field.textContent).toContain(en.forms.invalidHint.money);
    });

    it("shows the format hint for a blank field and does not save", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await setField(en.assumptions.inflation, "");
      await userEvent.click(
        screen.getByRole("button", { name: en.common.saveChanges }),
      );
      expect(save).not.toHaveBeenCalled();
      const field = screen
        .getByLabelText(startsWith(en.assumptions.inflation))
        .closest(".field")!;
      expect(field.textContent).toContain(en.forms.invalidHint.pct);
    });

    it("bounds the horizon to 1–100 years with the range hint (ADR 0075)", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      for (const years of ["0", "101"]) {
        await setField(en.assumptions.horizon, years);
        await userEvent.click(
          screen.getByRole("button", { name: en.common.saveChanges }),
        );
        expect(save).not.toHaveBeenCalled();
        const field = screen
          .getByLabelText(startsWith(en.assumptions.horizon))
          .closest(".field")!;
        expect(field.textContent).toContain(en.forms.intRange("1", "100"));
      }
    });
  });
});

// ADR 0095, 0221: the Assumptions buttons sit in the Settings top bar, which says
// whether there are unsaved edits, Discard changes resets the draft, and a failed save
// keeps the input and lists the fields that need attention as links.
describe("AssumptionsSaveRow", () => {
  const en = getDict("en");
  const save = vi.fn<(a: Assumptions) => Promise<MutationResult>>(async () => ({
    ok: true,
  }));

  beforeEach(() => {
    save.mockReset();
    save.mockResolvedValue({ ok: true });
    act(() => usePortfolioStore.setState({ saveAssumptions: save }));
  });
  const input = (label: string) =>
    screen.getByLabelText(startsWith(label)) as HTMLInputElement;

  async function setField(label: string, text: string) {
    await userEvent.clear(input(label));
    if (text) await userEvent.type(input(label), text);
  }

  const saveButton = () =>
    screen.getByRole("button", { name: en.common.saveChanges });
  const discardButton = () =>
    screen.getByRole("button", { name: en.common.discardChanges });

  describe("Assumptions save row (ADR 0095)", () => {
    it("sits in the top bar, with no floating row under the fields (ADR 0221)", () => {
      const { container } = renderWithPortfolio(<SettingsPage />, {
        route: "settings",
      });
      const bar = container.querySelector("header.topbar") as HTMLElement;
      const row = within(bar);
      expect(row.getByText(en.common.allChangesSaved)).toBeTruthy();
      expect(row.getByRole("button", { name: en.common.discardChanges }));
      const save = row.getByRole("button", { name: en.common.saveChanges });
      // Save submits the Assumptions form from outside it.
      const form = container.querySelector("form.assumptions-form")!;
      expect((save as HTMLButtonElement).form).toBe(form);
      expect(container.querySelector(".sticky-actions")).toBeNull();
      expect(form.querySelector("[type=submit]")).toBeNull();
    });

    it("the Backup tab shows no Save or Discard", () => {
      act(() => useUiStore.setState({ settingsTab: "backup" }));
      const { container } = renderWithPortfolio(<SettingsPage />, {
        route: "settings",
      });
      const bar = within(
        container.querySelector("header.topbar") as HTMLElement,
      );
      expect(
        bar.queryByRole("button", { name: en.common.saveChanges }),
      ).toBeNull();
      expect(
        bar.queryByRole("button", { name: en.common.discardChanges }),
      ).toBeNull();
    });

    it("is clean at first: says so and disables both buttons", () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      expect(screen.getByText(en.common.allChangesSaved)).toBeTruthy();
      expect((saveButton() as HTMLButtonElement).disabled).toBe(true);
      expect((discardButton() as HTMLButtonElement).disabled).toBe(true);
    });

    it("an edit shows Unsaved changes and enables the buttons", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await setField(en.assumptions.inflation, "3");
      expect(screen.getByText(en.common.unsavedChanges)).toBeTruthy();
      expect((saveButton() as HTMLButtonElement).disabled).toBe(false);
      expect((discardButton() as HTMLButtonElement).disabled).toBe(false);
      expect(hasUnsavedChanges(useUiStore.getState())).toBe(true);
    });

    it("Discard changes restores the saved values and clears the unsaved state", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      const before = input(en.assumptions.inflation).value;
      await setField(en.assumptions.inflation, "9");
      await userEvent.click(discardButton());
      expect(input(en.assumptions.inflation).value).toBe(before);
      expect(screen.getByText(en.common.allChangesSaved)).toBeTruthy();
      expect(hasUnsavedChanges(useUiStore.getState())).toBe(false);
      expect(save).not.toHaveBeenCalled();
    });

    it("reads Saving… while the save runs", async () => {
      let finish: (r: MutationResult) => void = () => undefined;
      save.mockImplementation(
        () => new Promise<MutationResult>((r) => (finish = r)),
      );
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await setField(en.assumptions.inflation, "3");
      await userEvent.click(saveButton());
      const busy = screen.getByRole("button", { name: en.common.saving });
      expect((busy as HTMLButtonElement).disabled).toBe(true);
      await act(async () => finish({ ok: true }));
      expect(screen.getByText(en.common.allChangesSaved)).toBeTruthy();
    });

    it("a failed write keeps the input and says so", async () => {
      save.mockResolvedValue({
        ok: false,
        error: { kind: "other", message: "disk I/O error" },
      });
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await setField(en.assumptions.inflation, "3");
      await userEvent.click(saveButton());
      expect(screen.getByText(en.common.saveFailedKept)).toBeTruthy();
      expect(input(en.assumptions.inflation).value).toBe("3");
      // The next edit is simply unsaved again.
      await userEvent.type(input(en.assumptions.inflation), "5");
      expect(screen.getByText(en.common.unsavedChanges)).toBeTruthy();
    });
  });

  describe("Assumptions error summary (ADR 0095)", () => {
    it("lists the invalid fields as links, takes focus, and each link focuses its field", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await setField(en.assumptions.inflation, "");
      await setField(en.assumptions.other, "-5");
      await userEvent.click(saveButton());
      expect(save).not.toHaveBeenCalled();

      const summary = screen.getByRole("group", {
        name: en.common.fieldsNeedAttention(2),
      });
      expect(document.activeElement).toBe(summary);
      expect(screen.getByText(en.common.saveFailedKept)).toBeTruthy();

      const links = within(summary).getAllByRole("button");
      expect(links.map((l) => l.textContent)).toEqual([
        en.assumptions.inflation,
        en.assumptions.other,
      ]);
      // The always-underlined text button (ADR 0266).
      for (const l of links) expect(l.className).toBe("link-button underlined");
      await userEvent.click(links[1]!);
      expect(document.activeElement).toBe(input(en.assumptions.other));
    });

    // ADR 0281 item 10: the summary leads the form, above the first panel, so it is in
    // view under the top bar's Save; focus still moves to it.
    it("renders above the first panel and still takes focus", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await setField(en.assumptions.inflation, "");
      await userEvent.click(saveButton());
      const summary = screen.getByRole("group", {
        name: en.common.fieldsNeedAttention(1),
      });
      expect(document.activeElement).toBe(summary);
      const firstPanel = screen.getByRole("heading", {
        name: en.assumptions.driversTitle,
      });
      expect(
        summary.compareDocumentPosition(firstPanel) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("goes away once the fields are fixed and saved", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await setField(en.assumptions.inflation, "");
      await userEvent.click(saveButton());
      expect(
        screen.getByRole("group", { name: en.common.fieldsNeedAttention(1) }),
      ).toBeTruthy();
      await setField(en.assumptions.inflation, "3");
      await userEvent.click(saveButton());
      expect(save).toHaveBeenCalledTimes(1);
      expect(document.querySelector(".error-summary")).toBeNull();
    });
  });
});

// ADR 0248 §4 (#549): the Assumptions Save in the Settings top bar disables while the
// save runs, which drops focus to <body>. A failed save that shows only in the banner
// puts focus back on Save. Focus the user moved stays where it is, and a save started by
// Return in a field keeps focus in that field.
describe("AssumptionsFocusAfterFailure", () => {
  const failure: MutationResult = {
    ok: false,
    error: { kind: "other", message: "disk I/O error" },
  };

  let write: Deferred<MutationResult>;

  beforeEach(() => {
    write = deferred();
    act(() =>
      usePortfolioStore.setState({ saveAssumptions: () => write.promise }),
    );
  });

  const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const inflation = () =>
    screen.getByLabelText(new RegExp(`^${escaped(en.assumptions.inflation)}`));
  const save = () =>
    screen.getByRole("button", {
      name: new RegExp(`^(${en.common.saveChanges}|${en.common.saving})$`),
    });

  /** Render Settings with an edit to save, and an outside control to move focus to. */
  async function renderEdited() {
    renderWithPortfolio(
      <>
        <SettingsPage />
        <button type="button">Elsewhere</button>
      </>,
      { route: "settings" },
    );
    await userEvent.clear(inflation());
    await userEvent.type(inflation(), "3");
  }

  describe("Assumptions Save focus after a failure (ADR 0248 §4)", () => {
    it("a failure shown only in the banner puts focus back on Save (#549)", async () => {
      await renderEdited();
      await userEvent.click(save());
      expect(save()).toHaveProperty("disabled", true);
      // The focus fixup for the disabled button, fired now rather than on jsdom's timer.
      act(() => save().blur());
      expect(document.activeElement).toBe(document.body);
      await act(async () => write.resolve(failure));
      expect(screen.getByText(en.common.saveFailedKept)).toBeTruthy();
      expect(document.activeElement).toBe(save());
    });

    it("leaves focus where the user moved it during the save", async () => {
      await renderEdited();
      await userEvent.click(save());
      const elsewhere = screen.getByRole("button", { name: "Elsewhere" });
      act(() => elsewhere.focus());
      await act(async () => write.resolve(failure));
      expect(screen.getByText(en.common.saveFailedKept)).toBeTruthy();
      expect(document.activeElement).toBe(elsewhere);
    });

    it("keeps focus in the field a save started from by Return", async () => {
      await renderEdited();
      await userEvent.keyboard("{Enter}");
      expect(save()).toHaveProperty("disabled", true);
      await act(async () => write.resolve(failure));
      expect(screen.getByText(en.common.saveFailedKept)).toBeTruthy();
      expect(document.activeElement).toBe(inflation());
    });

    it("a click that validation refused leaves no record for a later save (#549 review)", async () => {
      await renderEdited();
      // Refused before any write: Save never turns busy.
      await userEvent.clear(inflation());
      await userEvent.click(save());
      expect(screen.getByText(en.common.saveFailedKept)).toBeTruthy();
      // A later save started by Return in the field, which then fails with focus on <body>.
      await userEvent.type(inflation(), "3");
      await userEvent.keyboard("{Enter}");
      expect(save()).toHaveProperty("disabled", true);
      act(() => inflation().blur());
      expect(document.activeElement).toBe(document.body);
      await act(async () => write.resolve(failure));
      expect(screen.getByText(en.common.saveFailedKept)).toBeTruthy();
      expect(document.activeElement).toBe(document.body);
    });
  });
});
