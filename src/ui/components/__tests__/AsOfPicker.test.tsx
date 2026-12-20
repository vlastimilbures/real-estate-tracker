// @vitest-environment jsdom
//
// UX-059 (DR-015, DR-072): the As-of picker keeps the date inside the projection window
// and its presets step like EDATE.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AsOfPicker } from "../AsOfPicker";
import { addYears, isoDate } from "../../../engine";
import { asOfBounds } from "../../model/asOf";
import { setClock } from "../../../__tests__/support/clock";
import { todayUtc } from "../../../lib/day";
import { fmtDate } from "../../../lib/format";
import { en } from "../../../i18n/en";

beforeEach(() => setClock("2028-02-29"));

const bounds = asOfBounds(isoDate("2026-06-07"), 30);

describe("AsOfPicker (UX-059)", () => {
  it("a typed date before the base date becomes the base date", async () => {
    const onChange = vi.fn();
    render(<AsOfPicker value={null} onChange={onChange} bounds={bounds} />);
    const input = screen.getByTestId("asof-input");
    await userEvent.clear(input);
    await userEvent.type(input, "01.01.2020{Enter}");
    expect(onChange).toHaveBeenLastCalledWith(bounds.min);
  });

  it("a typed date past the horizon becomes its last day", async () => {
    const onChange = vi.fn();
    render(<AsOfPicker value={null} onChange={onChange} bounds={bounds} />);
    const input = screen.getByTestId("asof-input");
    await userEvent.clear(input);
    await userEvent.type(input, "01.01.2090{Enter}");
    expect(onChange).toHaveBeenLastCalledWith(bounds.max);
  });

  it("+1y from 29 Feb lands on 28 Feb", async () => {
    const onChange = vi.fn();
    render(<AsOfPicker value={null} onChange={onChange} bounds={bounds} />);
    await userEvent.click(screen.getByTestId("asof-1y"));
    const d = onChange.mock.calls[0]![0] as Date;
    expect(d.toISOString().slice(0, 10)).toBe("2029-02-28");
  });

  it("shows the as-of hint and links it to the date input (ADR 0088)", () => {
    const hint = "Future dates show the nearest projection year (Y5 · 2031)";
    render(
      <AsOfPicker
        value={null}
        onChange={vi.fn()}
        bounds={bounds}
        hint={hint}
      />,
    );
    const el = screen.getByText(hint);
    expect(
      screen.getByTestId("asof-input").getAttribute("aria-describedby"),
    ).toBe(el.id);
  });

  // ADR 0198: the hint is the filter bar's own row, so it sits after the picker group,
  // not inside it, and the picker's size does not depend on it.
  it("renders the hint after the picker group, not inside it", () => {
    const { container } = render(
      <div className="filter-bar">
        <AsOfPicker
          value={null}
          onChange={vi.fn()}
          bounds={bounds}
          hint="Future dates show the nearest projection year"
        />
      </div>,
    );
    const group = screen.getByTestId("asof-picker");
    const hint = screen.getByTestId("asof-hint");
    expect(group.contains(hint)).toBe(false);
    // The hint's row is the bar's own item, next to the group (ADR 0198, ADR 0206 §2).
    const row = hint.parentElement as HTMLElement;
    expect(row.className).toBe("asof-foot");
    expect(row.parentElement).toBe(container.querySelector(".filter-bar"));
    expect(group.nextElementSibling).toBe(row);
  });

  it("the hint's row holds the hint only; no row without one (ADR 0218 §1)", () => {
    const { container, rerender } = render(
      <AsOfPicker
        value={null}
        onChange={vi.fn()}
        bounds={bounds}
        hint="Hint"
      />,
    );
    const row = container.querySelector(".asof-foot") as HTMLElement;
    expect(Array.from(row.children, (c) => c.textContent)).toEqual(["Hint"]);
    rerender(<AsOfPicker value={null} onChange={vi.fn()} bounds={bounds} />);
    expect(container.querySelector(".asof-foot")).toBeNull();
  });

  it("the text follows a value set from outside", () => {
    const { rerender } = render(
      <AsOfPicker value={null} onChange={vi.fn()} bounds={bounds} />,
    );
    const input = screen.getByTestId<HTMLInputElement>("asof-input");
    expect(input.value).toBe("29.02.2028");
    rerender(
      <AsOfPicker
        value={new Date(Date.UTC(2030, 5, 15))}
        onChange={vi.fn()}
        bounds={bounds}
      />,
    );
    expect(input.value).toBe("15.06.2030");
    rerender(<AsOfPicker value={null} onChange={vi.fn()} bounds={bounds} />);
    expect(input.value).toBe("29.02.2028");
  });

  // ADR 0180 §6 (#263 item 6, #265 item 6): committing the date already shown changes
  // nothing in the store; the text is reformatted.
  it("a re-typed shown day is reformatted on Enter and on blur, and stores nothing", async () => {
    const onChange = vi.fn();
    const shown = new Date(Date.UTC(2030, 5, 15));
    render(<AsOfPicker value={shown} onChange={onChange} bounds={bounds} />);
    const input = screen.getByTestId<HTMLInputElement>("asof-input");
    await userEvent.clear(input);
    await userEvent.type(input, "15.6.2030{Enter}");
    expect(input.value).toBe("15.06.2030");
    await userEvent.clear(input);
    await userEvent.type(input, "15.6.2030");
    await userEvent.tab();
    expect(input.value).toBe("15.06.2030");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("focus and blur at a future base date store no pick", async () => {
    const onChange = vi.fn();
    const future = asOfBounds(isoDate("2029-01-01"), 30);
    render(<AsOfPicker value={null} onChange={onChange} bounds={future} />);
    const input = screen.getByTestId<HTMLInputElement>("asof-input");
    expect(input.value).toBe("01.01.2029");
    await userEvent.click(input);
    await userEvent.tab();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("a typed day before the window that clamps onto the shown date stores nothing", async () => {
    const onChange = vi.fn();
    const future = asOfBounds(isoDate("2029-01-01"), 30);
    render(<AsOfPicker value={null} onChange={onChange} bounds={future} />);
    const input = screen.getByTestId<HTMLInputElement>("asof-input");
    await userEvent.clear(input);
    await userEvent.type(input, "01.01.2020{Enter}");
    expect(input.value).toBe("01.01.2029");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("renders no hint when none is given", () => {
    render(<AsOfPicker value={null} onChange={vi.fn()} bounds={bounds} />);
    expect(screen.queryByTestId("asof-hint")).toBeNull();
    expect(
      screen.getByTestId("asof-input").hasAttribute("aria-describedby"),
    ).toBe(false);
  });

  it("names its group and input, and presses the preset the value is on", () => {
    const presets = ["asof-today", "asof-1y", "asof-5y"];
    for (const [years, pressed] of [
      [null, "asof-today"],
      [1, "asof-1y"],
      [5, "asof-5y"],
      [2, null],
    ] as const) {
      const value = years === null ? null : addYears(todayUtc(), years);
      const { unmount } = render(
        <AsOfPicker value={value} onChange={vi.fn()} bounds={bounds} />,
      );
      expect(screen.getByRole("group", { name: en.common.asOfGroup })).toBe(
        screen.getByTestId("asof-picker"),
      );
      const input = screen.getByRole<HTMLInputElement>("textbox", {
        name: en.common.asOfLabel,
      });
      expect(input.value).toBe(fmtDate(value ?? todayUtc()));
      expect(presets.map((id) => screen.getByTestId(id).textContent)).toEqual([
        en.common.today,
        en.common.plusYears(1),
        en.common.plusYears(5),
      ]);
      expect(
        presets.map((id) =>
          screen.getByTestId(id).getAttribute("aria-pressed"),
        ),
        String(years),
      ).toEqual(presets.map((id) => String(id === pressed)));
      unmount();
    }
  });

  it("the presets pick today, then one and five years from today", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<AsOfPicker value={null} onChange={onChange} bounds={bounds} />);
    await user.click(screen.getByTestId("asof-1y"));
    await user.click(screen.getByTestId("asof-5y"));
    await user.click(screen.getByTestId("asof-today"));
    expect(onChange.mock.calls).toEqual([
      [addYears(todayUtc(), 1)],
      [addYears(todayUtc(), 5)],
      [null],
    ]);
  });
});
