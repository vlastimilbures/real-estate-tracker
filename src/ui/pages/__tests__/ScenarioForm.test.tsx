// @vitest-environment jsdom
//
// The scenario form: its field groups, its save (a refused rule on its field, one submit
// at a time, the new id kept for a retry), focus after a failed save, and the Scenarios
// page keeping a refused new scenario in the form. Each outer `describe` is the file the
// tests came from; the decision behind each is in its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScenarioForm } from "../ScenarioForm";
import { Scenarios } from "../Scenarios";
import { assumptions } from "../../../engine/__tests__/support/seed";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { en } from "../../../i18n/en";
import { getDict } from "../../../i18n";
import type { Scenario } from "../../../engine";
import type { WriteError } from "../../../state/writeError";

// The compare runs the engine; the page test only needs the form and the list.
vi.mock("../ScenarioCompare", () => ({ ScenarioCompareView: () => null }));

const s = en.scenarios;

/** The store's refusal of a price crash out of range, on Value crash. */
const crashRefused: WriteError = {
  kind: "input",
  errors: [
    { code: "SHOCK_OUT_OF_RANGE", entity: "assumptions", field: "valueShock" },
  ],
};

// ADR 0102 (#52): the scenario form groups its fields into three fieldsets — permanent
// levels, temporary shocks and a one-off price crash — each named by its legend and
// described by one line of help.
describe("ScenarioFormGroups", () => {
  function renderForm() {
    render(
      <ScenarioForm
        assumptions={assumptions}
        scenario={null}
        onSubmit={() => undefined}
        onCancel={() => undefined}
      />,
    );
  }

  function group(name: string, description: string) {
    return screen.getByRole("group", { name, description });
  }

  describe("ScenarioForm groups (ADR 0102)", () => {
    it("puts the five level overrides under Permanent levels", () => {
      renderForm();
      const levels = group(s.groupLevels, s.groupLevelsHelp);
      for (const label of [
        s.fieldAppreciation,
        s.fieldRentIndexation,
        s.fieldVacancy,
        s.fieldPostFixationReset,
        s.fieldInflation,
      ]) {
        expect(within(levels).getByLabelText(label)).toBeTruthy();
      }
      expect(within(levels).queryByLabelText(s.fieldRateShock)).toBeNull();
    });

    it("puts the inflation and rate shocks under Temporary shocks", () => {
      renderForm();
      const shocks = group(s.groupShocks, s.groupShocksHelp);
      expect(within(shocks).getByLabelText(s.fieldInflationShock)).toBeTruthy();
      expect(within(shocks).getByLabelText(s.fieldRateShock)).toBeTruthy();
      expect(within(shocks).getAllByLabelText(s.forYears)).toHaveLength(2);
    });

    it("puts the crash and its year under One-off price crash", () => {
      renderForm();
      const crash = group(s.groupCrash, s.groupCrashHelp);
      expect(within(crash).getByLabelText(s.fieldValueCrash)).toBeTruthy();
      expect(within(crash).getByLabelText(s.atYear)).toBeTruthy();
    });

    it("keeps the name outside the groups", () => {
      renderForm();
      const name = screen.getByLabelText(s.name);
      expect(name.closest("fieldset")).toBeNull();
    });

    it("says a property's own growth rate wins over a level", () => {
      expect(s.groupLevelsHelp).toMatch(/own growth rate keeps it/);
    });
  });
});

// ADR 0123 (#108): the scenario form shows a rule the store refuses on its field, keeps
// the new scenario's id across a retry and ignores a second submit while saving.
describe("ScenarioFormSave", () => {
  function renderForm(onSubmit: (s: Scenario) => Promise<void | WriteError>) {
    render(
      <ScenarioForm
        assumptions={assumptions}
        scenario={null}
        onSubmit={onSubmit}
        onCancel={() => undefined}
      />,
    );
  }

  async function fillCrash(pct: string) {
    await userEvent.type(screen.getByLabelText(s.name), "Crash");
    await userEvent.type(screen.getByLabelText(s.fieldValueCrash), pct);
  }

  describe("ScenarioForm save (ADR 0123)", () => {
    it("shows the store's refusal on Value crash and stays open", async () => {
      const onSubmit = vi.fn(() => Promise.resolve(crashRefused));
      renderForm(onSubmit);
      await fillCrash("-20");
      await userEvent.click(
        screen.getByRole("button", { name: en.common.create }),
      );

      const crash = screen.getByLabelText(s.fieldValueCrash);
      expect(crash.getAttribute("aria-invalid")).toBe("true");
      const errId = crash.getAttribute("aria-describedby")!.split(" ").at(-1)!;
      expect(document.getElementById(errId)?.textContent).toBe(
        en.inputRules.SHOCK_OUT_OF_RANGE,
      );
      expect(screen.getByRole("dialog")).toBeTruthy();
    });

    // The hint sits in the price-crash group's help, which stays visible while the field
    // shows its error (the field's own help gives way to the error).
    it.each(["en", "cs", "ru"] as const)(
      "%s: the price-crash help says how to enter the drop",
      (lang) => {
        expect(getDict(lang).scenarios.groupCrashHelp).toMatch(/20 = .*20 %/);
      },
    );

    it("submits once while saving and keeps the new id for a retry", async () => {
      let finish: (r: WriteError | undefined) => void = () => undefined;
      const onSubmit = vi.fn(
        () =>
          new Promise<WriteError | undefined>((resolve) => {
            finish = resolve;
          }),
      );
      renderForm(onSubmit);
      await fillCrash("20");
      await userEvent.click(
        screen.getByRole("button", { name: en.common.create }),
      );
      // A second Return while the first save runs (the button is disabled by then).
      fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);
      expect(onSubmit).toHaveBeenCalledTimes(1);

      await act(async () => finish(crashRefused));
      await userEvent.click(
        screen.getByRole("button", { name: en.common.create }),
      );
      expect(onSubmit).toHaveBeenCalledTimes(2);
      const [first, second] = onSubmit.mock.calls.map(
        (c) => (c as unknown as [Scenario])[0],
      );
      expect(second!.id).toBe(first!.id);
    });
  });
});

// ADR 0246 (#538): Create disables while the save runs, which drops its focus to <body>.
// After a failed save the scenario form puts focus back on it, unless the user moved it.
describe("ScenarioFormFocusAfterFailure", () => {
  const failure: WriteError = { kind: "other", message: "Disk full" };

  /** The new-scenario form, named, whose save waits until `finish` settles it. */
  async function renderForm() {
    let finish: (r: WriteError | undefined) => void = () => undefined;
    render(
      <ScenarioForm
        assumptions={assumptions}
        scenario={null}
        onSubmit={() =>
          new Promise<WriteError | undefined>((resolve) => (finish = resolve))
        }
        onCancel={() => undefined}
      />,
    );
    await userEvent.type(screen.getByLabelText(en.scenarios.name), "Crash");
    return { finish: (r: WriteError | undefined) => finish(r) };
  }

  const create = () =>
    screen.getByRole("button", {
      name: new RegExp(`^(${en.common.create}|${en.common.saving})$`),
    });

  describe("ScenarioForm focus after a failed save (ADR 0246)", () => {
    it("puts focus back on Create after the fixup dropped it to <body>", async () => {
      const { finish } = await renderForm();
      await userEvent.click(create());
      expect(create()).toHaveProperty("disabled", true);
      // The focus fixup for the disabled button, fired now rather than on jsdom's timer.
      act(() => create().blur());
      expect(document.activeElement).toBe(document.body);
      await act(async () => finish(failure));
      expect(screen.getByRole("alert").textContent).toContain("Disk full");
      expect(document.activeElement).toBe(create());
    });

    it("leaves focus where the user moved it during the save", async () => {
      const { finish } = await renderForm();
      await userEvent.click(create());
      const name = screen.getByLabelText(en.scenarios.name);
      act(() => name.focus());
      await act(async () => finish(failure));
      expect(screen.getByRole("alert")).toBeTruthy();
      expect(document.activeElement).toBe(name);
    });
  });
});

// ADR 0123 (#107, #108), the Scenarios page wiring: a save the store refuses stays in the
// form with the rule on its field.
describe("ScenarioRulesPage", () => {
  const sc = en.scenarios;

  const addScenario = vi.fn(
    async (): Promise<{
      ok: false;
      error: WriteError;
    }> => ({
      ok: false as const,
      error: crashRefused,
    }),
  );
  beforeEach(() => {
    addScenario.mockClear();
    act(() => {
      usePortfolioStore.setState({ addScenario });
    });
  });

  describe("Scenarios page (ADR 0123)", () => {
    it("keeps a refused new scenario in the form, with the rule on Value crash", async () => {
      renderWithPortfolio(<Scenarios />);
      await userEvent.click(
        screen.getAllByRole("button", { name: sc.addScenario })[0]!,
      );
      await userEvent.type(screen.getByLabelText(sc.name), "Crash");
      await userEvent.type(screen.getByLabelText(sc.fieldValueCrash), "-20");
      await userEvent.click(
        screen.getByRole("button", { name: en.common.create }),
      );

      expect(addScenario).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(
        screen.getByLabelText(sc.fieldValueCrash).getAttribute("aria-invalid"),
      ).toBe("true");
    });
  });
});
