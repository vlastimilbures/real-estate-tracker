// @vitest-environment jsdom
//
// ADR 0282 §3: Property detail's three stock figures (Market value, Debt, Equity) carry a
// muted "Kč" in the place and style of Net cash flow's "/mo"; the figure stays in full
// crowns.
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { propertySnapshot } from "../../../engine";
import { assumptions, portfolio } from "../../../engine/__tests__/support/seed";
import { en } from "../../../i18n/en";
import { fmtCzk } from "../../../lib/format";
import { PropertySnapshotTiles } from "../propertyDetail/PropertySnapshotTiles";

const pd = en.propertyDetail;
const s = propertySnapshot(portfolio.properties[0]!, portfolio, assumptions);

function value(label: string): HTMLElement {
  const tile = [
    ...document.querySelectorAll<HTMLElement>(".kpi-band .tile"),
  ].find((e) => e.querySelector(".label")?.textContent === label);
  if (!tile) throw new Error(`no ${label} tile`);
  return tile.querySelector<HTMLElement>(":scope > .value")!;
}

describe("Property detail band: the stock figures' unit (ADR 0282 §3)", () => {
  it.each([
    [pd.marketValue, s.reportedValue],
    [pd.debt, s.debt],
    [pd.equity, s.equity],
  ])("%s: the full amount, then a muted Kč", (label, amount) => {
    render(
      <PropertySnapshotTiles
        s={s}
        chartRows={[]}
        modeWord="nominal"
        basis={{ kind: "today" }}
      />,
    );
    const v = value(label);
    const unit = v.querySelector(":scope > .unit");
    expect(unit?.textContent?.trim()).toBe("Kč");
    expect(v.lastElementChild).toBe(unit);
    // Read as one amount with its unit; the figure itself is in whole crowns.
    expect(v.textContent?.replace(/\s/g, " ")).toBe(
      fmtCzk(amount).replace(/\s/g, " "),
    );
  });
});
