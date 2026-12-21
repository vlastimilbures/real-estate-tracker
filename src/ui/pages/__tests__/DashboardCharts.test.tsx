// @vitest-environment jsdom
//
// The Dashboard's page order and its projection charts: the chart section, the
// equity-change chart's purchases and the value chart's reset markers. Each outer
// `describe` is the file the tests came from; the decision behind each is in its comment.
import {
  describe,
  it,
  expect,
  afterAll,
  beforeAll,
  beforeEach,
  vi,
} from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { edate, portfolioProjection } from "../../../engine";
import {
  assumptions,
  BASE_DATE,
  portfolio,
} from "../../../engine/__tests__/support/seed";
import { mixed } from "../../../engine/__tests__/support/mixed";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { useUiStore } from "../../../state/uiStore";
import { en } from "../../../i18n/en";
import { projectionSeries } from "../../model/projection";
import { toChartRows, toEquityChangeRows } from "../../model/chartData";
import { ProjectionCharts } from "../DashboardPanels";
import { Dashboard } from "../Dashboard";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { stubChartBox } from "../../../__tests__/support/dom";

// ADR 0202 (#376), amended by ADR 0218 (#420): the projection first. Six charts in one
// grid, two per row, under one heading with the lens; then Financing, the KPI list and
// the Data check.
describe("DashboardHierarchy", () => {
  const d = en.dashboard;
  const n = assumptions.horizonYears;

  beforeEach(() =>
    act(() => {
      usePortfolioStore.setState({
        sample: { active: false, dismissed: true },
      });
    }),
  );

  const h2s = () =>
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

  describe("Dashboard order (ADR 0218 §3)", () => {
    it("charts, Financing, the KPI list, then the Data check", () => {
      renderWithPortfolio(<Dashboard />);
      const order = [
        d.projectionTitle(n),
        d.financingTitle,
        d.kpiTitle,
        en.dataCheck.title,
      ];
      expect(h2s().filter((h) => order.includes(h!))).toEqual(order);
    });

    it("the page is the dense Dashboard layout (24 px between sections)", () => {
      renderWithPortfolio(<Dashboard />);
      expect(
        document.querySelector("main.page")?.classList.contains("dashboard"),
      ).toBe(true);
    });
  });

  describe("one chart section (ADR 0218 §2)", () => {
    const section = () =>
      screen
        .getByRole("heading", { level: 2, name: d.projectionTitle(n) })
        .closest<HTMLElement>("section")!;

    it("six charts in one grid, the value chart first, the lens named once", () => {
      renderWithPortfolio(<Dashboard />);
      const grid = section().querySelector<HTMLElement>(".chart-grid.pairs")!;
      const titles = Array.from(
        grid.querySelectorAll(":scope > .chart-card .chart-title"),
      ).map((e) => e.textContent);
      expect(titles).toEqual([
        d.chartValueVsDebtVsEquity,
        d.chartNetCashFlowByYear,
        d.chartEquityChange,
        d.chartNoiVsDebtService,
        d.chartRentGrossVsEffective,
        d.chartLoanToValue,
      ]);
      expect(within(section()).getAllByText(d.nominalKc)).toHaveLength(1);
      expect(document.querySelector(".chart-hero")).toBeNull();
    });

    it("every chart has the same plot height (220 px)", async () => {
      renderWithPortfolio(<Dashboard />);
      const cards = section().querySelectorAll<HTMLElement>(".chart-card");
      expect(cards).toHaveLength(6);
      for (const card of cards) {
        const title = card.querySelector(".chart-title")!.textContent!;
        await userEvent.click(
          within(card).getByRole("button", { name: en.charts.table }),
        );
        expect(
          within(card).getByRole("region", { name: title }).style.height,
        ).toBe("220px");
      }
    });

    it("names the real lens in the real lens", () => {
      act(() => useUiStore.setState({ mode: "real" }));
      renderWithPortfolio(<Dashboard />);
      expect(within(section()).getByText(d.realTerms)).toBeTruthy();
    });

    it("there is no second charts heading", () => {
      renderWithPortfolio(<Dashboard />);
      expect(h2s().filter((h) => /chart/i.test(h ?? ""))).toEqual([]);
      expect(document.querySelector(".section-head")).toBeNull();
    });
  });
});

// ADR 0165 (#126 item 2): the equity-change chart shows a "Purchases & construction" stack
// only when a purchase or a development draw (ADR 0170) falls inside the projection, so a
// portfolio owned at baseDate without one is unchanged.
describe("DashboardEquityChange", () => {
  function renderCharts(p: typeof portfolio) {
    const series = projectionSeries(
      portfolioProjection(p, assumptions),
      "nominal",
      assumptions,
    );
    render(
      <>
        <ProjectionCharts
          view={{
            mode: "nominal",
            rows: toChartRows(series),
            eqChange: toEquityChangeRows(series),
            horizonYears: assumptions.horizonYears,
          }}
        />
      </>,
    );
  }

  describe("Dashboard equity-change chart: purchases (ADR 0165)", () => {
    it("shows a Purchases series when a property is bought in the projection", () => {
      renderCharts(mixed);
      expect(
        screen.getAllByText("Purchases & construction").length,
      ).toBeGreaterThan(0);
      expect(screen.getAllByText("Appreciation").length).toBeGreaterThan(0);
    });

    it("the subtitle names what the bars split equity into", () => {
      renderCharts(portfolio);
      expect(
        screen.getByText(/— appreciation, purchases and debt$/),
      ).toBeTruthy();
    });

    it("shows it for a development flat owned at baseDate, whose draws add value (ADR 0170)", () => {
      const only = <T extends { propertyId: string }>(rows: T[]) =>
        rows.filter((r) => r.propertyId === "dev");
      renderCharts({
        properties: mixed.properties.filter((p) => p.id === "dev"),
        mortgages: only(mixed.mortgages),
        valuations: only(mixed.valuations),
        leases: only(mixed.leases),
        holdingCosts: [],
      });
      expect(
        screen.getAllByText("Purchases & construction").length,
      ).toBeGreaterThan(0);
    });

    it("has no Purchases series when every property is owned at baseDate", () => {
      renderCharts(portfolio);
      expect(screen.queryByText("Purchases & construction")).toBeNull();
      expect(screen.getAllByText("Appreciation").length).toBeGreaterThan(0);
    });
  });
});

// ADR 0210 §2 (#382): the Dashboard's value chart marks the fixation ends of the
// properties in its filter. Last in the file: its hooks stub the chart box and the
// observers for its own tests only.
describe("DashboardResetMarkers", () => {
  class NoObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }

  let restoreBox: () => void;
  beforeAll(() => {
    // Recharts needs a measured box to draw; jsdom has none.
    restoreBox = stubChartBox();
  });
  afterAll(() => {
    restoreBox();
    vi.unstubAllGlobals();
  });
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", NoObserver);
    // eslint-disable-next-line no-restricted-syntax -- restored with IntersectionObserver by unstubAllGlobals in afterAll
    vi.stubGlobal("ResizeObserver", NoObserver);
  });

  function renderWith(ids: string[], asOf: Date | null = null) {
    act(() => {
      usePortfolioStore.setState({
        portfolio,
        assumptions,
        status: { kind: "ready" },
      });
      useUiStore.setState({
        language: "en",
        route: "dashboard",
        mode: "nominal",
        asOf,
        dashboardPropertyIds: ids,
      });
    });
    return render(<Dashboard />);
  }

  const heroMarkers = (c: HTMLElement) =>
    c.querySelectorAll(".recharts-reference-line.reset-marker").length;

  describe("Dashboard reset markers follow the filter (ADR 0210 §2)", () => {
    it("the whole portfolio: 2029 and 2031", () => {
      const { container } = renderWith([]);
      expect(heroMarkers(container)).toBe(2);
      expect(container.textContent).toContain(en.charts.rateReset);
    });

    it("Byt Lipova alone: its one reset", () => {
      const { container } = renderWith(["lipova"]);
      expect(heroMarkers(container)).toBe(1);
    });
  });

  // ADR 0286: an as-of date after year 0 is marked on all six charts; today, on none.
  describe("the as-of year on every chart (ADR 0286)", () => {
    const asOfMarkers = (c: HTMLElement) =>
      [...c.querySelectorAll(".recharts-reference-line.asof-marker")].map(
        (m) => m.textContent,
      );

    it("+5 years: six lines labelled with that year", () => {
      const { container } = renderWith([], edate(BASE_DATE, 60));
      const year = String(BASE_DATE.getUTCFullYear() + 5);
      expect(asOfMarkers(container)).toEqual(Array(6).fill(year));
    });

    it("today: none", () => {
      const { container } = renderWith([]);
      expect(asOfMarkers(container)).toEqual([]);
    });
  });
});
