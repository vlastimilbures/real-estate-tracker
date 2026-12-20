// @vitest-environment jsdom
//
// The Assumptions form's fields: the selling-cost rate, and the stored values changing
// under the form.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsPage } from "../Settings";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { getDict } from "../../../i18n";
import { validateInputs, type Assumptions, money } from "../../../engine";
import { portfolio } from "../../../engine/__tests__/support/seed";

const en = getDict("en");

// ADR 0183: the selling-cost rate is an Assumptions field (after the post-fixation reset
// rate, with help). Unset reads 0 %, a percentage saves as a fraction, and a rate outside
// 0–100 % is refused on its own field by the engine rule.
describe("AssumptionsSellingCost", () => {
  const save = vi.fn(async (a: Assumptions) => {
    const errors = validateInputs(portfolio, a);
    return errors.length > 0
      ? { ok: false as const, error: { kind: "input" as const, errors } }
      : { ok: true as const };
  });

  beforeEach(() => {
    save.mockClear();
    act(() => usePortfolioStore.setState({ saveAssumptions: save }));
  });

  const field = () =>
    screen.getByLabelText(new RegExp(`^${en.assumptions.sellingCost}`));

  async function saveWith(text: string) {
    await userEvent.clear(field());
    await userEvent.type(field(), text);
    await userEvent.click(
      screen.getByRole("button", { name: en.common.saveChanges }),
    );
  }

  describe("Assumptions — selling costs (ADR 0183)", () => {
    it("shows 0 % when unset, with its help text", () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      expect(field()).toHaveProperty("value", "0");
      expect(field().closest(".field")!.textContent).toContain(
        en.assumptions.sellingCostHelp,
      );
    });

    it("sits right after the post-fixation reset rate", () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      const labels = [...document.querySelectorAll(".field label")].map(
        (l) => l.textContent ?? "",
      );
      const reset = labels.findIndex((l) =>
        l.startsWith(en.assumptions.postFixationReset),
      );
      expect(labels[reset + 1]).toMatch(
        new RegExp(`^${en.assumptions.sellingCost}`),
      );
    });

    it("saves 3.5 % as 0.035", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await saveWith("3.5");
      expect(save).toHaveBeenCalledTimes(1);
      expect(save.mock.calls[0]![0].sellingCostPct.toString()).toBe("0.035");
    });

    it("refuses 150 % on the field", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await saveWith("150");
      expect(
        await screen.findByText(en.inputRules.RATE_OUT_OF_RANGE),
      ).toBeTruthy();
      expect(field().closest(".field")!.textContent).toContain(
        en.inputRules.RATE_OUT_OF_RANGE,
      );
    });
  });
});

// ADR 0095: the Assumptions form shows the stored values until the first edit, then the
// draft. A change to the stored assumptions underneath (a restore, another write) shows
// at once in an untouched form; a draft is kept as it is, compared with the new values.
// Characterisation for #488, which splits the form's hook.
describe("AssumptionsStoreChange", () => {
  const startsWith = (label: string) =>
    new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
  const input = (label: string) =>
    screen.getByLabelText(startsWith(label)) as HTMLInputElement;
  const digits = (label: string) => input(label).value.replace(/\D/g, "");

  /** The stored assumptions with Other costs set to `otherYr`. */
  function storeOther(otherYr: string) {
    act(() => {
      const a = usePortfolioStore.getState().assumptions!;
      usePortfolioStore.setState({
        assumptions: {
          ...a,
          defaults: { ...a.defaults, otherYr: money(otherYr) },
        },
      });
    });
  }

  describe("the stored assumptions change under the form", () => {
    it("an untouched form shows the new values and stays saved", () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      storeOther("1234");
      expect(digits(en.assumptions.other)).toBe("1234");
      expect(screen.getByText(en.common.allChangesSaved)).toBeTruthy();
    });

    it("a draft is kept as it is and stays unsaved", async () => {
      renderWithPortfolio(<SettingsPage />, { route: "settings" });
      await userEvent.clear(input(en.assumptions.inflation));
      await userEvent.type(input(en.assumptions.inflation), "3");
      const otherBefore = digits(en.assumptions.other);
      storeOther("1234");
      expect(digits(en.assumptions.other)).toBe(otherBefore);
      expect(input(en.assumptions.inflation).value).toBe("3");
      expect(screen.getByText(en.common.unsavedChanges)).toBeTruthy();
    });
  });
});
