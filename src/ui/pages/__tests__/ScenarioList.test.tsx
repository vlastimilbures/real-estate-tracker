// @vitest-environment jsdom
//
// The Scenarios page's list of saved scenarios: adding one (a preset, the form, Duplicate)
// and what joins the compare, the row actions and Delete's confirm, the compare selection
// across navigation and after a delete, and where focus goes while a scenario write runs.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
// The toast region sits beside the page, in the app frame (ADR 0189).
import { ToastRegion } from "../../components/OutcomeRegions";
import { Scenarios } from "../Scenarios";
import { ScenarioListPanel } from "../ScenariosPanels";
import {
  usePortfolioStore,
  portfolioDb,
  type MutationResult,
} from "../../../state/portfolioStore";
import { MAX_COMPARE, useUiStore } from "../../../state/uiStore";
import { getDict } from "../../../i18n";
import type { Scenario } from "../../../engine";
import { portfolio, assumptions } from "../../../engine/__tests__/support/seed";
import { ratePreset as presetOf } from "../../model/scenarios";
import { deferred, type Deferred } from "../../../__tests__/support/deferred";
import {
  openMemorySql,
  type TestSql,
} from "../../../data/__tests__/betterSqlite";
import { migrate } from "../../../data/migrations";
import { seedIfEmpty } from "../../../data/seed";

// The compare runs the engine; these tests only need the list and the selection.
vi.mock("../ScenarioCompare", () => ({
  ScenarioCompareView: ({ selected }: { selected: Scenario[] }) => (
    <ul aria-label="compared">
      {selected.map((s) => (
        <li key={s.id}>{s.name}</li>
      ))}
    </ul>
  ),
}));

const en = getDict("en");
const sc = en.scenarios;

const box = (name: string) =>
  screen.getByRole("checkbox", { name }) as HTMLInputElement;
const compared = () =>
  within(screen.getByRole("list", { name: "compared" }))
    .queryAllByRole("listitem")
    .map((li) => li.textContent);

// ADR 0093: clicking a saved preset again creates no duplicate row (#48), and a newly
// added scenario is ticked for compare while fewer than 3 are ticked (#49).
describe("ScenarioAddFlow", () => {
  const ratePreset = sc.rateForYears(sc.plusPp(2), 3);
  const rateSettings = presetOf(2, en).overrides;

  const saved = (
    id: string,
    name: string,
    overrides: Scenario["overrides"] = {},
  ): Scenario => ({ id, name, overrides });

  const addScenario = vi.fn(async (s: Scenario) => {
    usePortfolioStore.setState((st) => ({ scenarios: [...st.scenarios, s] }));
    return { ok: true as const };
  });
  const saveScenario = vi.fn(async (s: Scenario) => {
    usePortfolioStore.setState((st) => ({
      scenarios: st.scenarios.map((x) => (x.id === s.id ? s : x)),
    }));
    return { ok: true as const };
  });
  const duplicateScenario = vi.fn(
    async (id: string, newId: string, name: string) => {
      usePortfolioStore.setState((st) => {
        const src = st.scenarios.find((x) => x.id === id)!;
        return {
          scenarios: [...st.scenarios, { ...src, id: newId, name }],
        };
      });
      return { ok: true as const };
    },
  );

  function seed(scenarios: Scenario[]) {
    act(() =>
      usePortfolioStore.setState({
        portfolio,
        assumptions,
        status: { kind: "ready" },
        scenarios,
        addScenario,
        saveScenario,
        duplicateScenario,
      }),
    );
  }

  const clickPreset = () =>
    userEvent.click(screen.getByRole("button", { name: sc.plusPp(2) }));

  beforeEach(() => {
    addScenario.mockClear();
    saveScenario.mockClear();
    duplicateScenario.mockClear();
    act(() =>
      useUiStore.setState({
        route: "scenarios",
        // These tests click presets with scenarios saved; the collapse default is
        // covered in ScenarioPresets.test.tsx (ADR 0106).
        presetsOpen: true,
      }),
    );
  });

  describe("stress presets do not save duplicates (#48)", () => {
    it("a second click on the same preset adds no row", async () => {
      seed([]);
      render(
        <>
          <Scenarios />
          <ToastRegion />
        </>,
      );
      await clickPreset();
      await clickPreset();
      expect(addScenario).toHaveBeenCalledTimes(1);
      expect(
        screen.getAllByRole("checkbox", { name: ratePreset }),
      ).toHaveLength(1);
      expect(screen.getByRole("status").textContent).toBe(
        sc.alreadySaved(ratePreset),
      );
    });

    it("a preset that matches a saved scenario ticks it for compare", async () => {
      seed([saved("s1", ratePreset, rateSettings)]);
      render(
        <>
          <Scenarios />
          <ToastRegion />
        </>,
      );
      expect(box(ratePreset).checked).toBe(false);
      await clickPreset();
      expect(addScenario).not.toHaveBeenCalled();
      expect(box(ratePreset).checked).toBe(true);
      expect(compared()).toEqual([sc.base, ratePreset]);
    });
  });

  // ADR 0191 §3 (#162): presets match by settings; the toast names the saved scenario.
  describe("a preset matches a saved scenario by its settings (#162)", () => {
    const page = () =>
      render(
        <>
          <Scenarios />
          <ToastRegion />
        </>,
      );

    it("a renamed preset is still found, and the toast names it", async () => {
      seed([saved("s1", "My rate test", rateSettings)]);
      page();
      await clickPreset();
      expect(addScenario).not.toHaveBeenCalled();
      expect(box("My rate test").checked).toBe(true);
      expect(screen.getByRole("status").textContent).toBe(
        sc.alreadySaved("My rate test"),
      );
    });

    it("a scenario with the preset's name but other settings does not block it", async () => {
      const fiveYears = {
        rateShock: { ...rateSettings.rateShock!, durationYears: 5 },
      };
      seed([saved("s1", ratePreset, fiveYears)]);
      page();
      await clickPreset();
      expect(addScenario).toHaveBeenCalledWith(
        expect.objectContaining({ name: ratePreset, overrides: rateSettings }),
      );
      expect(
        screen.getAllByRole("checkbox", { name: ratePreset }),
      ).toHaveLength(2);
    });
  });

  describe("a new scenario joins the compare (#49)", () => {
    it("ticks a scenario added from a preset", async () => {
      seed([]);
      render(
        <>
          <Scenarios />
          <ToastRegion />
        </>,
      );
      await clickPreset();
      expect(box(ratePreset).checked).toBe(true);
      expect(compared()).toEqual([sc.base, ratePreset]);
      expect(screen.getByRole("status").textContent).toBe(
        sc.addedScenario(ratePreset),
      );
    });

    it("at the limit keeps the selection and says why", async () => {
      seed([saved("a", "A"), saved("b", "B"), saved("c", "C")]);
      render(
        <>
          <Scenarios />
          <ToastRegion />
        </>,
      );
      for (const n of ["A", "B", "C"]) await userEvent.click(box(n));
      await clickPreset();
      expect(addScenario).toHaveBeenCalledTimes(1);
      expect(box(ratePreset).checked).toBe(false);
      expect(compared()).toEqual([sc.base, "A", "B", "C"]);
      expect(screen.getByRole("status").textContent).toBe(
        sc.addedCompareFull(ratePreset, 3),
      );
    });

    it("ticks a duplicate", async () => {
      seed([saved("a", "A")]);
      render(
        <>
          <Scenarios />
          <ToastRegion />
        </>,
      );
      await userEvent.click(screen.getByRole("button", { name: sc.duplicate }));
      expect(duplicateScenario).toHaveBeenCalledTimes(1);
      const newId = duplicateScenario.mock.calls[0]![1];
      expect(newId).not.toBe("a");
      expect(box("A (copy)").checked).toBe(true);
      expect(box("A").checked).toBe(false);
    });

    it("ticks a scenario created with the form", async () => {
      seed([]);
      render(
        <>
          <Scenarios />
          <ToastRegion />
        </>,
      );
      await userEvent.click(
        screen.getByRole("button", { name: sc.addScenario }),
      );
      await userEvent.type(screen.getByLabelText(sc.name), "Mine");
      await userEvent.click(
        screen.getByRole("button", { name: en.common.create }),
      );
      expect(addScenario).toHaveBeenCalledTimes(1);
      expect(box("Mine").checked).toBe(true);
    });

    it("editing a scenario does not change the selection", async () => {
      seed([saved("a", "A")]);
      render(
        <>
          <Scenarios />
          <ToastRegion />
        </>,
      );
      await userEvent.click(
        screen.getByRole("button", { name: en.common.edit }),
      );
      const name = screen.getByLabelText(sc.name);
      await userEvent.clear(name);
      await userEvent.type(name, "A2");
      await userEvent.click(
        screen.getByRole("button", { name: en.common.save }),
      );
      expect(saveScenario).toHaveBeenCalledTimes(1);
      expect(box("A2").checked).toBe(false);
    });
  });
});

// UX-020: deleting a saved scenario asks first, like every other delete.
describe("ScenarioDelete", () => {
  const ok = async (): Promise<MutationResult> => ({ ok: true });
  const scenario: Scenario = {
    id: "s1",
    name: "Rates up",
    overrides: {},
  };

  function renderList(
    onDelete: (s: { id: string; name: string }) => Promise<MutationResult>,
  ) {
    render(
      <ScenarioListPanel
        list={{
          scenarios: [scenario],
          baseOn: true,
          selectedIds: [],
          busy: false,
        }}
        actions={{
          toggleBase: () => undefined,
          toggle: () => undefined,
          edit: () => undefined,
          duplicate: () => undefined,
          remove: onDelete,
        }}
      />,
    );
  }

  describe("scenario row actions (ADR 0199)", () => {
    it("are icon-only row actions: Edit, Duplicate and a destructive Delete", () => {
      renderList(vi.fn(ok));
      const names = [en.common.edit, en.scenarios.duplicate, en.common.delete];
      for (const name of names) {
        const button = screen.getByRole("button", { name });
        expect(button.classList.contains("row-action")).toBe(true);
        expect(button.querySelector("svg")).not.toBeNull();
      }
      expect(
        screen
          .getByRole("button", { name: en.common.delete })
          .classList.contains("danger"),
      ).toBe(true);
    });
  });

  describe("scenario delete confirmation (UX-020)", () => {
    it("asks before deleting and names the scenario", async () => {
      const onDelete = vi.fn(ok);
      renderList(onDelete);
      await userEvent.click(
        screen.getByRole("button", { name: en.common.delete }),
      );
      expect(onDelete).not.toHaveBeenCalled();
      expect(
        screen.getByText(en.scenarios.confirmDelete("Rates up")),
      ).toBeTruthy();

      await userEvent.click(
        screen.getByRole("button", { name: en.common.yesDelete }),
      );
      expect(onDelete).toHaveBeenCalledWith(scenario);
      // Closes once the delete landed (ADR 0143).
      expect(
        screen.queryByText(en.scenarios.confirmDelete("Rates up")),
      ).toBeNull();
    });

    it("Cancel keeps the scenario", async () => {
      const onDelete = vi.fn(ok);
      renderList(onDelete);
      await userEvent.click(
        screen.getByRole("button", { name: en.common.delete }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: en.common.cancel }),
      );
      expect(onDelete).not.toHaveBeenCalled();
      expect(
        screen.queryByText(en.scenarios.confirmDelete("Rates up")),
      ).toBeNull();
    });
  });
});

// ADR 0101 (#50): leaving Scenarios and coming back keeps the compare selection, the
// Base toggle and the crash timing; deleting a ticked scenario drops it from the
// selection.
describe("ScenarioStateNav", () => {
  const saved = (id: string, name: string): Scenario => ({
    id,
    name,
    overrides: {},
  });

  function seed(scenarios: Scenario[]) {
    act(() =>
      usePortfolioStore.setState({
        portfolio,
        assumptions,
        status: { kind: "ready" },
        scenarios,
      }),
    );
  }

  beforeEach(() =>
    act(() =>
      useUiStore.setState({
        route: "scenarios",
        // The crash timing lives in the presets panel, collapsed by default once
        // scenarios are saved (ADR 0106).
        presetsOpen: true,
      }),
    ),
  );

  describe("Scenarios state survives navigation (#50)", () => {
    it("keeps the selection, the Base toggle and the crash timing", async () => {
      seed([saved("a", "A"), saved("b", "B")]);
      const first = render(<Scenarios />);
      await userEvent.click(box("B"));
      await userEvent.click(box(sc.base));
      await userEvent.click(
        screen.getByRole("button", { name: en.common.plusYears(5) }),
      );
      first.unmount();

      render(<Scenarios />);
      expect(box("B").checked).toBe(true);
      expect(box("A").checked).toBe(false);
      expect(box(sc.base).checked).toBe(false);
      expect(compared()).toEqual(["B"]);
      expect(
        screen
          .getByRole("button", { name: en.common.plusYears(5) })
          .getAttribute("aria-pressed"),
      ).toBe("true");
    });

    it("drops a deleted scenario from the selection", async () => {
      seed([saved("a", "A"), saved("b", "B")]);
      render(<Scenarios />);
      await userEvent.click(box("A"));
      await userEvent.click(box("B"));
      act(() => usePortfolioStore.setState({ scenarios: [saved("b", "B")] }));
      expect(useUiStore.getState().compareIds).toEqual(["b"]);
      expect(compared()).toEqual([sc.base, "B"]);
    });
  });
});

// The compare selection (uiStore, ADR 0101) keeps saved-scenario ids only: the page drops
// an id whose scenario is gone, and a scenario's box is disabled once the selection is
// full. Characterisation for #488, which moves the page's logic into a hook.
describe("ScenarioComparePrune", () => {
  const saved = (id: string): Scenario => ({
    id,
    name: id.toUpperCase(),
    overrides: {},
  });

  function seed(scenarios: Scenario[], compareIds: string[]) {
    act(() => {
      usePortfolioStore.setState({
        portfolio,
        assumptions,
        status: { kind: "ready" },
        scenarios,
        removeScenario: async (id: string): Promise<MutationResult> => {
          usePortfolioStore.setState({
            scenarios: usePortfolioStore
              .getState()
              .scenarios.filter((s) => s.id !== id),
          });
          return { ok: true };
        },
      });
      useUiStore.setState({
        route: "scenarios",
        compareIds,
        compareBase: false,
      });
    });
  }

  beforeEach(() => expect(MAX_COMPARE).toBe(3));

  describe("the compare selection on the Scenarios page", () => {
    it("drops an id whose scenario is gone when the page opens", () => {
      seed(
        [saved("a"), saved("b"), saved("c"), saved("d")],
        ["gone", "a", "b"],
      );
      render(<Scenarios />);
      expect(useUiStore.getState().compareIds).toEqual(["a", "b"]);
      expect(screen.getByText(sc.comparedOf(2, 3))).toBeTruthy();
      expect(box("C").disabled).toBe(false);
      expect(box("D").disabled).toBe(false);
    });

    it("a full selection disables the unticked boxes, not the ticked ones", () => {
      seed([saved("a"), saved("b"), saved("c"), saved("d")], ["a", "b", "c"]);
      render(<Scenarios />);
      expect(screen.getByText(sc.comparedOf(3, 3))).toBeTruthy();
      expect(box("A").disabled).toBe(false);
      expect(box("D").disabled).toBe(true);
    });

    it("deleting a ticked scenario at the cap frees a place", async () => {
      seed([saved("a"), saved("b"), saved("c"), saved("d")], ["a", "b", "c"]);
      render(<Scenarios />);
      const user = userEvent.setup();
      const rowOf = (name: string) => box(name).closest("li")!;
      await user.click(
        within(rowOf("C")).getByRole("button", { name: en.common.delete }),
      );
      await user.click(
        screen.getByRole("button", { name: en.common.yesDelete }),
      );
      expect(useUiStore.getState().compareIds).toEqual(["a", "b"]);
      expect(screen.getByText(sc.comparedOf(2, 3))).toBeTruthy();
      expect(box("D").disabled).toBe(false);
    });
  });

  describe("the list panel with an id not pruned yet", () => {
    // Known (#488): the hint counts only saved scenarios, the boxes count every id. The
    // page prunes in an effect right after the render, so the two differ for that render
    // only. Today's output is asserted; changing it is the owner's call.
    it("counts it for the cap but not for the hint", () => {
      seed([], []);
      render(
        <ScenarioListPanel
          list={{
            scenarios: [saved("a"), saved("b"), saved("c")],
            baseOn: false,
            selectedIds: ["gone", "a", "b"],
            busy: false,
          }}
          actions={{
            toggleBase: () => undefined,
            toggle: () => undefined,
            edit: () => undefined,
            duplicate: () => undefined,
            remove: async () => ({ ok: true }),
          }}
        />,
      );
      expect(screen.getByText(sc.comparedOf(2, 3))).toBeTruthy();
      expect(box("C").disabled).toBe(true);
    });
  });
});

// ADR 0248 §1–§2 (#549): while a scenario action runs the page disables the presets,
// Duplicate and Delete, which drops focus to <body>. A preset or Duplicate gets focus
// back after any outcome; a failed Delete puts it on the confirm's Cancel. Focus the
// user moved stays where it is.
describe("ScenariosFocusAfterAction", () => {
  const saved: Scenario = { id: "s1", name: "Rates up", overrides: {} };
  const ok: MutationResult = { ok: true };
  const failure: MutationResult = {
    ok: false,
    error: { kind: "other", message: "Disk full" },
  };

  let write: Deferred<MutationResult>;

  beforeEach(() => {
    write = deferred();
    act(() => {
      usePortfolioStore.setState({
        portfolio,
        assumptions,
        status: { kind: "ready" },
        scenarios: [saved],
        addScenario: () => write.promise,
        duplicateScenario: () => write.promise,
        removeScenario: () => write.promise,
      });
      useUiStore.setState({ route: "scenarios", presetsOpen: true });
    });
  });

  const preset = () => screen.getByRole("button", { name: sc.plusPp(2) });
  const duplicate = () => screen.getByRole("button", { name: sc.duplicate });

  /** Press `button`, check it disabled, and fire the focus fixup now. */
  async function press(button: () => HTMLElement) {
    render(
      <>
        <Scenarios />
        <button type="button">Elsewhere</button>
      </>,
    );
    await userEvent.click(button());
    expect(button()).toHaveProperty("disabled", true);
  }

  describe("scenario actions: focus after the outcome (ADR 0248 §2)", () => {
    for (const [name, button] of [
      ["a preset", preset],
      ["Duplicate", duplicate],
    ] as const)
      for (const [outcome, result] of [
        ["saved", ok],
        ["failed", failure],
      ] as const)
        it(`${name} gets focus back once it ${outcome} (#549)`, async () => {
          await press(button);
          act(() => button().blur());
          expect(document.activeElement).toBe(document.body);
          await act(async () => write.resolve(result));
          expect(button()).toHaveProperty("disabled", false);
          expect(document.activeElement).toBe(button());
        });

    it("leaves focus where the user moved it while a preset saved", async () => {
      await press(preset);
      const elsewhere = screen.getByRole("button", { name: "Elsewhere" });
      act(() => elsewhere.focus());
      await act(async () => write.resolve(ok));
      expect(preset()).toHaveProperty("disabled", false);
      expect(document.activeElement).toBe(elsewhere);
    });
  });

  describe("scenario Delete: focus after a failure (ADR 0248 §1)", () => {
    it("puts focus on the confirm's Cancel (#549)", async () => {
      render(<Scenarios />);
      await userEvent.click(
        screen.getByRole("button", { name: en.common.delete }),
      );
      const yes = () =>
        screen.getByRole("button", {
          name: new RegExp(`^(${en.common.yesDelete}|${en.common.deleting})$`),
        });
      await userEvent.click(yes());
      expect(yes()).toHaveProperty("disabled", true);
      act(() => yes().blur());
      await act(async () => write.resolve(failure));
      expect(yes()).toHaveProperty("disabled", false);
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: en.common.cancel }),
      );
    });

    it("a successful delete leaves focus to the confirm row: the list panel (ADR 0173)", async () => {
      render(<Scenarios />);
      await userEvent.click(
        screen.getByRole("button", { name: en.common.delete }),
      );
      const yes = () =>
        screen.getByRole("button", {
          name: new RegExp(`^(${en.common.yesDelete}|${en.common.deleting})$`),
        });
      await userEvent.click(yes());
      expect(yes()).toHaveProperty("disabled", true);
      act(() => yes().blur());
      await act(async () => write.resolve(ok));
      // Level 2: the page's h1 has the same name.
      const list = screen
        .getByRole("heading", { level: 2, name: sc.listTitle })
        .closest("section");
      expect(document.activeElement).toBe(list);
    });
  });
});

// ADR 0253 §5 on the real store and a seeded in-memory DB: scenario Edit stays on the page
// behind its dialog, so it is disabled during that form's save too. The write count falls
// before the save's caller resumes, so when the dialog closes its focus return finds Edit
// enabled again (the ordering Duplicate relies on, ADR 0248).
describe("ScenarioEditFocusWhileWriting", () => {
  let db: TestSql;

  beforeEach(async () => {
    db = openMemorySql();
    await act(() =>
      usePortfolioStore.getState().init(async () => {
        await migrate(db);
        await seedIfEmpty(db);
        return db;
      }),
    );
    await act(() =>
      usePortfolioStore
        .getState()
        .addScenario({ id: "s1", name: "Rates up", overrides: {} }),
    );
    act(() => useUiStore.setState({ route: "scenarios" }));
  });

  /** From now on every write's read-back waits until `release()`. */
  function holdWrites() {
    let open!: () => void;
    const opened = new Promise<void>((r) => (open = r));
    portfolioDb.set({
      ...db,
      selectSnapshot: async (statements) => {
        await opened;
        return db.selectSnapshot(statements);
      },
    });
    return () =>
      act(async () => {
        open();
        await new Promise((r) => setTimeout(r, 0));
      });
  }

  describe("scenario Edit during its own form's save (ADR 0253 §5)", () => {
    it("is disabled while the save runs and gets focus back when the dialog closes", async () => {
      render(<Scenarios />);
      const edit = screen.getByRole<HTMLButtonElement>("button", {
        name: en.common.edit,
      });
      await userEvent.click(edit);
      const release = holdWrites();
      await userEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: en.common.save,
        }),
      );
      expect(edit.disabled).toBe(true);
      await release();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(edit.disabled).toBe(false);
      expect(document.activeElement).toBe(edit);
    });
  });
});
