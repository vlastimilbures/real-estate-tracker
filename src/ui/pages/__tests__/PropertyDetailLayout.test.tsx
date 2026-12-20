// @vitest-environment jsdom
//
// Property detail's layout: the top (breadcrumb, actions, tiles), the in-page section nav
// and the amortization disclosure, and the Data check section.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { PropertyDetail } from "../PropertyDetail";
import { PropertySnapshotTiles } from "../propertyDetail/PropertySnapshotTiles";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { useUiStore, hasUnsavedChanges } from "../../../state/uiStore";
import { propertySnapshot, isoDate, money, edate } from "../../../engine";
import { portfolioSnapshot } from "../../../engine/__tests__/support/seams";
import {
  assumptions,
  portfolio,
  withPropertyId,
  BASE_DATE,
} from "../../../engine/__tests__/support/seed";
import { monthlyFlow } from "../../model/dashboard";
import { fmtCzk, fmtDate } from "../../../lib/format";
import { en } from "../../../i18n/en";
import { cs } from "../../../i18n/cs";
import { ru } from "../../../i18n/ru";
import { setClock } from "../../../__tests__/support/clock";
import { StrictMode } from "react";
import userEvent from "@testing-library/user-event";
import { dataCheckItems } from "../../model/dataCheck";
import { PropertyDataCheckPanel } from "../PropertyDataCheck";

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
const p = portfolio.properties[0]!;

// ADR 0215 (#384): Property detail's way back is a "Properties" breadcrumb before the
// actions, and its tiles are the Dashboard strip's compact tiles in one row of six.
describe("PropertyDetailTop", () => {
  beforeEach(() => setClock("2026-10-01"));

  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", NoopObserver);
    act(() => {
      usePortfolioStore.setState({
        portfolio,
        assumptions,
        status: { kind: "ready" },
      });
      useUiStore.setState({
        route: "property",
        selectedPropertyId: p.id,
      });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  describe("breadcrumb (ADR 0215 §1)", () => {
    it("a 'Properties' link before the actions replaces the All properties button", () => {
      render(<PropertyDetail />);
      const bar = screen.getByRole("banner");
      const crumb = within(bar).getByRole("link", { name: en.nav.properties });
      const edit = within(bar).getByRole("button", {
        name: en.properties.editProperty,
      });
      // Before the actions in the focus order.
      expect(
        crumb.compareDocumentPosition(edit) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        within(bar).queryByRole("button", { name: /All properties/ }),
      ).toBe(null);
      // Before the property's name.
      const title = within(bar).getByRole("heading", { level: 1 });
      expect(title.textContent).toBe(p.name);
      expect(
        crumb.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("returns to the Properties list", () => {
      render(<PropertyDetail />);
      fireEvent.click(screen.getByRole("link", { name: en.nav.properties }));
      expect(useUiStore.getState().route).toBe("properties");
    });

    it("with unsaved edits it asks first, as every way off the page does", () => {
      render(<PropertyDetail />);
      act(() =>
        useUiStore.setState({ unsavedSources: ["test"], pendingLeave: null }),
      );
      fireEvent.click(screen.getByRole("link", { name: en.nav.properties }));
      expect(useUiStore.getState().route).toBe("property");
      expect(useUiStore.getState().pendingLeave).not.toBeNull();
      act(() =>
        useUiStore.setState({ unsavedSources: [], pendingLeave: null }),
      );
    });
  });

  describe("actions (ADR 0215 §2)", () => {
    it("Edit property first, then Deactivate, whose label stays its name", () => {
      render(<PropertyDetail />);
      const bar = screen.getByRole("banner");
      const edit = within(bar).getByRole("button", {
        name: en.properties.editProperty,
      });
      const deactivate = within(bar).getByRole("button", {
        name: en.propertyDetail.deactivate,
      });
      expect(
        edit.compareDocumentPosition(deactivate) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      // Narrow windows hide the label visually only (CSS), never from the name.
      expect(deactivate.querySelector(".narrow-hide")?.textContent).toBe(
        en.propertyDetail.deactivate,
      );
    });
  });

  describe("tiles (ADR 0215 §3)", () => {
    const labels = [
      en.propertyDetail.marketValue,
      en.propertyDetail.debt,
      en.propertyDetail.equity,
      en.propertyDetail.ltv,
      en.propertyDetail.dscr,
      en.dashboard.stripNetCashFlow,
    ];

    it("are one band of six cells in one group, captioned with the basis (ADR 0222 §4)", () => {
      const { container } = render(<PropertyDetail />);
      const strip = container.querySelector(".kpi-strip-wrap .kpi-band")!;
      expect(strip).not.toBeNull();
      const tiles = [...strip.querySelectorAll(".tile")];
      expect(tiles.every((tl) => tl.classList.contains("compact"))).toBe(true);
      expect(
        tiles.map((tl) => tl.querySelector(".label")?.textContent),
      ).toEqual(labels);
      const groups = strip.querySelectorAll(":scope > [role=group]");
      expect(groups).toHaveLength(1);
      expect(groups[0]!.querySelector(".kpi-band-caption")?.textContent).toBe(
        "Current",
      );
    });

    it("LTV and DSCR are tiles with their markers; Debt's foot no longer holds LTV", () => {
      const { container } = render(<PropertyDetail />);
      const tiles = [...container.querySelectorAll(".kpi-band .tile")];
      const debt = tiles[1]!;
      expect(debt.querySelector(".foot")).toBeNull();
      for (const i of [3, 4]) {
        expect(tiles[i]!.querySelector(".foot .health-marker")).not.toBeNull();
      }
    });

    it("net cash flow is per month, with the year in the foot", () => {
      const s = propertySnapshot(p, portfolio, assumptions);
      render(
        <PropertySnapshotTiles
          s={s}
          chartRows={[]}
          modeWord="nominal"
          basis={{ kind: "today" }}
        />,
      );
      const tile = screen
        .getByText(en.dashboard.stripNetCashFlow)
        .closest(".tile") as HTMLElement;
      const value = tile.querySelector(".value")!;
      expect(value.textContent).toBe(
        `${fmtCzk(monthlyFlow(s).net)}${en.dashboard.perMonth}`,
      );
      expect(tile.querySelector(".foot")?.textContent).toBe(
        `${fmtCzk(s.netCashFlow)}${en.dashboard.perYear}`,
      );
    });
  });

  describe("net cash flow in a projection year, real lens (ADR 0215 §3)", () => {
    it("names the projection year, and its month is its year ÷ 12", () => {
      act(() =>
        useUiStore.setState({
          mode: "real",
          asOf: new Date(Date.UTC(2031, 5, 7)),
        }),
      );
      const { container } = render(<PropertyDetail />);
      const tile = [...container.querySelectorAll(".kpi-band .tile")].find(
        (tl) =>
          tl.querySelector(".label")?.textContent ===
          en.dashboard.stripNetCashFlow,
      )!;
      // The basis is the band's caption (ADR 0222 §4).
      const caption =
        container.querySelector(".kpi-band-caption")!.textContent!;
      expect(caption.toLowerCase()).toContain(
        en.dashboard.basisProjection("").trim(),
      );
      const num = (s: string) => {
        const neg = s.includes("(");
        const n = Number(s.replace(/[^0-9]/g, ""));
        return neg ? -n : n;
      };
      const monthly = num(tile.querySelector(".value .num")!.textContent!);
      const yearly = num(tile.querySelector(".foot .num")!.textContent!);
      // Rounded to whole Kč for display, so the year is within 12 Kč of 12 months.
      expect(Math.abs(monthly * 12 - yearly)).toBeLessThanOrEqual(12);
    });
  });

  describe("monthlyFlow on a property (ADR 0215 §3)", () => {
    it("is the annual net cash flow ÷ 12, as the Dashboard's", () => {
      const s = propertySnapshot(p, portfolio, assumptions);
      expect(monthlyFlow(s).net.times(12).toFixed(6)).toBe(
        s.netCashFlow.toFixed(6),
      );
      // The portfolio's still works.
      const ps = portfolioSnapshot(portfolio, assumptions);
      expect(monthlyFlow(ps).net.times(12).toFixed(6)).toBe(
        ps.netCashFlow.toFixed(6),
      );
    });
  });

  describe("dictionary (ADR 0215 Consequences)", () => {
    it("the All properties button's key is gone", () => {
      for (const t of [en, cs, ru]) {
        expect("allProperties" in t.propertyDetail).toBe(false);
        expect("netCf" in t.propertyDetail).toBe(false);
      }
    });
  });

  // ADR 0236 §2: a size with one decimal place shows with Czech formatting.
  describe("size in the subtitle (ADR 0236 §2)", () => {
    const withSize = (sizeM2: number) =>
      act(() =>
        usePortfolioStore.setState({
          portfolio: {
            ...portfolio,
            properties: portfolio.properties.map((q) =>
              q.id === p.id ? { ...q, sizeM2 } : q,
            ),
          },
        }),
      );

    it("reads 54,5 m² in Czech", () => {
      act(() => useUiStore.setState({ language: "cs" }));
      withSize(54.5);
      render(<PropertyDetail />);
      expect(screen.getByRole("banner").textContent).toContain("54,5 m²");
    });

    it("a whole size shows no decimals", () => {
      withSize(58);
      render(<PropertyDetail />);
      const text = screen.getByRole("banner").textContent ?? "";
      expect(text).toContain("58 m²");
      expect(text).not.toContain("58,0");
    });

    it("groups thousands, as fmtNumber does", () => {
      withSize(1234);
      render(<PropertyDetail />);
      const text = screen.getByRole("banner").textContent ?? "";
      expect(text.replace(/\s/g, " ")).toContain("1 234 m²");
    });
  });
});

// ADR 0107 (#23): Property detail has an in-page section nav (focus moves to the section
// heading, the section in view is aria-current) and a collapsed amortization schedule
// whose export stays available. ADR 0118 (#35) adds the Data check section, whose fix
// links move to the section that fixes a finding, also when opened from the Dashboard.
describe("PropertyDetailSections", () => {
  const loan = portfolio.mortgages[0];
  const owner = portfolio.properties.find((p) => p.id === loan.propertyId)!;
  const pd = en.propertyDetail;

  /** Captures the page's observers so a test can say which sections are in view. */
  class FakeObserver {
    static all: FakeObserver[] = [];
    readonly targets: Element[] = [];
    constructor(readonly callback: IntersectionObserverCallback) {
      FakeObserver.all.push(this);
    }
    observe(el: Element) {
      this.targets.push(el);
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }

  function inView(id: string) {
    const observer = FakeObserver.all.find((o) =>
      o.targets.some((t) => t.id === id),
    )!;
    const target = observer.targets.find((t) => t.id === id)!;
    act(() =>
      observer.callback(
        [
          {
            target,
            isIntersecting: true,
          } as unknown as IntersectionObserverEntry,
        ],
        observer as unknown as IntersectionObserver,
      ),
    );
  }

  function setPortfolio(p: typeof portfolio) {
    act(() => {
      usePortfolioStore.setState({
        portfolio: p,
        assumptions,
        status: { kind: "ready" },
      });
    });
  }

  beforeEach(() => {
    FakeObserver.all = [];
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    setPortfolio(portfolio);
    act(() => {
      useUiStore.setState({
        route: "property",
        selectedPropertyId: owner.id,
      });
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  const nav = () =>
    screen.getByRole("navigation", { name: pd.sectionNavLabel });
  const link = (name: string) => within(nav()).getByRole("link", { name });
  const current = () =>
    within(nav())
      .getAllByRole("link")
      .filter((a) => a.getAttribute("aria-current") === "location")
      .map((a) => a.textContent);

  describe("Property detail section nav (ADR 0107)", () => {
    it("links every section, in page order, to an element on the page", () => {
      render(<PropertyDetail />);
      const links = within(nav()).getAllByRole("link");
      expect(links.map((a) => a.textContent)).toEqual([
        pd.sectionOverview,
        pd.sectionRecords,
        pd.sectionFinancing,
        pd.sectionAcquisition,
        pd.sectionHolding,
        pd.sectionProjection,
        pd.sectionAmortization,
        // Last (ADR 0223 §5).
        en.dataCheck.title,
      ]);
      const targets = links.map((a) =>
        document.getElementById(a.getAttribute("href")!.slice(1)),
      );
      targets.forEach((el) => expect(el).not.toBeNull());
      // Page order: each section follows the previous one in the document.
      for (let i = 1; i < targets.length; i++) {
        expect(
          targets[i - 1]!.compareDocumentPosition(targets[i]!) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
    });

    it("takes one sideways-scrolling row in a narrow window, as the Guide (ADR 0282 §5)", () => {
      render(<PropertyDetail />);
      // The class turns the one row on below 1,100 px (shell.css); wider, the links wrap.
      expect(nav().classList.contains("one-row")).toBe(true);
    });

    it("moves focus to the section heading and marks the link current", async () => {
      render(<PropertyDetail />);
      expect(current()).toEqual([pd.sectionOverview]);
      await userEvent.click(link(pd.sectionHolding));
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: pd.holdingCostsTitle }),
      );
      expect(current()).toEqual([pd.sectionHolding]);
      await userEvent.click(link(pd.sectionOverview));
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: pd.sectionOverview }),
      );
    });

    it("works from the keyboard", async () => {
      render(<PropertyDetail />);
      link(pd.sectionFinancing).focus();
      await userEvent.keyboard("{Enter}");
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: pd.mortgagesTitle }),
      );
    });

    it("marks the section the observer reports in view", () => {
      render(<PropertyDetail />);
      inView("pd-projection");
      expect(current()).toEqual([pd.sectionProjection]);
    });

    it("does not trip the leave guard: an open record form keeps its draft", async () => {
      render(<PropertyDetail />);
      const records = document.getElementById("pd-records")!;
      await userEvent.click(
        within(records).getAllByRole("button", { name: en.common.edit })[0]!,
      );
      const input =
        records.querySelector<HTMLInputElement>(".record-form input")!;
      await userEvent.clear(input);
      await userEvent.type(input, "1");
      expect(hasUnsavedChanges(useUiStore.getState())).toBe(true);
      await userEvent.click(link(pd.sectionHolding));
      expect(useUiStore.getState().pendingLeave).toBeNull();
      expect(useUiStore.getState().route).toBe("property");
      expect(input.isConnected).toBe(true);
      expect(input.value).toBe("1");
    });

    it("puts the loan warnings in the Financing section", () => {
      // A contract maturity far from the instalment-implied one raises a warning.
      setPortfolio({
        ...portfolio,
        mortgages: portfolio.mortgages.map((m) =>
          m.id === loan.id
            ? { ...m, contractMaturityDate: isoDate("2030-01-01") }
            : m,
        ),
      });
      render(<PropertyDetail />);
      const financing = document.getElementById("pd-financing")!;
      // A status, not an alert: standing state (ADR 0157).
      expect(within(financing).getAllByRole("status").length).toBeGreaterThan(
        0,
      );
    });

    it("lists only the record sections when stored data is invalid", () => {
      setPortfolio({
        ...portfolio,
        mortgages: portfolio.mortgages.map((m) =>
          m.id === loan.id ? { ...m, monthlyInstalment: money(1) } : m,
        ),
      });
      render(<PropertyDetail />);
      expect(
        within(nav())
          .getAllByRole("link")
          .map((a) => a.textContent),
      ).toEqual([pd.sectionRecords, pd.sectionFinancing, pd.sectionHolding]);
    });
  });

  describe("Property detail amortization disclosure (ADR 0107)", () => {
    const amortization = () => document.getElementById("pd-amortization")!;
    const toggle = () =>
      within(amortization()).getByRole("button", { expanded: false });

    it("is collapsed on first open, with export still available", () => {
      render(<PropertyDetail />);
      expect(toggle().textContent).toMatch(/^Show amortization schedule \(\d+/);
      // In the panel head, before Export to Excel (ADR 0203 §2).
      const head = amortization().querySelector<HTMLElement>(".panel-head")!;
      const exp = within(head).getByRole("button", {
        name: en.xlsx.exportToExcel,
      });
      expect(head.contains(toggle())).toBe(true);
      expect(
        toggle().compareDocumentPosition(exp) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(within(amortization()).queryByRole("table")).toBeNull();
      // The region it controls is in the DOM, hidden while shut (ADR 0203 §1).
      const region = document.getElementById(
        toggle().getAttribute("aria-controls")!,
      )!;
      expect(region).not.toBeNull();
      expect(region.hidden).toBe(true);
      expect(
        within(amortization()).getByRole("button", {
          name: en.xlsx.exportToExcel,
        }),
      ).toBeTruthy();
    });

    it("expands and collapses, and stays open for the session", async () => {
      const { unmount } = render(<PropertyDetail />);
      await userEvent.click(toggle());
      const hide = within(amortization()).getByRole("button", {
        name: pd.hideAmortization,
      });
      expect(hide.getAttribute("aria-expanded")).toBe("true");
      const table = within(amortization()).getByRole("table");
      expect(hide.getAttribute("aria-controls")).toBe(
        table.closest("[id]")!.id,
      );
      unmount();
      render(<PropertyDetail />);
      expect(within(amortization()).getByRole("table")).toBeTruthy();
      await userEvent.click(
        within(amortization()).getByRole("button", {
          name: pd.hideAmortization,
        }),
      );
      expect(within(amortization()).queryByRole("table")).toBeNull();
      expect(useUiStore.getState().amortizationOpen).toBe(false);
    });
  });

  describe("Property detail data check (ADR 0118)", () => {
    const dataCheck = () => document.getElementById("pd-dataCheck")!;
    const acquisitionToggle = () =>
      within(screen.getByRole("dialog")).getByRole("button", {
        name: en.propertyForm.acquisitionSection,
      });
    const withoutValuation = {
      ...portfolio,
      valuations: portfolio.valuations.filter((v) => v.propertyId !== owner.id),
    };

    beforeEach(() => {
      act(() => useUiStore.setState({ asOf: assumptions.baseDate }));
    });

    it("lists the property's findings; a fix link moves to the section that fixes it", async () => {
      setPortfolio(withoutValuation);
      render(<PropertyDetail />);
      const section = within(dataCheck());
      expect(
        section.getByText(
          en.dataCheck.noValuation(
            fmtCzk(owner.purchasePrice),
            fmtDate(owner.purchaseDate),
          ),
        ),
      ).toBeTruthy();
      expect(section.getByText(en.dataCheck.growthBoth)).toBeTruthy();
      await userEvent.click(
        section.getByRole("button", { name: "Go to Records" }),
      );
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: pd.valuationsTitle }),
      );
    });

    it("the growth finding opens the property form", async () => {
      render(<PropertyDetail />);
      expect(screen.queryByRole("dialog")).toBeNull();
      await userEvent.click(
        within(dataCheck()).getByRole("button", {
          name: en.properties.editProperty,
        }),
      );
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(acquisitionToggle().getAttribute("aria-expanded")).toBe("false");
    });

    it("the own-cash finding opens the property form at its Acquisition section (#178)", async () => {
      render(<PropertyDetail />);
      const section = within(dataCheck());
      expect(section.getByText(en.dataCheck.fundingUnknown)).toBeTruthy();
      await userEvent.click(
        section.getByRole("button", { name: en.dataCheck.recordFunding }),
      );
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(acquisitionToggle().getAttribute("aria-expanded")).toBe("true");
    });

    it("lands once on the section a Dashboard fix link asked for", () => {
      act(() =>
        useUiStore.setState({
          request: { page: "property", target: "financing", id: 1 },
        }),
      );
      render(
        <StrictMode>
          <PropertyDetail />
        </StrictMode>,
      );
      const heading = screen.getByRole("heading", { name: pd.mortgagesTitle });
      expect(document.activeElement).toBe(heading);
      // Once per id (ADR 0269): the user moves on, and the landing effect runs again (the
      // request is a new object with the same id), but focus stays where the user put it.
      act(() => heading.blur());
      expect(document.activeElement).not.toBe(heading);
      act(() =>
        useUiStore.setState({
          request: { page: "property", target: "financing", id: 1 },
        }),
      );
      expect(document.activeElement).not.toBe(heading);
    });

    it("waits for the portfolio before landing", () => {
      act(() => {
        usePortfolioStore.setState({
          portfolio: null,
          status: { kind: "loading" },
        });
        useUiStore.setState({
          request: { page: "property", target: "holding", id: 1 },
        });
      });
      render(<PropertyDetail />);
      expect(document.activeElement).toBe(document.body);
      setPortfolio(portfolio);
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: pd.holdingCostsTitle }),
      );
    });

    it("opens the property form when the Dashboard link asked for it", () => {
      act(() =>
        useUiStore.setState({
          request: { page: "property", target: "edit", id: 1 },
        }),
      );
      render(<PropertyDetail />);
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(acquisitionToggle().getAttribute("aria-expanded")).toBe("false");
    });

    it("opens the form at its Acquisition section when the Dashboard link asked for it (#178)", () => {
      act(() =>
        useUiStore.setState({
          request: { page: "property", target: "editFunding", id: 1 },
        }),
      );
      render(<PropertyDetail />);
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(acquisitionToggle().getAttribute("aria-expanded")).toBe("true");
    });
  });

  describe('A property stored with the id "" (ADR 0127)', () => {
    it("opens like any other property", () => {
      setPortfolio(withPropertyId(owner.id, ""));
      act(() => useUiStore.setState({ selectedPropertyId: "" }));
      render(<PropertyDetail />);
      expect(screen.queryByText(pd.noneSelectedTitle)).toBeNull();
      expect(nav()).toBeTruthy();
      expect(screen.getAllByText(owner.name).length).toBeGreaterThan(0);
    });
  });
});

// ADR 0223 (#422): Property detail's Data check takes the Dashboard's look — the counts
// as pills in the head, the as-of note behind the info icon, a block per list of
// hairline rows with the fix on the right — and is the page's last section, with the
// title pill when something needs attention. ADR 0118 #133: each fix button is
// described by its own row, in both blocks.
describe("PropertyDataCheck", () => {
  beforeEach(() => setClock("2026-10-01"));

  const d = en.dataCheck;
  const fiveYears = edate(BASE_DATE, 60);

  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", NoopObserver);
    act(() => {
      usePortfolioStore.setState({
        portfolio,
        assumptions,
        status: { kind: "ready" },
      });
      useUiStore.setState({
        route: "property",
        selectedPropertyId: p.id,
      });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  function panel(
    asOf: Date,
    check = dataCheckItems([p], portfolio, { asOf, baseDate: BASE_DATE }),
  ) {
    const onFix = vi.fn();
    const view = render(
      <PropertyDataCheckPanel
        check={check}
        asOf={asOf}
        resetRate={assumptions.postFixationResetRatePa}
        onFix={onFix}
      />,
    );
    // The head and the counts' line under it.
    const head = view.container.querySelector(".panel") as HTMLElement;
    return { ...view, onFix, check, head };
  }

  describe("Property detail Data check (ADR 0223 §1–§4)", () => {
    it("the head holds the counts as pills and the as-of note behind the info icon", () => {
      const { head, check } = panel(fiveYears);
      expect(check.attention.length).toBeGreaterThan(0);
      expect(check.defaults.length).toBeGreaterThan(0);
      const pills = [...head.querySelectorAll(".dc-pill")].map(
        (x) => x.textContent,
      );
      expect(pills).toEqual([
        d.needAttention(check.attention.length),
        d.useDefaults(check.defaults.length),
      ]);
      expect(head.querySelector(".dc-pill.warn")).not.toBeNull();
      const info = within(head).getByRole("button", {
        name: `${en.common.aboutThis}: ${d.title}`,
      });
      expect(
        document.getElementById(info.getAttribute("aria-controls")!)
          ?.textContent,
      ).toBe(d.asOfNote("07.06.2031"));
      // The old count sentence and bottom note are gone.
      expect(document.querySelector(".panel-note")).toBeNull();
    });

    it("two blocks, each a heading over the list it names, rows with the fix on the right", () => {
      const { check } = panel(fiveYears);
      const blocks = [...document.querySelectorAll<HTMLElement>(".dc-block")];
      expect(blocks.map((b) => b.querySelector("h3")?.textContent)).toEqual([
        d.attentionTitle,
        d.defaultsTitle,
      ]);
      expect(blocks[0]!.classList.contains("attention")).toBe(true);
      const attention = screen.getByRole("list", { name: d.attentionTitle });
      expect(within(attention).getAllByRole("listitem")).toHaveLength(
        check.attention.length,
      );
      expect(screen.getByRole("list", { name: d.defaultsTitle })).toBeTruthy();
      for (const row of document.querySelectorAll(".dc-row")) {
        expect(row.querySelector(".dc-icon")).not.toBeNull();
        expect(row.querySelector(".dc-problem")).not.toBeNull();
        expect(row.querySelector(".dc-row-actions button")).not.toBeNull();
      }
    });

    it("each fix button is described by its own row, in both blocks (#133), and opens its fix", async () => {
      const { check, onFix } = panel(fiveYears);
      const buttons = [
        ...document.querySelectorAll<HTMLButtonElement>(
          ".dc-row-actions button",
        ),
      ];
      expect(buttons).toHaveLength(
        check.attention.length + check.defaults.length,
      );
      const ids = buttons.map((b) => b.getAttribute("aria-describedby") ?? "");
      expect(new Set(ids).size).toBe(ids.length);
      for (const b of buttons)
        expect(
          b
            .closest("li")
            ?.contains(
              document.getElementById(b.getAttribute("aria-describedby")!),
            ),
        ).toBe(true);
      await userEvent.click(buttons[0]!);
      expect(onFix).toHaveBeenCalledTimes(1);
    });

    it("all clear: one quiet line with a check, no pills and no blocks", () => {
      const { head } = panel(BASE_DATE, { attention: [], defaults: [] });
      expect(head.querySelector(".dc-pill")).toBeNull();
      expect(document.querySelector(".dc-block")).toBeNull();
      expect(document.querySelector(".dc-clear")?.textContent).toBe(
        d.attentionNone,
      );
    });
  });

  describe("Property detail page (ADR 0223 §5)", () => {
    it("the Data check is the last section", () => {
      act(() => useUiStore.setState({ asOf: fiveYears }));
      const { container } = render(<PropertyDetail />);
      const sections = [...container.querySelectorAll(".pd-section")].map(
        (s) => s.id,
      );
      expect(sections.at(-1)).toBe("pd-dataCheck");
      const links = [...container.querySelectorAll(".section-nav a")].map((a) =>
        a.getAttribute("href"),
      );
      expect(links.at(-1)).toBe("#pd-dataCheck");
    });

    it("the title pill counts what needs attention and moves focus to the Data check", async () => {
      act(() => useUiStore.setState({ asOf: fiveYears }));
      render(<PropertyDetail />);
      const n = dataCheckItems([p], portfolio, {
        asOf: fiveYears,
        baseDate: BASE_DATE,
      }).attention.length;
      const pill = screen.getByRole("button", { name: d.reviewPill(n) });
      expect(pill.closest(".topbar")).not.toBeNull();
      expect(pill.textContent).toBe(String(n));
      await userEvent.click(pill);
      expect(document.activeElement?.textContent).toBe(d.title);
    });

    it("no pill when nothing needs attention", () => {
      render(<PropertyDetail />);
      const n = dataCheckItems([p], portfolio, {
        asOf: new Date(Date.UTC(2026, 9, 1)),
        baseDate: BASE_DATE,
      }).attention.length;
      expect(n).toBe(0);
      expect(document.querySelector(".title-pill")).toBeNull();
    });
  });
});
