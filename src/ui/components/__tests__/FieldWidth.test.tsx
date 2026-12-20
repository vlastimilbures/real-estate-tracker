// @vitest-environment jsdom
//
// ADR 0281 item 4: a numeric control is capped by its field's kind (money 220 px; percent,
// whole numbers and size 160 px; date 180 px). The caps key on the field's `data-width`;
// a text field has none and keeps the full column.
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RecordForm } from "../forms";
import { PropertyFormModal } from "../PropertyFormModal";
import { ScenarioForm } from "../../pages/ScenarioForm";
import { LoanEventRows } from "../../pages/mortgage/LoanEventRows";
import { BLANK_ROW } from "../../model/loanEventRows";
import { getDict } from "../../../i18n";
import { assumptions } from "../../../engine/__tests__/support/seed";
import type { FieldSpec } from "../../model/formParse";

const en = getDict("en");

/** The `data-width` of the field that holds the control named `name`. */
const widthOf = (name: string) =>
  screen
    .getByRole("textbox", {
      name: (accessible) => accessible.startsWith(name),
    })
    .closest(".field")
    ?.getAttribute("data-width") ?? null;

describe("numeric fields carry their width cap (ADR 0281 item 4)", () => {
  it("in a record form: money, percent, whole number and date", () => {
    const specs: FieldSpec[] = [
      { name: "amount", label: "Amount", kind: "money" },
      { name: "rate", label: "Rate", kind: "pct" },
      { name: "years", label: "Years", kind: "int" },
      { name: "start", label: "Start", kind: "date" },
    ];
    render(
      <RecordForm
        specs={specs}
        initial={{}}
        submitLabel="Save"
        onSubmit={async () => undefined}
      />,
    );
    expect(widthOf("Amount")).toBe("money");
    expect(widthOf("Rate")).toBe("short");
    expect(widthOf("Years")).toBe("short");
    expect(widthOf("Start")).toBe("date");
  });

  it("in the property dialog: text fields keep the full width", () => {
    render(<PropertyFormModal mode="add" onClose={() => undefined} />);
    const p = en.propertyForm;
    expect(widthOf(p.name)).toBeNull();
    expect(widthOf(p.address)).toBeNull();
    expect(widthOf(p.size)).toBe("short");
    expect(widthOf(p.purchaseDate)).toBe("date");
    expect(widthOf(p.purchasePrice)).toBe("money");
    expect(widthOf(p.appreciationOverride)).toBe("short");
  });

  it("in the scenario form: the name is text, the levels are percentages", () => {
    render(
      <ScenarioForm
        assumptions={assumptions}
        scenario={null}
        onSubmit={() => undefined}
        onCancel={() => undefined}
      />,
    );
    const s = en.scenarios;
    expect(widthOf(s.name)).toBeNull();
    expect(widthOf(s.fieldInflationShock)).toBe("short");
    expect(widthOf(s.fieldRateShock)).toBe("short");
    expect(widthOf(s.fieldValueCrash)).toBe("short");
    expect(widthOf(s.atYear)).toBe("short");
  });
});

// ADR 0281 item 7: a loan event row's choice (the recast's Change, the prepayment's
// Effect) is as wide as its longest option, so "New maturity date" is never cut at the
// minimum window; its number and date cells share the rest.
describe("a loan event row's select fits its longest option (ADR 0281 item 7)", () => {
  const selectWidth = (name: string) =>
    screen
      .getByRole("combobox", { name })
      .closest(".field")
      ?.getAttribute("data-width") ?? null;

  it("in a recast row: the Change select fits, the date and value do not", () => {
    render(
      <LoanEventRows
        kind="recasts"
        name="recasts"
        label="Recasts"
        rows={[BLANK_ROW.recasts]}
        errors={{}}
        onChange={() => undefined}
      />,
    );
    const d = en.propertyDetail;
    expect(selectWidth(d.eventMode)).toBe("fit");
    expect(widthOf(d.eventDate)).toBeNull();
  });

  it("in a prepayment row: the Effect select fits", () => {
    render(
      <LoanEventRows
        kind="prepayments"
        name="prepayments"
        label="Prepayments"
        rows={[BLANK_ROW.prepayments]}
        errors={{}}
        onChange={() => undefined}
      />,
    );
    const d = en.propertyDetail;
    expect(selectWidth(d.eventEffect)).toBe("fit");
    expect(widthOf(d.eventAmount)).toBeNull();
  });
});
