// @vitest-environment jsdom
//
// What the Dashboard hands the store: the filter write-back (ADR 0180 §7), the review
// pill's look and what it opens (ADR 0218 §1, ADR 0268), and the Financing panel's
// property links (UX-022).
import { describe, it, expect, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { edate, type Portfolio } from "../../../engine";
import {
  BASE_DATE,
  assumptions,
  portfolio,
} from "../../../engine/__tests__/support/seed";
import { mixed } from "../../../engine/__tests__/support/mixed";
import { en } from "../../../i18n/en";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { useUiStore } from "../../../state/uiStore";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { Dashboard } from "../Dashboard";

const d = en.dashboard;
const fiveYears = edate(BASE_DATE, 60);
const withDubovaInactive: Portfolio = {
  ...portfolio,
  properties: portfolio.properties.map((p) =>
    p.id === "dubova" ? { ...p, active: false } : p,
  ),
};

/** Record the filter writes, calling through to the store. */
function spyFilter() {
  const real = useUiStore.getState().setDashboardPropertyIds;
  const spy = vi.fn(real);
  act(() => useUiStore.setState({ setDashboardPropertyIds: spy }));
  return spy;
}

function showDashboard(p: Portfolio, ids: string[]) {
  act(() => useUiStore.setState({ dashboardPropertyIds: ids }));
  const spy = spyFilter();
  renderWithPortfolio(<Dashboard />, { portfolio: p, route: "dashboard" });
  return spy;
}

const subtitle = () => document.querySelector(".page-sub")?.textContent;
const pill = () => document.querySelector(".title-pill");

describe("Dashboard filter write-back (ADR 0180 §7)", () => {
  it("writes nothing with no filter or a filter of active properties", () => {
    expect(showDashboard(portfolio, []).mock.calls).toEqual([]);
  });

  it("writes nothing for a hand-picked filter", () => {
    expect(showDashboard(portfolio, ["lipova"]).mock.calls).toEqual([]);
    expect(useUiStore.getState().dashboardPropertyIds).toEqual(["lipova"]);
  });

  it("writes the kept ids once when a filtered property is deactivated", () => {
    const spy = showDashboard(withDubovaInactive, ["lipova", "dubova"]);
    expect(spy.mock.calls).toEqual([[["lipova"]]]);
    expect(useUiStore.getState().dashboardPropertyIds).toEqual(["lipova"]);
    expect(subtitle()).toBe(d.subFilter(1, 2));
  });

  it("writes no filter when the kept ids are every active property, or none", () => {
    expect(
      showDashboard(withDubovaInactive, ["lipova", "javorova", "dubova"]).mock
        .calls,
    ).toEqual([[[]]]);
  });

  it("writes nothing before the portfolio loads, then the kept ids once", () => {
    act(() =>
      useUiStore.setState({ dashboardPropertyIds: ["lipova", "gone"] }),
    );
    const spy = spyFilter();
    render(<Dashboard />);
    expect(spy.mock.calls).toEqual([]);
    act(() =>
      usePortfolioStore.setState({
        portfolio,
        assumptions,
        status: { kind: "ready" },
      }),
    );
    expect(spy.mock.calls).toEqual([[["lipova"]]]);
  });
});

describe("the review pill (ADR 0218 §1)", () => {
  it("Dashboard: counts the findings and opens the Data check", () => {
    act(() => useUiStore.setState({ asOf: fiveYears, dataCheckOpen: false }));
    showDashboard(portfolio, []);
    expect(pill()?.getAttribute("aria-label")).toBe(en.dataCheck.reviewPill(6));
    // The one look for findings to review, as the Data check's count (ADR 0268).
    expect(pill()?.className).toBe("chip warn title-pill");
    act(() => fireEvent.click(pill()!));
    expect(useUiStore.getState().dataCheckOpen).toBe(true);
  });
});

describe("property links", () => {
  it("Financing: a name opens the property", () => {
    const open = vi.fn();
    act(() => useUiStore.setState({ openProperty: open }));
    showDashboard(mixed, []);
    const link = document.querySelector(".fx-name .link-button")!;
    expect(link.getAttribute("title")).toBe("Byt Lipova");
    act(() => fireEvent.click(link));
    expect(open.mock.calls).toEqual([["lipova"]]);
  });
});
