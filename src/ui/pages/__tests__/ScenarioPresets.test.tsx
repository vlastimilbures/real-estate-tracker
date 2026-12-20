// @vitest-environment jsdom
//
// The stress presets: the "Add from preset" disclosure in the Scenarios panel, the
// price-crash timing setting, and the Combined group. Each outer `describe` is the file the
// tests came from; the decision behind each is in its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Scenarios } from "../Scenarios";
import { PresetBar, ScenarioListPanel } from "../ScenariosPanels";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { useUiStore } from "../../../state/uiStore";
import { getDict } from "../../../i18n";
import { rate, type Scenario, type ScenarioOverrides } from "../../../engine";
import { portfolio, assumptions } from "../../../engine/__tests__/support/seed";

// The compare runs the engine; these tests only need the presets panel.
vi.mock("../ScenarioCompare", () => ({ ScenarioCompareView: () => null }));

const en = getDict("en");
const sc = en.scenarios;

/** The preset bar with its own "When" timing, at a fixed projection start. */
function Harness({
  onAddPreset,
}: {
  onAddPreset: (name: string, overrides: ScenarioOverrides) => void;
}) {
  const [atYear, setAtYear] = useState(0);
  return (
    <PresetBar
      busy={false}
      baseDate={new Date(Date.UTC(2026, 0, 1))}
      crashAtYear={atYear}
      onCrashAtYearChange={setAtYear}
      onAddPreset={onAddPreset}
    />
  );
}

// ADR 0106 (#54), amended by ADR 0220 (#417): the presets are an "Add from preset"
// disclosure in the Scenarios panel, closed once a scenario is saved, so the compare starts
// higher on the page. The default is decided when the page opens; a manual open or close
// wins for the app session.
describe("ScenarioPresetsCollapse", () => {
  const saved = (id: string, name: string): Scenario => ({
    id,
    name,
    overrides: {},
  });

  const addScenario = vi.fn(async (s: Scenario) => {
    usePortfolioStore.setState((st) => ({ scenarios: [...st.scenarios, s] }));
    return { ok: true as const };
  });

  function seed(scenarios: Scenario[]) {
    act(() =>
      usePortfolioStore.setState({
        portfolio,
        assumptions,
        status: { kind: "ready" },
        scenarios,
        addScenario,
      }),
    );
  }

  const toggle = () => screen.getByRole("button", { name: sc.addFromPreset });
  const presetButton = () =>
    screen.queryByRole("button", { name: sc.plusPp(2) });

  beforeEach(() => {
    addScenario.mockClear();
    act(() =>
      useUiStore.setState({
        route: "scenarios",
      }),
    );
  });

  describe("collapsible stress presets (#54)", () => {
    it("opens expanded when no scenario is saved", () => {
      seed([]);
      render(<Scenarios />);
      expect(toggle().getAttribute("aria-expanded")).toBe("true");
      expect(presetButton()).not.toBeNull();
    });

    it("opens closed once a scenario is saved; the disclosure says what it adds", () => {
      seed([saved("a", "A")]);
      render(<Scenarios />);
      expect(toggle().getAttribute("aria-expanded")).toBe("false");
      expect(presetButton()).toBeNull();
    });

    it("is in the Scenarios panel's head: one panel above the compare (ADR 0220 §1)", () => {
      seed([saved("a", "A")]);
      render(<Scenarios />);
      const panels = document.querySelectorAll("section.panel");
      expect(panels).toHaveLength(1);
      const head = panels[0]!.querySelector(".panel-head")!;
      expect(head.querySelector("h2")?.textContent).toBe(sc.listTitle);
      expect(head.contains(toggle())).toBe(true);
      // The presets open above the list (ADR 0220 §3): a saved preset's new row does not
      // move them, and they come before the rows in Tab order.
      const region = document.getElementById(
        toggle().getAttribute("aria-controls")!,
      )!;
      const list = panels[0]!.querySelector(".scenario-list")!;
      expect(
        list.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_PRECEDING,
      ).toBeTruthy();
    });

    it("the head counts the compared scenarios; Base does not count", () => {
      seed([saved("a", "A"), saved("b", "B")]);
      act(() => useUiStore.setState({ compareIds: ["a"] }));
      render(<Scenarios />);
      const head = document.querySelector("section.panel .panel-head")!;
      expect(head.querySelector(".hint")?.textContent).toBe(
        sc.comparedOf(1, 3),
      );
    });

    it("counts only saved scenarios: an id not yet pruned is not counted", () => {
      render(
        <ScenarioListPanel
          list={{
            scenarios: [saved("a", "A")],
            baseOn: true,
            selectedIds: ["a", "ghost"],
            busy: false,
          }}
          actions={{
            toggleBase: () => undefined,
            toggle: () => undefined,
            edit: () => undefined,
            duplicate: () => undefined,
            remove: () => Promise.resolve({ ok: true as const }),
          }}
        />,
      );
      const head = document.querySelector("section.panel .panel-head")!;
      expect(head.querySelector(".hint")?.textContent).toBe(
        sc.comparedOf(1, 3),
      );
    });

    it("the toggle controls the panel body", async () => {
      seed([saved("a", "A")]);
      render(<Scenarios />);
      const id = toggle().getAttribute("aria-controls");
      expect(id).toBeTruthy();
      await userEvent.click(toggle());
      expect(document.getElementById(id!)?.contains(presetButton())).toBe(true);
    });

    it("a manual Show sticks after leaving the page", async () => {
      seed([saved("a", "A")]);
      const first = render(<Scenarios />);
      await userEvent.click(toggle());
      expect(toggle().getAttribute("aria-expanded")).toBe("true");
      expect(document.activeElement).toBe(toggle());
      first.unmount();

      render(<Scenarios />);
      expect(toggle().getAttribute("aria-expanded")).toBe("true");
      expect(presetButton()).not.toBeNull();
    });

    it("a manual Hide sticks even with no saved scenario", async () => {
      seed([]);
      const first = render(<Scenarios />);
      await userEvent.click(toggle());
      expect(presetButton()).toBeNull();
      first.unmount();

      render(<Scenarios />);
      expect(toggle().getAttribute("aria-expanded")).toBe("false");
    });

    it("saving the first preset keeps the panel open until the next visit", async () => {
      seed([]);
      const first = render(<Scenarios />);
      await userEvent.click(presetButton()!);
      expect(addScenario).toHaveBeenCalledTimes(1);
      expect(toggle().getAttribute("aria-expanded")).toBe("true");
      first.unmount();

      render(<Scenarios />);
      expect(toggle().getAttribute("aria-expanded")).toBe("false");
    });
  });
});

// ADR 0101 (#51): the price-crash timing is a labelled setting ("When"), and each level
// button shows the timing it uses.
describe("ScenarioCrashTiming", () => {
  const timing = () => screen.getByRole("radiogroup", { name: sc.crashWhen });

  describe("crash timing is a setting (#51)", () => {
    it("is a labelled toggle with Start pressed", () => {
      render(<Harness onAddPreset={vi.fn()} />);
      const start = within(timing()).getByRole("radio", { name: sc.atStart });
      expect(start.getAttribute("aria-checked")).toBe("true");
      expect(screen.getByText(sc.crashWhen)).toBeTruthy();
      expect(screen.getByRole("button", { name: "−20,0 %" })).toBeTruthy();
    });

    it("level buttons name the timing and add the timed preset", async () => {
      const onAddPreset = vi.fn();
      render(<Harness onAddPreset={onAddPreset} />);
      await userEvent.click(
        within(timing()).getByRole("radio", { name: en.common.plusYears(5) }),
      );
      const level = screen.getByRole("button", { name: "−20,0 % @ +5y" });
      await userEvent.click(level);
      expect(onAddPreset).toHaveBeenCalledWith("Price crash −20,0 % @ +5y", {
        valueShock: { pct: rate("0.2"), atYear: 5 },
      });
    });
  });
});

// ADR 0104 (#55): the "Combined" preset group saves a scenario that holds every part of
// its recipe in one click, and its crash follows the "When" timing (ADR 0101).
describe("ScenarioCombinedPresets", () => {
  const MILD = "Mild: Rates +2pp for 3y · Price crash −10,0 %";
  const SEVERE =
    "Severe: Rates +4pp for 3y · Inflation +3pp for 3y · Price crash −20,0 %";

  describe("combined stress presets (#55)", () => {
    it("shows a Combined group with Mild and Severe", () => {
      render(<Harness onAddPreset={vi.fn()} />);
      expect(screen.getByText(sc.combined)).toBeTruthy();
      const mild = screen.getByRole("button", { name: "Mild" });
      expect(mild.getAttribute("title")).toBe(
        `${MILD} · ${sc.atStartTitle("01.01.2026")}`,
      );
      expect(screen.getByRole("button", { name: "Severe" })).toBeTruthy();
    });

    it("Mild saves the rate shock and the crash in one click", async () => {
      const onAddPreset = vi.fn();
      render(<Harness onAddPreset={onAddPreset} />);
      await userEvent.click(screen.getByRole("button", { name: "Mild" }));
      expect(onAddPreset).toHaveBeenCalledTimes(1);
      expect(onAddPreset).toHaveBeenCalledWith(MILD, {
        rateShock: { deltaPa: rate("0.02"), durationYears: 3 },
        valueShock: { pct: rate("0.1"), atYear: 0 },
      });
    });

    it("Severe saves rates, inflation and the crash in one click", async () => {
      const onAddPreset = vi.fn();
      render(<Harness onAddPreset={onAddPreset} />);
      await userEvent.click(screen.getByRole("button", { name: "Severe" }));
      expect(onAddPreset).toHaveBeenCalledWith(SEVERE, {
        rateShock: { deltaPa: rate("0.04"), durationYears: 3 },
        inflationShock: { deltaPa: rate("0.03"), durationYears: 3 },
        valueShock: { pct: rate("0.2"), atYear: 0 },
      });
    });

    it("the combined crash follows the When timing", async () => {
      const onAddPreset = vi.fn();
      render(<Harness onAddPreset={onAddPreset} />);
      const timing = screen.getByRole("radiogroup", { name: sc.crashWhen });
      await userEvent.click(
        within(timing).getByRole("radio", { name: en.common.plusYears(5) }),
      );
      const mild = screen.getByRole("button", { name: "Mild @ +5y" });
      expect(mild.getAttribute("title")).toBe(`${MILD} @ +5y`);
      await userEvent.click(mild);
      expect(onAddPreset).toHaveBeenCalledWith(`${MILD} @ +5y`, {
        rateShock: { deltaPa: rate("0.02"), durationYears: 3 },
        valueShock: { pct: rate("0.1"), atYear: 5 },
      });
    });
  });
});
