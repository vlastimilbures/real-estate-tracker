// @vitest-environment jsdom
//
// ADR 0291: a segmented control is a radio group. One option is a tab stop (the checked
// one); the arrow keys move and select, wrapping; Home and End go to the ends; an
// icon-only option keeps its label as name and tooltip; the checked one keeps `on`.
import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sun, Moon } from "lucide-react";
import { SegmentedToggle } from "../Button";

type V = "a" | "b" | "c";
const OPTIONS = [
  { value: "a" as const, label: "Alpha" },
  { value: "b" as const, label: "Beta", onClass: "lens-real" },
  { value: "c" as const, label: "Gamma" },
];

function Harness({ initial = "a" as V }: { initial?: V }) {
  const [value, setValue] = useState<V>(initial);
  return (
    <>
      <button type="button">before</button>
      <SegmentedToggle
        options={OPTIONS}
        value={value}
        onChange={setValue}
        ariaLabel="Letters"
      />
      <button type="button">after</button>
    </>
  );
}

const group = () => screen.getByRole("radiogroup", { name: "Letters" });
const radios = () => within(group()).getAllByRole("radio");
const state = () =>
  radios().map((r) => ({
    name: r.textContent,
    checked: r.getAttribute("aria-checked"),
    tabIndex: r.tabIndex,
    className: r.className,
  }));

describe("SegmentedToggle is a radio group (ADR 0291)", () => {
  it("names the group, checks the value and makes only it tabbable", () => {
    render(<Harness initial="b" />);
    expect(group().getAttribute("class")).toBe("segmented");
    expect(state()).toEqual([
      { name: "Alpha", checked: "false", tabIndex: -1, className: "" },
      { name: "Beta", checked: "true", tabIndex: 0, className: "on lens-real" },
      { name: "Gamma", checked: "false", tabIndex: -1, className: "" },
    ]);
    expect(within(group()).queryAllByRole("button")).toEqual([]);
    expect(screen.getByRole("radio", { name: "Beta", checked: true })).toBe(
      radios()[1],
    );
  });

  it("Tab enters at the checked option and leaves after one stop", async () => {
    const user = userEvent.setup();
    render(<Harness initial="c" />);
    await user.click(screen.getByRole("button", { name: "before" }));
    await user.tab();
    expect(document.activeElement).toBe(radios()[2]);
    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "after" }),
    );
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(radios()[2]);
  });

  it("the arrow keys move, select and wrap; Home and End go to the ends", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    radios()[0]!.focus();
    const checked = () =>
      radios().findIndex((r) => r.getAttribute("aria-checked") === "true");
    const focused = () =>
      radios().indexOf(document.activeElement as HTMLElement);
    const steps: [string, number][] = [
      ["{ArrowRight}", 1],
      ["{ArrowDown}", 2],
      ["{ArrowRight}", 0],
      ["{ArrowLeft}", 2],
      ["{ArrowUp}", 1],
      ["{Home}", 0],
      ["{End}", 2],
    ];
    for (const [key, at] of steps) {
      await user.keyboard(key);
      expect([key, checked(), focused()]).toEqual([key, at, at]);
      expect(radios().map((r) => r.tabIndex)).toEqual(
        [0, 1, 2].map((i) => (i === at ? 0 : -1)),
      );
    }
  });

  it("a click checks the option", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("radio", { name: "Gamma" }));
    expect(state().map((s) => s.checked)).toEqual(["false", "false", "true"]);
  });

  it("an icon-only option keeps its label as name and tooltip", () => {
    render(
      <SegmentedToggle
        options={[
          { value: "light", label: "Light", icon: Sun },
          { value: "dark", label: "Dark", icon: Moon },
        ]}
        value="dark"
        onChange={() => {}}
        ariaLabel="Appearance"
      />,
    );
    const dark = screen.getByRole("radio", { name: "Dark", checked: true });
    expect(dark.getAttribute("title")).toBe("Dark");
    expect(dark.textContent).toBe("");
    expect(
      screen.getByRole("radio", { name: "Light", checked: false }).title,
    ).toBe("Light");
  });
});
