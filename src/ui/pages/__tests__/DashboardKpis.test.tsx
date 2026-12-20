// @vitest-environment jsdom
//
// The Dashboard's key figures: the KPI band and the KPI list by as-of date, lens and
// horizon, the levered IRR and Cash invested. Each outer `describe` is the file the tests
// came from; the decision behind each is in its comment.
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import {
  addYears,
  money,
  portfolioProjection,
  type IsoDate,
  type Portfolio,
} from "../../../engine";
import {
  portfolioKpis,
  portfolioSnapshot,
} from "../../../engine/__tests__/support/seams";
import { assumptions, portfolio } from "../../../engine/__tests__/support/seed";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { useUiStore } from "../../../state/uiStore";
import { en } from "../../../i18n/en";
import { D } from "../../../lib/money";
import { fmtCzk, fmtMultiple } from "../../../lib/format";
import { projectionSeries } from "../../model/projection";
import { asOfView, horizonEndYear, tilesForAsOf } from "../../model/dashboard";
import { lensKpis } from "../../model/lensKpis";
import type { Mode } from "../../model/lens";
import type { LeveredIrr } from "../../model/irr";
import { KpiStrip, KpiListPanel, ProjectionCharts } from "../DashboardPanels";
import { Dashboard } from "../Dashboard";
import { renderWithPortfolio } from "../../../__tests__/support/world";
import { kpiListView, stripView } from "./dashboardViewSupport";
import { rowLabel } from "./kpiStripSupport";

const s = portfolioSnapshot(portfolio, assumptions);
const kpis = portfolioKpis(portfolio, assumptions);

// ADR 0088 (#13): at a future as-of date no Dashboard tile or hint says "today" or
// "current", and the horizon tile names its end year whatever the as-of date.
describe("DashboardAsOf", () => {
  const series = projectionSeries(
    portfolioProjection(portfolio, assumptions),
    "nominal",
    assumptions,
  );
  const base = assumptions.baseDate;

  function renderAt(asOf: IsoDate, isToday: boolean) {
    const snapshot = portfolioSnapshot(portfolio, assumptions, asOf);
    const basis = asOfView({ baseDate: base, asOf }, isToday);
    const s = tilesForAsOf(snapshot, series, basis, "nominal", assumptions);
    return render(
      <KpiStrip
        view={stripView({
          s,
          basis,
          mode: "nominal",
          isToday,
          horizon: kpis.netWorthNominal,
          horizonYears: assumptions.horizonYears,
          horizonEndYear: horizonEndYear(series),
          netWorthMultiple: kpis.netWorthMultiple,
          modeWord: en.common.nominalLower,
          irr: { rate: null, reason: "NO_ROOT" },
        })}
      />,
    );
  }

  describe("Dashboard as-of labels (ADR 0088, 0200)", () => {
    const endYear = horizonEndYear(series);
    // The horizon group's caption names the last projection year (ADR 0222 §2).
    const horizonLabel = en.dashboard.bandHorizonCaption(
      endYear,
      assumptions.horizonYears,
      en.common.nominalLower,
    );
    // A caption starts with a capital (ADR 0222 §2).
    const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

    it("+5y: no tile says today or current; the strip names projection year Y5", () => {
      const { container } = renderAt(addYears(base, 5), false);
      expect(container.textContent).not.toMatch(/today|current/i);
      expect(container.textContent).toContain(
        cap(en.dashboard.basisProjection(`Y5 · ${base.getUTCFullYear() + 5}`)),
      );
      expect(screen.getByText(horizonLabel)).toBeTruthy();
    });

    it("today: current wording", () => {
      const { container } = renderAt(base, true);
      expect(container.textContent).toContain(cap(en.dashboard.basisCurrent));
      expect(screen.getByText(horizonLabel)).toBeTruthy();
    });

    it("the horizon label names the last projection year", () => {
      expect(endYear).toBe(base.getUTCFullYear() + assumptions.horizonYears);
    });
  });
});

// "Today" is read in three places: the page's as-of (useAsOf), the as-of picker and the
// engine call's fallback. This pins what the Dashboard does today, left open at Today
// over midnight: the next render moves the page and the picker to the new day, with no
// focus change or other event. A single store-held "today" refreshed on focus would change
// this, so it is listed for the owner rather than made here.
describe("DashboardTodayOverMidnight", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
  });
  afterEach(() => vi.useRealTimers());

  const hint = (day: string) => en.dashboard.monthlyHint(day);

  describe("the Dashboard at Today over midnight", () => {
    it("the page and the picker read the same day, before and after midnight", () => {
      vi.setSystemTime(new Date(2026, 9, 2, 23, 59));
      const { container, rerender } = renderWithPortfolio(<Dashboard />, {
        route: "dashboard",
        asOf: null,
      });
      const input = screen.getByTestId<HTMLInputElement>("asof-input");
      expect(input.value).toBe("02.10.2026");
      expect(container.innerHTML).toContain(hint("02.10.2026"));

      vi.setSystemTime(new Date(2026, 9, 3, 0, 1));
      rerender(<Dashboard />);
      expect(input.value).toBe("03.10.2026");
      expect(container.innerHTML).toContain(hint("03.10.2026"));
      expect(container.innerHTML).not.toContain(hint("02.10.2026"));
    });
  });
});

// ADR 0084 (#12): the Dashboard's horizon-dependent labels name the configured projection
// horizon instead of a hardcoded 30 years.
describe("DashboardHorizonLabels", () => {
  const a25 = { ...assumptions, horizonYears: 25 };
  const s = portfolioSnapshot(portfolio, a25);
  const kpis = portfolioKpis(portfolio, a25);

  describe("Dashboard horizon labels (ADR 0084)", () => {
    it("label the trajectory and KPI rows with a 25-year horizon", () => {
      const { container } = render(
        <>
          <>
            <ProjectionCharts
              view={{
                mode: "nominal",
                rows: [],
                eqChange: [],
                horizonYears: a25.horizonYears,
              }}
            />
          </>
          <KpiListPanel
            view={kpiListView({
              s,
              basis: { kind: "today" },
              kpis,
              mode: "nominal",
              horizonYears: a25.horizonYears,
              cashInvested: null,
            })}
          />
        </>,
      );
      expect(screen.getByText("25-year projection")).toBeTruthy();
      expect(
        screen.getByText(rowLabel("Cumulative cash to owner (Yrs 1–25)")),
      ).toBeTruthy();
      expect(
        screen.getByText(rowLabel("Σ principal repaid (Yrs 1–25)")),
      ).toBeTruthy();
      expect(container.textContent).not.toMatch(/30-year|1–30/);
    });
  });
});

// ADR 0087 (#11): every Dashboard KPI row follows the lens or says it is nominal; the hero
// foot shows the lens-matched multiple "from projection start".
describe("DashboardRealLens", () => {
  const N = assumptions.horizonYears;

  function renderPanels(mode: Mode) {
    const real = mode === "real";
    return render(
      <>
        <KpiStrip
          view={stripView({
            s,
            basis: { kind: "today" },
            mode,
            isToday: true,
            horizon: real ? kpis.netWorthReal : kpis.netWorthNominal,
            horizonYears: N,
            horizonEndYear: 2056,
            netWorthMultiple: lensKpis(kpis, mode).netWorthMultiple,
            modeWord: real ? en.common.realLower : en.common.nominalLower,
            irr: { rate: null, reason: "NO_ROOT" },
          })}
        />
        <KpiListPanel
          view={kpiListView({
            s,
            basis: { kind: "today" },
            kpis,
            mode,
            horizonYears: N,
            cashInvested: null,
          })}
        />
      </>,
    );
  }

  describe("Dashboard KPIs by lens (ADR 0087)", () => {
    it("real: multiple and cumulative CF are real, principal repaid says nominal", () => {
      const { container } = renderPanels("real");
      const real = fmtMultiple(kpis.netWorthMultipleReal!);
      const nominal = fmtMultiple(kpis.netWorthMultiple!);
      expect(screen.getByText(en.dashboard.bandMultiple(real))).toBeTruthy();
      // The horizon group is named by its caption, which carries the lens (ADR 0222).
      expect(
        screen.getByRole("group", {
          name: new RegExp(`· ${N}-yr horizon · real$`),
        }),
      ).toBeTruthy();
      expect(container.textContent).not.toContain(nominal);
      expect(screen.getByText(en.dashboard.kpiHintReal)).toBeTruthy();
      expect(
        screen.getByText(
          rowLabel(en.dashboard.kpiSumPrincipalRepaidNominal(N)),
        ),
      ).toBeTruthy();
      expect(
        screen.queryByText(rowLabel(en.dashboard.kpiSumPrincipalRepaid(N))),
      ).toBeNull();
    });

    it("nominal: nominal multiple, plain principal label", () => {
      renderPanels("nominal");
      const nominal = fmtMultiple(kpis.netWorthMultiple!);
      expect(screen.getByText(en.dashboard.bandMultiple(nominal))).toBeTruthy();
      expect(
        screen.getByRole("group", {
          name: new RegExp(`· ${N}-yr horizon · nominal$`),
        }),
      ).toBeTruthy();
      expect(screen.getByText(en.dashboard.kpiHintNominal)).toBeTruthy();
      expect(
        screen.getByText(rowLabel(en.dashboard.kpiSumPrincipalRepaid(N))),
      ).toBeTruthy();
    });

    it("the cumulative CF row shows the lens value", () => {
      const real = renderPanels("real").container.textContent ?? "";
      const nominal = renderPanels("nominal").container.textContent ?? "";
      expect(real).not.toBe(nominal);
    });
  });
});

// UX-079 (DR-158, ADR 0079): the Dashboard's IRR tile and KPI list show "n/a" and the
// reason when the levered IRR has no value, and the rate when it has one.
describe("DashboardIrr", () => {
  const notUnique: LeveredIrr = { rate: null, reason: "NOT_UNIQUE" };

  function renderPanels(irr: LeveredIrr) {
    return render(
      <>
        <KpiStrip
          view={stripView({
            s,
            basis: { kind: "today" },
            mode: "nominal",
            isToday: true,
            horizon: kpis.netWorthNominal,
            horizonYears: assumptions.horizonYears,
            horizonEndYear: 2056,
            netWorthMultiple: kpis.netWorthMultiple,
            modeWord: en.common.nominalLower,
            irr,
          })}
        />
        <KpiListPanel
          view={kpiListView({
            s,
            basis: { kind: "today" },
            kpis,
            mode: "nominal",
            horizonYears: assumptions.horizonYears,
            cashInvested: null,
          })}
        />
      </>,
    );
  }

  describe("Dashboard levered IRR (UX-079)", () => {
    // The list no longer repeats the tile (ADR 0208 §1).
    it("shows n/a with the reason in the tile, not again in the KPI list", () => {
      renderPanels(notUnique);
      const cells = screen.getAllByTitle(en.common.irrNotUnique);
      expect(cells).toHaveLength(1);
      for (const c of cells) {
        expect(c.textContent).toBe(
          `${en.common.notApplicable} (${en.common.irrNotUnique})`,
        );
      }
    });

    it("shows the rate when there is one", () => {
      renderPanels({ rate: D("0.0615"), reason: null });
      // The tile rounds; its tooltip has the two decimals the list used to show.
      expect(screen.getByText("6,2 %")).toBeTruthy();
      expect(screen.queryByText("6,15 %")).toBeNull();
      // The two decimals: the tile's tooltip, and read out after the value.
      const tile = screen.getByTitle("6,15 %");
      expect(tile.querySelector(".sr-only")?.textContent).toBe(" (6,15 %)");
      expect(screen.queryByTitle(en.common.irrNotUnique)).toBeNull();
    });
  });
});

// ADR 0119 §9 (#33 PR3): the Dashboard KPI list shows "Cash invested", the own cash of the
// active properties in the filter, only when every one of them has it. It is a recorded
// nominal amount, so the real lens says so (as Σ principal, ADR 0087).
describe("DashboardCashInvested", () => {
  const dash = en.dashboard;

  function renderList(mode: Mode, cashInvested: ReturnType<typeof D> | null) {
    render(
      <KpiListPanel
        view={kpiListView({
          s,
          basis: { kind: "today" },
          kpis,
          mode,
          horizonYears: assumptions.horizonYears,
          cashInvested,
        })}
      />,
    );
  }

  /** The value shown next to a KPI row's label, or null without the row. */
  const row = (label: string) =>
    screen.queryByText(label)?.nextElementSibling?.textContent ?? null;

  describe("KPI list Cash invested row (ADR 0119 §9)", () => {
    it("shows the total under its plain label in the nominal lens", () => {
      renderList("nominal", D(4_500_000));
      expect(row(dash.kpiCashInvested)).toBe(fmtCzk(4_500_000));
    });

    it("says the total is nominal in the real lens", () => {
      renderList("real", D(4_500_000));
      expect(row(dash.kpiCashInvestedNominal)).toBe(fmtCzk(4_500_000));
      expect(screen.queryByText(dash.kpiCashInvested)).toBeNull();
    });

    it("has no row without a total", () => {
      renderList("nominal", null);
      expect(screen.queryByText(dash.kpiCashInvested)).toBeNull();
    });
  });

  describe("Cash invested on the Dashboard page (ADR 0119 §9)", () => {
    const own: Record<string, string> = {
      javorova: "1500000",
      lipova: "1700000",
      dubova: "2000000",
    };
    function show(p: Portfolio, filter: string[] = []) {
      act(() => {
        usePortfolioStore.setState({
          status: { kind: "ready" },
          portfolio: p,
          assumptions,
          scenarios: [],
          sample: { active: false, dismissed: true },
        });
        useUiStore.setState({
          route: "dashboard",
          dashboardPropertyIds: filter,
          asOf: null,
          mode: "nominal",
        });
      });
      render(<Dashboard />);
    }
    const recorded = (except: string[] = []): Portfolio => ({
      ...portfolio,
      properties: portfolio.properties.map((p) =>
        except.includes(p.id)
          ? p
          : { ...p, funding: { ownCash: money(own[p.id]!) } },
      ),
    });

    it("totals the own cash once every active property has it", () => {
      show(recorded());
      expect(row(dash.kpiCashInvested)).toBe(fmtCzk(5_200_000));
    });

    it("shows no total while one property has no own cash", () => {
      show(recorded(["dubova"]));
      expect(screen.queryByText(dash.kpiCashInvested)).toBeNull();
    });

    it("follows the property filter", () => {
      show(recorded(["dubova"]), ["javorova", "lipova"]);
      expect(row(dash.kpiCashInvested)).toBe(fmtCzk(3_200_000));
    });
  });
});
