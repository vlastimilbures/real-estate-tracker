// @vitest-environment jsdom
//
// #128 R5-05 (ADR 0157): past five options the property selector is a listbox popover.
// Opening it moves focus in, the options follow the listbox keyboard pattern (one Tab
// stop, arrows, Home/End, Space and Enter), and Escape puts focus back on the trigger.
import { StrictMode } from "react";
import { describe, it, expect, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PropertySelect } from "../PropertySelect";
import { useUiStore } from "../../../state/uiStore";
import { getDict } from "../../../i18n";

const en = getDict("en");
const cs = getDict("cs");

const OPTIONS = Array.from({ length: 6 }, (_, i) => ({
  value: `p${i}`,
  label: `Byt ${i}`,
}));

function multi(selected: string[] = [], onChange = vi.fn()) {
  render(
    <>
      <PropertySelect
        mode="multi"
        options={OPTIONS}
        allLabel="All"
        selected={selected}
        onChange={onChange}
        testId="dashboard-filter"
      />
      <button type="button">Outside</button>
    </>,
  );
  return onChange;
}

function single(selected = "p2", onChange = vi.fn()) {
  render(
    <PropertySelect
      mode="single"
      options={OPTIONS}
      selected={selected}
      onChange={onChange}
      ariaLabel="Entity"
      testId="entity"
    />,
  );
  return onChange;
}

const trigger = () => screen.getByRole("button", { expanded: false });
const option = (name: string) => screen.getByRole("option", { name });

describe("PropertySelect dropdown, multi mode (#128 R5-05)", () => {
  it("moves focus into the list on open", async () => {
    const user = userEvent.setup();
    multi();
    await user.click(screen.getByTestId("dashboard-filter-trigger"));
    expect(screen.getByRole("listbox").contains(document.activeElement)).toBe(
      true,
    );
    expect(document.activeElement).toBe(option("All"));
  });

  it("names the list from the trigger's aria-controls", async () => {
    const user = userEvent.setup();
    multi();
    const t = screen.getByTestId("dashboard-filter-trigger");
    await user.click(t);
    expect(t.getAttribute("aria-controls")).toBe(
      screen.getByRole("listbox").id,
    );
  });

  it("moves with the arrows, Home and End", async () => {
    const user = userEvent.setup();
    multi();
    await user.click(screen.getByTestId("dashboard-filter-trigger"));
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(option("Byt 0"));
    await user.keyboard("{End}");
    expect(document.activeElement).toBe(option("Byt 5"));
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(option("Byt 5"));
    await user.keyboard("{Home}");
    expect(document.activeElement).toBe(option("All"));
    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(option("All"));
  });

  it("toggles an option with Space and with Enter", async () => {
    const user = userEvent.setup();
    const onChange = multi();
    await user.click(screen.getByTestId("dashboard-filter-trigger"));
    await user.keyboard("{ArrowDown} ");
    expect(onChange).toHaveBeenLastCalledWith(["p0"]);
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenLastCalledWith(["p1"]);
  });

  it("has one Tab stop in the list", async () => {
    const user = userEvent.setup();
    multi();
    await user.click(screen.getByTestId("dashboard-filter-trigger"));
    const stops = screen.getAllByRole("option").filter((o) => o.tabIndex === 0);
    expect(stops).toHaveLength(1);
  });

  it("closes on Escape and puts focus back on the trigger", async () => {
    const user = userEvent.setup();
    multi();
    await user.click(screen.getByTestId("dashboard-filter-trigger"));
    act(() => option("Byt 0").focus());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByTestId("dashboard-filter-trigger"),
    );
  });

  it("closes when focus leaves the list, without pulling it back", async () => {
    const user = userEvent.setup();
    multi();
    await user.click(screen.getByTestId("dashboard-filter-trigger"));
    await user.click(screen.getByRole("button", { name: "Outside" }));
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Outside" }),
    );
  });

  // Review of #279: restoring focus to the trigger on a pointer close focused it
  // before the clicked element, which can scroll the page back to the trigger.
  it("never focuses the trigger on a click outside", async () => {
    const user = userEvent.setup();
    multi();
    const t = screen.getByTestId("dashboard-filter-trigger");
    await user.click(t);
    const onFocus = vi.fn();
    t.addEventListener("focus", onFocus);
    await user.click(screen.getByRole("button", { name: "Outside" }));
    expect(onFocus).not.toHaveBeenCalled();
  });

  it("returns focus to the trigger under StrictMode", async () => {
    const user = userEvent.setup();
    render(
      <StrictMode>
        <PropertySelect
          mode="multi"
          options={OPTIONS}
          allLabel="All"
          selected={[]}
          onChange={() => {}}
          testId="dashboard-filter"
        />
      </StrictMode>,
    );
    const t = screen.getByTestId("dashboard-filter-trigger");
    await user.click(t);
    await user.keyboard("{ArrowDown}{Escape}");
    expect(document.activeElement).toBe(t);
  });

  it("names a multiple selection in the interface language", () => {
    act(() => useUiStore.setState({ language: "cs" }));
    multi(["p0", "p1", "p2"]);
    expect(
      screen.getByTestId("dashboard-filter-trigger").textContent,
    ).toContain(cs.common.nSelected(3));
    expect(cs.common.nSelected(3)).not.toBe(en.common.nSelected(3));
  });
});

describe("PropertySelect dropdown, single mode (#128 R5-05)", () => {
  it("focuses the selected option on open", async () => {
    const user = userEvent.setup();
    single("p2");
    await user.click(trigger());
    expect(document.activeElement).toBe(option("Byt 2"));
  });

  it("selects with Space, closes and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    const onChange = single("p2");
    await user.click(trigger());
    await user.keyboard("{ArrowDown} ");
    expect(onChange).toHaveBeenCalledWith("p3");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Entity Byt 2" }),
    );
  });

  it("closes on Escape and puts focus back on the trigger", async () => {
    const user = userEvent.setup();
    single();
    await user.click(trigger());
    act(() => option("Byt 4").focus());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Entity Byt 2" }),
    );
  });

  // ADR 0197 (WCAG 2.5.3): the name holds the value the trigger shows, after its purpose.
  it("names the trigger by its purpose and the value it shows", () => {
    single("p2");
    const button = trigger();
    expect(button.textContent).toBe("Byt 2");
    expect(button.getAttribute("aria-label")).toBeNull();
    expect(screen.getByRole("button", { name: "Entity Byt 2" })).toBe(button);
  });

  it("names the trigger by the value alone without an aria label", () => {
    render(
      <PropertySelect
        mode="single"
        options={OPTIONS}
        selected="p4"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Byt 4" })).toBe(trigger());
  });

  it("opens from the trigger with ArrowDown", async () => {
    const user = userEvent.setup();
    single("p2");
    trigger().focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("listbox")).toBeTruthy();
    expect(document.activeElement).toBe(option("Byt 2"));
  });
});

describe("PropertySelect pills, single mode (ADR 0242 §3, #439)", () => {
  it("single pills carry the full name as their title", () => {
    const options = [
      { value: "portfolio", label: "Portfolio" },
      { value: "p1", label: "Byt Javorova s dlouhym nazvem u parku" },
    ];
    render(
      <PropertySelect
        mode="single"
        options={options}
        selected="portfolio"
        onChange={vi.fn()}
        ariaLabel="Entity"
      />,
    );
    for (const o of options) {
      const pill = screen.getByRole("button", { name: o.label });
      expect(pill.getAttribute("title")).toBe(o.label);
    }
  });
});

// Up to five options the selector is a row of pills; past five a dropdown. What each
// shows, what a pick sends, and the test ids the page tests and the capture find it by.
describe("PropertySelect pills and dropdown roots", () => {
  const options = (n: number) => OPTIONS.slice(0, n);
  const pressed = (ids: string[]) =>
    ids.map((id) => screen.getByTestId(id).getAttribute("aria-pressed"));

  it("multi pills: All, then a pill per option, the selected ones pressed", () => {
    render(
      <PropertySelect
        mode="multi"
        options={options(2)}
        allLabel="All"
        selected={["p1"]}
        onChange={vi.fn()}
        testId="dashboard-filter"
      />,
    );
    const group = screen.getByRole("group", { name: "All" });
    expect(group.getAttribute("data-testid")).toBe("dashboard-filter");
    const pills = ["all", "p0", "p1"].map((id) => `dashboard-filter-${id}`);
    expect(pills.map((id) => screen.getByTestId(id).textContent)).toEqual([
      "All",
      "Byt 0",
      "Byt 1",
    ]);
    expect(pressed(pills)).toEqual(["false", "false", "true"]);
  });

  it("multi pills: with nothing selected, All is the pressed pill", () => {
    render(
      <PropertySelect
        mode="multi"
        options={options(1)}
        allLabel="All"
        selected={[]}
        onChange={vi.fn()}
        testId="filter"
      />,
    );
    expect(pressed(["filter-all", "filter-p0"])).toEqual(["true", "false"]);
  });

  it("adds an option, removes it again, and All clears the selection", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <PropertySelect
        mode="multi"
        options={options(3)}
        allLabel="All"
        selected={["p0"]}
        onChange={onChange}
        testId="dashboard-filter"
      />,
    );
    await user.click(screen.getByTestId("dashboard-filter-p2"));
    await user.click(screen.getByTestId("dashboard-filter-p0"));
    await user.click(screen.getByTestId("dashboard-filter-all"));
    expect(onChange.mock.calls).toEqual([[["p0", "p2"]], [[]], [[]]]);
  });

  it("single pills: a group named by its label, the selected pill pressed", () => {
    render(
      <PropertySelect
        mode="single"
        options={options(2)}
        selected="p0"
        onChange={vi.fn()}
        ariaLabel="Entity"
        testId="entity"
      />,
    );
    const group = screen.getByRole("group", { name: "Entity" });
    expect(group.getAttribute("data-testid")).toBe("entity");
    const pills = within(group).getAllByRole("button");
    expect(pills.map((b) => b.textContent)).toEqual(["Byt 0", "Byt 1"]);
    expect(pills.map((b) => b.getAttribute("aria-pressed"))).toEqual([
      "true",
      "false",
    ]);
  });

  it("single pills: sends the picked option", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <PropertySelect
        mode="single"
        options={options(2)}
        selected="p0"
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Byt 1" }));
    expect(onChange.mock.calls).toEqual([["p1"]]);
  });

  it("multi dropdown: the root and the trigger carry the test ids", () => {
    multi(["p1", "p2"]);
    const t = screen.getByTestId("dashboard-filter-trigger");
    expect(t.parentElement?.getAttribute("data-testid")).toBe(
      "dashboard-filter",
    );
    expect(t.textContent).toBe(en.common.nSelected(2));
    expect(t.getAttribute("aria-haspopup")).toBe("listbox");
    expect(t.getAttribute("aria-expanded")).toBe("false");
  });

  it("multi dropdown: toggles in the open list and keeps it open", async () => {
    const user = userEvent.setup();
    const onChange = multi(["p1"]);
    await user.click(screen.getByTestId("dashboard-filter-trigger"));
    await user.click(option("Byt 3"));
    await user.click(option("Byt 1"));
    await user.click(option("All"));
    expect(onChange.mock.calls).toEqual([[["p1", "p3"]], [[]], [[]]]);
    expect(screen.getByRole("listbox")).toBeTruthy();
  });

  it("single dropdown: the root carries the test id; the trigger has none", () => {
    single("p3");
    const t = trigger();
    expect(t.parentElement?.getAttribute("data-testid")).toBe("entity");
    expect(t.hasAttribute("data-testid")).toBe(false);
    expect(t.getAttribute("aria-haspopup")).toBe("listbox");
  });
});
