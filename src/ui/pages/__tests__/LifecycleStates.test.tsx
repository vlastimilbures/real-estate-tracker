// @vitest-environment jsdom
//
// #127 (ADR 0155): the pages over the `mixed` fixture's lifecycle states — every property
// deactivated, one deactivated, only a pending purchase active, no property at all. Real
// stores and the real engine; no page mocks.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Dashboard } from "../Dashboard";
import { Projections } from "../Projections";
import { Scenarios } from "../Scenarios";
import { PropertyDetail } from "../PropertyDetail";
import { Properties } from "../Properties";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { useUiStore } from "../../../state/uiStore";
import { getDict } from "../../../i18n";
import type { Portfolio, Scenario } from "../../../engine";
import { assumptions } from "../../../engine/__tests__/support/seed";
import { mixed } from "../../../engine/__tests__/support/mixed";
import { mixedCashOutside } from "../../../engine/__tests__/support/synthetic";
import {
  fmtCzk,
  fmtCzkM,
  fmtDate,
  fmtM,
  fmtPct,
  noBreak,
} from "../../../lib/format";
import { D } from "../../../lib/money";
import { isoDate } from "../../../engine";
import { portfolioSnapshot } from "../../../engine/__tests__/support/seams";
import { setClock } from "../../../__tests__/support/clock";

beforeEach(() => setClock("2026-10-01"));

/** The Dashboard's exact net worth: the strip shows M Kč, the exact amount is its
 *  tooltip (ADR 0200), here without the currency symbol. */
const exactNetWorth = () =>
  screen
    .getByTestId("kpi-networth")
    .querySelector("[title]")
    ?.getAttribute("title")
    ?.replace(/ Kč$/, "");

/** The M Kč figure the tile shows (the exact amount is read out after it). */
const shownNetWorth = () =>
  screen.getByTestId("kpi-networth").querySelector("[title]")?.firstChild
    ?.textContent;

const en = getDict("en");
const pd = en.propertyDetail;

/** `mixed` with only the listed properties active (all others deactivated). */
function activeOnly(...ids: string[]): Portfolio {
  return {
    ...mixed,
    properties: mixed.properties.map((p) => ({
      ...p,
      active: ids.includes(p.id),
    })),
  };
}
const allInactive = activeOnly();
const empty: Portfolio = {
  properties: [],
  mortgages: [],
  valuations: [],
  leases: [],
  holdingCosts: [],
};
const saved: Scenario = { id: "s1", name: "Rates up", overrides: {} };

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

function load(
  p: Portfolio,
  ui: Partial<ReturnType<typeof useUiStore.getState>>,
) {
  act(() => {
    usePortfolioStore.setState({
      portfolio: p,
      assumptions,
      status: { kind: "ready" },
      scenarios: [saved],
    });
    useUiStore.setState({
      language: "en",
      mode: "nominal",
      asOf: null,
      dashboardPropertyIds: [],
      ...ui,
    });
  });
}

beforeEach(() => vi.stubGlobal("IntersectionObserver", NoopObserver));
afterEach(() => vi.unstubAllGlobals());

describe("every property deactivated (#127 item 1)", () => {
  it("Dashboard says so and links to Properties, without the first-run advice", () => {
    load(allInactive, { route: "dashboard" });
    render(<Dashboard />);
    expect(screen.getByText(en.common.allInactiveTitle(6))).toBeTruthy();
    expect(
      screen.getByRole("button", { name: en.common.openProperties }),
    ).toBeTruthy();
    expect(screen.queryByText(en.common.noPortfolioTitle)).toBeNull();
    expect(screen.queryByText(en.sample.gettingStartedTitle)).toBeNull();
    expect(
      screen.queryByRole("button", { name: en.common.importCsv }),
    ).toBeNull();
  });

  it("Projections shows the notice instead of a table of zeros", () => {
    load(allInactive, { route: "projections" });
    render(<Projections />);
    expect(screen.getByText(en.common.allInactiveTitle(6))).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(
      screen.queryByRole("button", { name: en.xlsx.exportToExcel }),
    ).toBeNull();
  });

  it("Scenarios replaces only the comparison; saved scenarios stay editable", () => {
    load(allInactive, { route: "scenarios" });
    render(<Scenarios />);
    expect(screen.getByText(en.common.allInactiveTitle(6))).toBeTruthy();
    expect(screen.queryByText(en.scenarios.keyFiguresTitle)).toBeNull();
    expect(screen.getByText(saved.name)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: en.scenarios.addScenario }),
    ).toBeTruthy();
    // Nothing to switch between nominal and real.
    expect(
      screen.queryByRole("radiogroup", { name: en.shell.nominalOrReal }),
    ).toBeNull();
  });
});

describe("no property at all (#127 item 1, the same selector)", () => {
  it("Projections shows the empty-portfolio notice", () => {
    load(empty, { route: "projections" });
    render(<Projections />);
    expect(screen.getByText(en.common.noPortfolioTitle)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("Scenarios shows the empty-portfolio notice in the comparison slot", () => {
    load(empty, { route: "scenarios" });
    render(<Scenarios />);
    expect(screen.getByText(en.common.noPortfolioTitle)).toBeTruthy();
    expect(screen.queryByText(en.scenarios.keyFiguresTitle)).toBeNull();
    expect(screen.getByText(saved.name)).toBeTruthy();
  });
});

describe("one property deactivated (mixed as is)", () => {
  it("Properties marks it Inactive", () => {
    load(mixed, { route: "properties" });
    render(<Properties />);
    const row = screen.getByText("Sold flat").closest("tr")!;
    expect(within(row).getByText(en.properties.badgeInactive)).toBeTruthy();
  });

  it("Projections offers only the active properties", () => {
    load(mixed, { route: "projections" });
    const { container } = render(<Projections />);
    // Six choices: past five, the selector is a closed dropdown; open it.
    fireEvent.click(container.querySelector('[aria-haspopup="listbox"]')!);
    const names = screen.getAllByRole("option").map((o) => o.textContent);
    expect(names).toContain("Dev unit");
    expect(names).toContain("Future buy");
    expect(names).not.toContain("Sold flat");
  });

  it("its detail page raises no loan nudge and says what the figures are (#127 item 2)", () => {
    load(mixed, { route: "property", selectedPropertyId: "inactive" });
    render(<PropertyDetail />);
    expect(screen.getByText(pd.inactiveNote)).toBeTruthy();
    expect(screen.getByText(pd.inactivePreviewNote)).toBeTruthy();
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    const nav = screen.getByRole("navigation", { name: pd.sectionNavLabel });
    expect(
      within(nav).queryByRole("link", { name: en.dataCheck.title }),
    ).toBeNull();
    expect(screen.queryByText(en.dataCheck.title)).toBeNull();
  });

  it("an active property's detail page keeps its Data check", () => {
    load(mixed, { route: "property", selectedPropertyId: "dev" });
    render(<PropertyDetail />);
    const nav = screen.getByRole("navigation", { name: pd.sectionNavLabel });
    expect(
      within(nav).getByRole("link", { name: en.dataCheck.title }),
    ).toBeTruthy();
    expect(screen.queryByText(pd.inactivePreviewNote)).toBeNull();
  });
});

describe("Dashboard filter (#127 item 3)", () => {
  it("a filter left with one active property is no filter", () => {
    load(activeOnly("dev"), {
      route: "dashboard",
      dashboardPropertyIds: ["dev", "inactive"],
    });
    render(<Dashboard />);
    expect(screen.getByText(en.dashboard.subtitleDefault)).toBeTruthy();
    expect(screen.queryByText(en.dashboard.subFilter(1, 1))).toBeNull();
  });

  it("a filter that keeps every active property is no filter", () => {
    const ids = mixed.properties
      .filter((p) => p.active !== false)
      .map((p) => p.id);
    load(mixed, { route: "dashboard", dashboardPropertyIds: ids });
    render(<Dashboard />);
    expect(screen.getByText(en.dashboard.subtitleDefault)).toBeTruthy();
  });

  // ADR 0180 §7 (#276 item 3): the pruned filter is written back, so it cannot come back.
  it("a filter left with one active property is cleared, so a reactivated one finds All", () => {
    load(activeOnly("dev"), {
      route: "dashboard",
      dashboardPropertyIds: ["dev", "inactive"],
    });
    const { unmount } = render(<Dashboard />);
    expect(useUiStore.getState().dashboardPropertyIds).toEqual([]);
    unmount();
    act(() =>
      usePortfolioStore.setState({ portfolio: activeOnly("dev", "future") }),
    );
    render(<Dashboard />);
    expect(screen.getByText(en.dashboard.subtitleDefault)).toBeTruthy();
  });

  it("a filter that loses a deactivated property keeps the rest", () => {
    load(mixed, {
      route: "dashboard",
      dashboardPropertyIds: ["dev", "inactive"],
    });
    render(<Dashboard />);
    expect(useUiStore.getState().dashboardPropertyIds).toEqual(["dev"]);
  });

  it("a real subset still reads n of N", () => {
    load(mixed, { route: "dashboard", dashboardPropertyIds: ["dev"] });
    render(<Dashboard />);
    expect(screen.getByText(en.dashboard.subFilter(1, 5))).toBeTruthy();
  });
});

describe("only a pending purchase active", () => {
  it("Dashboard shows the portfolio, not an empty state", () => {
    load(activeOnly("future"), { route: "dashboard" });
    render(<Dashboard />);
    expect(screen.queryByText(en.common.noPortfolioTitle)).toBeNull();
    expect(screen.getByText(en.dashboard.subtitleDefault)).toBeTruthy();
  });

  it("Dashboard totals are today's: nothing owned yet (ADR 0156 leaves them)", () => {
    load(activeOnly("future"), { route: "dashboard" });
    render(<Dashboard />);
    expect(exactNetWorth()).toBe(fmtCzk(D(0), { suffix: false }));
    expect(shownNetWorth()).toBe(fmtCzkM(D(0)));
    const ltv = tile(en.dashboard.portfolioLtv);
    expect(ltv.textContent).toContain(fmtPct(D(0), 1));
    expect(ltv.textContent).toContain(en.dashboard.badgeConservative);
  });
});

// ADR 0165 (#126 (d)): the future buy's loan drawn before baseDate is owed today.
describe("a pending purchase whose loan is already drawn (ADR 0165)", () => {
  const owing = (() => {
    // At today (the mocked 01.10.2026), the date the pages read.
    const today = isoDate("2026-10-01");
    const snap = portfolioSnapshot(mixedCashOutside, assumptions, today);
    return snap.perProperty.find((s) => s.propertyId === "future")!.debt;
  })();

  it("Properties shows its debt, the other figures stay empty", () => {
    load(mixedCashOutside, { route: "properties" });
    render(<Properties />);
    const row = screen.getByText("Future buy").closest("tr")!;
    const figures = Array.from(row.querySelectorAll("td")).slice(1, -1);
    // LTV, net cash flow, DSCR, value, debt, equity, NOI: only debt is a figure.
    const empty = "—" + en.properties.notOwnedCell;
    expect(figures.map((c) => c.textContent)).toEqual([
      empty,
      empty,
      empty,
      empty,
      fmtCzk(owing, { suffix: false }),
      empty,
      empty,
    ]);
  });

  it("Dashboard with only it active: net worth is minus that debt", () => {
    const only: Portfolio = {
      ...mixedCashOutside,
      properties: mixedCashOutside.properties.map((p) => ({
        ...p,
        active: p.id === "future",
      })),
    };
    load(only, { route: "dashboard" });
    render(<Dashboard />);
    expect(exactNetWorth()).toBe(fmtCzk(owing.negated(), { suffix: false }));
    expect(shownNetWorth()).toBe(fmtCzkM(owing.negated()));
  });
});

/** The KPI tile whose label is `label` (the label may also head a table column). */
function tile(label: string): HTMLElement {
  const tiles = screen
    .getAllByText(label)
    .map((e) => e.closest<HTMLElement>(".tile"))
    .filter((e) => e !== null);
  expect(tiles).toHaveLength(1);
  return tiles[0]!;
}
const hasTile = (label: string) =>
  screen.queryAllByText(label).some((e) => e.closest(".tile") !== null);

describe("a pending purchase (#126 item 1, ADR 0156)", () => {
  const future = mixed.properties.find((p) => p.id === "future")!;
  const purchase = fmtDate(future.purchaseDate);
  const loan = mixed.mortgages.find((m) => m.propertyId === "future")!;

  it("Properties shows its purchase date and no figures", () => {
    load(mixed, { route: "properties" });
    render(<Properties />);
    const row = screen.getByText("Future buy").closest("tr")!;
    // The badge leads the line under the name, with the purchase date, so the name
    // column stays narrow (ADR 0205 §6).
    const sub = within(row)
      .getByText(en.properties.badgePending)
      .closest(".cell-sub");
    expect(sub).not.toBeNull();
    expect(
      within(sub as HTMLElement).getByText(
        en.properties.pendingPurchaseOn(purchase),
      ),
    ).toBeTruthy();
    expect(within(row).queryByText(en.dashboard.badgeConservative)).toBeNull();
    // Every figure column (LTV, net cash flow, DSCR, value, debt, equity, NOI) shows "—"
    // and tells a screen reader why (ADR 0189).
    const figures = Array.from(row.querySelectorAll("td")).slice(1, -1);
    expect(figures).toHaveLength(7);
    for (const c of figures) {
      expect(c.querySelector('[aria-hidden="true"]')?.textContent).toBe("—");
      expect(c.querySelector(".sr-only")?.textContent).toBe(
        en.properties.notOwnedCell,
      );
    }
  });

  it("an owned row keeps its figures", () => {
    load(mixed, { route: "properties" });
    render(<Properties />);
    const row = screen.getByText("Dev unit").closest("tr")!;
    expect(within(row).queryByText(en.properties.badgePending)).toBeNull();
    // Value, debt, equity and NOI are figures, not "—".
    const figures = Array.from(row.querySelectorAll("td")).slice(4, -1);
    expect(figures).toHaveLength(4);
    for (const c of figures) expect(c.textContent).toMatch(/\d/);
  });

  it("its detail page says it is not owned yet instead of the tiles", () => {
    load(mixed, { route: "property", selectedPropertyId: "future" });
    render(<PropertyDetail />);
    const panel = screen
      .getByText(pd.notOwnedTitle)
      .closest<HTMLElement>(".panel")!;
    expect(panel.textContent).toContain(purchase);
    // Date and a link only: the price and loan are in the Acquisition section (ADR 0189).
    expect(panel.textContent).not.toContain(fmtCzk(future.purchasePrice));
    expect(panel.textContent).not.toContain(fmtCzk(loan.initialPrincipal));
    const fundingLink = within(panel).getByRole("button", {
      name: pd.notOwnedFundingLink,
    });
    // The always-underlined text button (ADR 0266).
    expect(fundingLink.className).toBe("link-button underlined");
    fireEvent.click(fundingLink);
    expect(document.activeElement?.textContent).toBe(pd.acqTitle);
    expect(hasTile(pd.marketValue)).toBe(false);
    expect(screen.queryByText(en.dashboard.badgeConservative)).toBeNull();
    // The projection charts stay: they show the years before the purchase as zero.
    expect(screen.getByText(pd.chartValueVsDebtVsEquity)).toBeTruthy();
    // The Data check stays, reduced to the own-cash finding (dataCheck.ts).
    const findings = document.querySelectorAll(".dc-row");
    expect(findings).toHaveLength(1);
    expect(findings[0]!.textContent).toContain(
      en.dataCheck.fundingUnknownFuture,
    );
  });

  // ADR 0205 §6: Inactive stays on the name's line; Pending leads the date's line.
  it("an inactive pending row keeps Inactive on the name's line, Pending with the date under it", () => {
    const off: Portfolio = {
      ...mixed,
      properties: mixed.properties.map((p) =>
        p.id === "future" ? { ...p, active: false } : p,
      ),
    };
    load(off, { route: "properties" });
    render(<Properties />);
    const cell = screen.getByText("Future buy").closest("td")!;
    const inactive = within(cell).getByText(en.properties.badgeInactive);
    expect(inactive.closest(".cell-sub")).toBeNull();
    expect(cell.lastElementChild?.classList.contains("cell-sub")).toBe(true);
    expect(cell.lastElementChild?.textContent).toBe(
      `${en.properties.badgePending} ${en.properties.pendingPurchaseOn(purchase)}`,
    );
  });

  it("a projection year that ends before the purchase keeps the panel, after the date too", () => {
    // Bought 01.08.2028; 01.11.2028 rounds to year 2, which ends 07.06.2028 (ADR 0150).
    const later: Portfolio = {
      ...mixed,
      properties: mixed.properties.map((p) =>
        p.id === "future" ? { ...p, purchaseDate: isoDate("2028-08-01") } : p,
      ),
    };
    load(later, {
      route: "property",
      selectedPropertyId: "future",
      asOf: new Date(Date.UTC(2028, 10, 1)),
    });
    render(<PropertyDetail />);
    expect(screen.getByText(pd.notOwnedTitle)).toBeTruthy();
    expect(document.body.textContent).toContain(
      pd.pendingPurchase("01.08.2028"),
    );
  });

  it("a projection year still before the purchase keeps the panel", () => {
    load(mixed, {
      route: "property",
      selectedPropertyId: "future",
      asOf: new Date(Date.UTC(2027, 5, 7)),
    });
    render(<PropertyDetail />);
    expect(screen.getByText(pd.notOwnedTitle)).toBeTruthy();
  });

  it("a projection year that holds the purchase shows the tiles, as the subtitle says", () => {
    // 01.02.2028 rounds to year 2 (to 07.06.2028), which holds 15.03.2028 (ADR 0150).
    load(mixed, {
      route: "property",
      selectedPropertyId: "future",
      asOf: new Date(Date.UTC(2028, 1, 1)),
    });
    render(<PropertyDetail />);
    expect(screen.queryByText(pd.notOwnedTitle)).toBeNull();
    expect(hasTile(pd.marketValue)).toBe(true);
    expect(document.body.textContent).toContain(pd.purchased(purchase));
  });
});

describe("other lifecycle states keep their tiles (#276 item 1)", () => {
  it("a developing property's detail page shows its tiles", () => {
    load(mixed, { route: "property", selectedPropertyId: "dev" });
    render(<PropertyDetail />);
    expect(hasTile(pd.marketValue)).toBe(true);
    expect(screen.queryByText(pd.notOwnedTitle)).toBeNull();
  });

  it("a debt-free property: hero shows no debt, LTV 0 % Conservative, no DSCR", () => {
    const debtFree: Portfolio = {
      ...activeOnly("javorova"),
      mortgages: mixed.mortgages.filter((m) => m.propertyId !== "javorova"),
    };
    load(debtFree, { route: "dashboard" });
    render(<Dashboard />);
    // The as-of net worth (the horizon group has a Net worth cell too, ADR 0222).
    const hero = screen
      .getByTestId("kpi-networth")
      .closest<HTMLElement>(".tile")!;
    expect(exactNetWorth()).not.toBe(fmtCzk(D(0), { suffix: false }));
    expect(shownNetWorth()).not.toBe(fmtCzkM(D(0)));
    // The foot reads the value as assets and a zero debt, at today (the mocked 01.10.2026).
    const snap = portfolioSnapshot(
      debtFree,
      assumptions,
      isoDate("2026-10-01"),
    );
    expect(hero.querySelector(".foot")!.textContent).toBe(
      en.dashboard.stripAssetsDebt(
        noBreak(fmtM(snap.totalReportedValue)),
        noBreak(fmtCzkM(D(0))),
      ),
    );
    const ltv = tile(en.dashboard.portfolioLtv);
    expect(ltv.textContent).toContain(fmtPct(D(0), 1));
    expect(ltv.textContent).toContain(en.dashboard.badgeConservative);
    expect(tile(en.dashboard.portfolioDscr).textContent).toContain("—");
  });
});
