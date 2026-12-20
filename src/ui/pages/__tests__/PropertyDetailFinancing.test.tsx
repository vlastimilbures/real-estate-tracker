// @vitest-environment jsdom
//
// Property detail's financing: the Acquisition section, a development loan's drawdown
// and the Loan outlook (payoff, resets, interest saved).
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PropertyDetail } from "../PropertyDetail";
import {
  usePortfolioStore,
  type PropertyEdit,
} from "../../../state/portfolioStore";
import { useUiStore } from "../../../state/uiStore";
import { portfolio, assumptions } from "../../../engine/__tests__/support/seed";
import { en } from "../../../i18n/en";
import {
  money,
  type Property,
  isoDate,
  portfolioOutputs,
  rate,
  mortgageBlock,
  type MortgagePrepayment,
} from "../../../engine";
import { fmtCzk, fmtPct, fmtDate } from "../../../lib/format";
import { success } from "../../../__tests__/support/result";
import { mixed } from "../../../engine/__tests__/support/mixed";

class NoObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

const pd = en.propertyDetail;

// ADR 0119 §4, §9 (#33 PR3): Property detail's Acquisition section, after Financing. An
// unknown part reads "—", no acquisition loan reads "None", and a sources & uses gap is a
// standing warning note, never a blocker.
describe("PropertyDetailAcquisition", () => {
  function show(id: string, funding?: Property["funding"], p = portfolio) {
    act(() => {
      usePortfolioStore.setState({
        portfolio: {
          ...p,
          properties: p.properties.map((x) =>
            x.id === id ? { ...x, funding } : x,
          ),
        },
        assumptions,
        status: { kind: "ready" },
      });
      useUiStore.setState({ selectedPropertyId: id });
    });
    render(<PropertyDetail />);
  }

  const section = () => document.getElementById("pd-acquisition");
  /** Each row's label → shown value. */
  const rows = () => {
    const keys = section()!.querySelectorAll(".statlist .k");
    return Object.fromEntries(
      [...keys].map((k) => [k.textContent, k.nextElementSibling?.textContent]),
    );
  };

  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", NoObserver);
    act(() => {
      useUiStore.setState({
        route: "property",
      });
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  describe("Property detail Acquisition section (ADR 0119 §9)", () => {
    it("follows Financing; an unknown part reads — and no acquisition loan reads None", () => {
      // Javorova's first block starts years after its purchase: no acquisition loan. A
      // recorded note alone brings the full table (ADR 0209 §3).
      show("javorova", { note: "Bought outright" });
      expect(
        document.getElementById("pd-financing")!.nextElementSibling?.id,
      ).toBe("pd-acquisition");
      expect(
        within(section()!).getByRole("heading", { name: pd.acqTitle }),
      ).toBeTruthy();
      expect(rows()).toEqual({
        [pd.acqPrice]: fmtCzk(4_080_000),
        [pd.acqTransactionCosts]: "—",
        [pd.acqInitialWorks]: "—",
        [pd.acqUses]: fmtCzk(4_080_000),
        [pd.acqCashInvested]: "—",
        [pd.acqLoan]: pd.acqLoanNone,
        [pd.acqSources]: "—",
      });
      expect(within(section()!).queryByRole("note")).toBeNull();
    });

    it("with nothing but the price known, one line and Record funding (ADR 0209)", () => {
      show("javorova");
      expect(
        within(section()!).getByRole("heading", { name: pd.acqTitle }),
      ).toBeTruthy();
      expect(section()!.querySelector(".statlist")).toBeNull();
      expect(section()!.querySelector(".acq-empty")?.textContent).toContain(
        pd.acqEmpty(fmtCzk(4_080_000), null),
      );
      expect(within(section()!).queryByText(pd.acqNote)).toBeNull();
      const record = within(section()!).getByRole("button", {
        name: en.dataCheck.recordFunding,
      });
      expect(
        document.getElementById(record.getAttribute("aria-describedby") ?? "")
          ?.textContent,
      ).toBe(pd.acqRecordFundingOpens);
    });

    it("Record funding opens Edit property at its Acquisition section", async () => {
      show("javorova");
      await userEvent.click(
        within(section()!).getByRole("button", {
          name: en.dataCheck.recordFunding,
        }),
      );
      const dialog = await screen.findByRole("dialog");
      const acq = within(dialog).getByRole("button", {
        name: en.propertyForm.acquisitionSection,
      });
      expect(acq.getAttribute("aria-expanded")).toBe("true");
      // Focus lands in the section, on own cash (ADR 0118's editFunding target), not on
      // the form's first field as a plain Edit does.
      expect(document.activeElement).toBe(
        within(dialog).getByLabelText(en.propertyForm.ownCash),
      );
    });

    it("after a save the line gives way to the table and focus lands on the section", async () => {
      const editProperty = vi.fn(async (p: PropertyEdit) => {
        // The store reloads before the save resolves, as the real one does, keeping the
        // stored flag.
        act(() =>
          usePortfolioStore.setState((st) => ({
            portfolio: {
              ...st.portfolio!,
              properties: st.portfolio!.properties.map((x) =>
                x.id === p.id ? { ...p, active: x.active } : x,
              ),
            },
          })),
        );
        return { ok: true as const };
      });
      show("javorova");
      act(() =>
        usePortfolioStore.setState({
          editProperty,
          getPropertyExtras: () =>
            Promise.resolve(success({ address: null, garage: null })),
        }),
      );
      await userEvent.click(
        within(section()!).getByRole("button", {
          name: en.dataCheck.recordFunding,
        }),
      );
      await userEvent.type(
        screen.getByLabelText(en.propertyForm.ownCash),
        "1000000",
      );
      await userEvent.click(
        screen.getByRole("button", { name: en.common.saveChanges }),
      );
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(rows()[pd.acqCashInvested]).toBe(fmtCzk(1_000_000));
      expect(document.activeElement).toBe(
        within(section()!).getByRole("heading", { name: pd.acqTitle }),
      );
    });

    it("warns, as a note, when the recorded sources fall short of the uses", () => {
      show("lipova", {
        ownCash: money("1600000"),
        transactionCosts: money("10000"),
      });
      expect(rows()[pd.acqLoan]).toBe(fmtCzk(5_610_000));
      expect(rows()[pd.acqSources]).toBe(fmtCzk(7_210_000));
      expect(within(section()!).getByRole("note").textContent).toBe(
        pd.acqGapShort(fmtCzk(25_000)),
      );
      expect(within(section()!).queryByRole("alert")).toBeNull();
    });

    it("says so in other words when the sources exceed the uses", () => {
      show("lipova", { ownCash: money("1700000") });
      expect(within(section()!).getByRole("note").textContent).toBe(
        pd.acqGapOver(fmtCzk(85_000)),
      );
    });

    it("shows no warning when the recorded sources match the uses", () => {
      show("lipova", { ownCash: money("1615000") });
      expect(within(section()!).queryByRole("note")).toBeNull();
    });

    it("shows the recorded funding note with its line breaks", () => {
      show("dubova", { note: "Bought with savings\nand a family loan" });
      const note = within(section()!).getByText(
        pd.acqRecordedNote("Bought with savings\nand a family loan"),
        { normalizer: (s) => s },
      );
      expect(note.className).toContain("funding-note");
    });

    it("is not shown while the stored data breaks an engine rule", () => {
      show("lipova", undefined, {
        ...portfolio,
        mortgages: portfolio.mortgages.map((m) =>
          m.propertyId === "lipova" ? { ...m, monthlyInstalment: money(1) } : m,
        ),
      });
      // The record sections stay, so the data can be fixed (DR-146).
      expect(document.getElementById("pd-financing")).not.toBeNull();
      expect(section()).toBeNull();
    });
  });
});

// ADR 0167 §6: a development loan's Loan outlook shows how much is drawn, as a bar with
// its value as text, and each draw's status as text (never colour alone). The page's
// as-of date moves it.
describe("PropertyDrawdown", () => {
  beforeEach(() => vi.stubGlobal("IntersectionObserver", NoObserver));
  afterEach(() => vi.unstubAllGlobals());

  // "Today" is a fixed date: the fixture's second draw falls on 15.11.2026, so the clock
  // would move the read-back across it.
  const NOW = new Date(2026, 9, 9, 12, 0); // 09.10.2026 local

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    act(() => {
      usePortfolioStore.setState({
        portfolio: mixed,
        assumptions,
        status: { kind: "ready" },
      });
      useUiStore.setState({
        route: "property",
        selectedPropertyId: "dev",
      });
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const drawdown = () => screen.getByRole("region", { name: pd.drawdownTitle });

  describe("drawdown in the Loan outlook (ADR 0167)", () => {
    it("explains the drawdown behind About this, not as a second note (ADR 0214)", async () => {
      render(<PropertyDetail />);
      // Named by its loan, so two drawdowns' toggles differ.
      const about = within(drawdown()).getByRole("button", {
        name: new RegExp(`^${en.common.aboutThis}: .+`),
      });
      const text = within(drawdown()).getByText(pd.drawdownNote);
      expect(text.closest("[hidden]")).not.toBeNull();
      expect(drawdown().querySelector(".panel-note")).toBeNull();
      await userEvent.click(about);
      expect(text.closest("[hidden]")).toBeNull();
    });

    it("shows a labelled bar and each draw's status as text", () => {
      render(<PropertyDetail />);
      const bar = within(drawdown()).getByRole("progressbar");
      expect(bar.getAttribute("aria-valuenow")).toBe("44");
      expect(bar.getAttribute("aria-valuetext")).toContain(fmtCzk(2000000));
      expect(drawdown().textContent).toContain(
        pd.drawdownProgress(
          fmtCzk(2000000),
          fmtCzk(4500000),
          fmtPct(money(2000000).div(4500000)),
        ),
      );
      const rows = within(drawdown()).getAllByRole("row").slice(1);
      expect(rows.map((r) => r.textContent)).toEqual([
        expect.stringContaining(pd.drawStatus.drawn),
        expect.stringContaining(pd.drawStatus.ahead),
        expect.stringContaining(pd.drawStatus.ahead),
      ]);
    });

    it("the as-of date moves it, up to fully drawn", () => {
      act(() => useUiStore.setState({ asOf: isoDate("2028-01-01") }));
      render(<PropertyDetail />);
      expect(drawdown().textContent).toContain(
        pd.drawdownFull(fmtCzk(4500000)),
      );
      expect(
        within(drawdown())
          .getByRole("progressbar")
          .getAttribute("aria-valuenow"),
      ).toBe("100");
    });

    it("a plain loan has no drawdown section", () => {
      act(() => useUiStore.setState({ selectedPropertyId: "javorova" }));
      render(<PropertyDetail />);
      expect(
        screen.queryByRole("region", { name: pd.drawdownTitle }),
      ).toBeNull();
    });
  });
});

// ADR 0116 §9–§10: Property detail shows the loan's modelled payoff, the interest its
// prepayments save, and a warning for an event the engine clamped. ADR 0117: the outlook
// also lists each block's reset and the loan's remaining term.
describe("PropertyLoanEvents", () => {
  beforeEach(() => vi.stubGlobal("IntersectionObserver", NoObserver));
  afterEach(() => vi.unstubAllGlobals());

  function withPrepayments(prepayments: MortgagePrepayment[]) {
    act(() =>
      usePortfolioStore.setState({
        portfolio: {
          ...portfolio,
          mortgages: portfolio.mortgages.map((m) =>
            m.propertyId === "javorova" ? { ...m, prepayments } : m,
          ),
        },
        assumptions,
        status: { kind: "ready" },
      }),
    );
  }

  beforeEach(() => {
    act(() => {
      usePortfolioStore.setState({
        portfolio,
        assumptions,
        status: { kind: "ready" },
      });
      useUiStore.setState({
        route: "property",
        selectedPropertyId: "javorova",
      });
    });
  });

  const outlook = () =>
    screen
      .getByRole("heading", { name: pd.loanSummaryTitle })
      .closest("section")!;

  describe("ADR 0116: loan outlook on Property detail", () => {
    it("shows the modelled payoff, and no interest saved without a prepayment", () => {
      render(<PropertyDetail />);
      expect(outlook().textContent).toContain(pd.loanPayoff);
      expect(outlook().textContent).toContain("17.05.2051");
      expect(outlook().textContent).not.toContain(pd.interestSaved);
    });

    it("shows interest saved and an earlier payoff with a prepayment", () => {
      withPrepayments([
        {
          date: isoDate("2031-01-17"),
          amount: money(500000),
          effect: "shortenTerm",
        },
      ]);
      render(<PropertyDetail />);
      const { portfolio: p } = usePortfolioStore.getState();
      const loan = portfolioOutputs(
        p!,
        assumptions,
        assumptions.baseDate,
      ).financing.loans.find((l) => l.propertyId === "javorova")!;
      const text = outlook().textContent;
      expect(text).toContain(pd.interestSaved);
      expect(text).toContain(fmtCzk(loan.interestSaved!));
      expect(text).toContain(fmtDate(loan.payoffDate!));
      expect(loan.payoffDate!.getTime()).toBeLessThan(
        isoDate("2051-05-17").getTime(),
      );
      expect(document.querySelectorAll(".banner.warn")).toHaveLength(0);
    });

    it("warns about a prepayment larger than the balance", () => {
      withPrepayments([
        {
          date: isoDate("2031-01-17"),
          amount: money(5000000),
          effect: "shortenTerm",
        },
      ]);
      render(<PropertyDetail />);
      // Loan warnings are status, not alerts (ADR 0157).
      const warning = screen
        .getAllByRole("status")
        .find((a) => a.textContent?.includes("17.01.2031"));
      expect(warning?.textContent).toContain("is more than the balance");
    });
  });

  describe("ADR 0117: block resets in the loan outlook", () => {
    it("lists the block's reset and the remaining term at the as-of date", () => {
      act(() => useUiStore.setState({ asOf: assumptions.baseDate }));
      render(<PropertyDetail />);
      const reset = portfolioOutputs(
        portfolio,
        assumptions,
        assumptions.baseDate,
      ).financing.resets.find((r) => r.blockId === "m-javorova")!;
      const section = outlook();
      expect(section.textContent).toContain(pd.remainingTerm);
      expect(section.textContent).toContain("25 yrs");
      const table = within(section).getByRole("table", {
        name: pd.outlookResetsTitle,
      });
      const row = within(table).getByRole("row", { name: /17\.01\.2031/ });
      expect(row.textContent).toContain(fmtCzk(reset.balance));
      expect(row.textContent).toContain(pd.outlookStatus.nextReset);
      expect(row.className).toContain("is-milestone");
    });
  });

  describe("ADR 0130: interest saved on Property detail", () => {
    it("shows n/a when a recast applies only with the prepayment", () => {
      act(() =>
        usePortfolioStore.setState({
          portfolio: {
            ...portfolio,
            mortgages: portfolio.mortgages.map((m) =>
              m.propertyId === "javorova"
                ? {
                    ...m,
                    prepayments: [
                      {
                        date: isoDate("2031-01-17"),
                        amount: money(300000),
                        effect: "lowerInstalment" as const,
                      },
                    ],
                    recasts: [
                      { date: isoDate("2031-01-17"), instalment: money(5000) },
                    ],
                  }
                : m,
            ),
          },
          assumptions,
          status: { kind: "ready" },
        }),
      );
      render(<PropertyDetail />);
      const text = outlook().textContent;
      expect(text).toContain(pd.interestSaved);
      expect(text).toContain(pd.interestSavedNa);
      expect(text).not.toContain("433");
    });

    it("hides interest saved when a successor replaced the prepayment", () => {
      act(() =>
        usePortfolioStore.setState({
          portfolio: {
            ...portfolio,
            mortgages: [
              ...portfolio.mortgages.map((m) =>
                m.propertyId === "javorova"
                  ? {
                      ...m,
                      prepayments: [
                        {
                          date: isoDate("2037-01-17"),
                          amount: money(100000),
                          effect: "lowerInstalment" as const,
                        },
                      ],
                    }
                  : m,
              ),
              mortgageBlock({
                id: "m-refi",
                propertyId: "javorova",
                startDate: isoDate("2036-01-17"),
                initialPrincipal: money(900000),
                fixationYears: 5,
                interestRatePa: rate("0.039"),
                monthlyInstalment: money(9800),
              }),
            ],
          },
          assumptions,
          status: { kind: "ready" },
        }),
      );
      render(<PropertyDetail />);
      expect(outlook().textContent).not.toContain(pd.interestSaved);
    });
  });

  describe("ADR 0130: a prepayment at the refix saves nothing in the model", () => {
    it("hides interest saved: the successor's typed principal already holds it", () => {
      const refix = isoDate("2031-01-17");
      const mortgages = [
        ...portfolio.mortgages.map((m) =>
          m.propertyId === "javorova"
            ? {
                ...m,
                prepayments: [
                  {
                    date: refix,
                    amount: money(200000),
                    effect: "lowerInstalment" as const,
                  },
                ],
              }
            : m,
        ),
        mortgageBlock({
          id: "m-refi",
          propertyId: "javorova",
          startDate: refix,
          initialPrincipal: money(1186000),
          fixationYears: 5,
          interestRatePa: rate("0.039"),
          monthlyInstalment: money(9800),
        }),
      ];
      const p = { ...portfolio, mortgages };
      const loan = portfolioOutputs(
        p,
        assumptions,
        assumptions.baseDate,
      ).financing.loans.find((l) => l.propertyId === "javorova")!;
      expect(loan.interestSaved?.isZero()).toBe(true);
      act(() =>
        usePortfolioStore.setState({
          portfolio: p,
          assumptions,
          status: { kind: "ready" },
        }),
      );
      render(<PropertyDetail />);
      expect(outlook().textContent).not.toContain(pd.interestSaved);
    });
  });

  describe("ADR 0224: the Loan outlook after the charts, as a figure row", () => {
    const figures = () =>
      [...outlook().querySelectorAll(".fx-figure")].map((f) => [
        f.querySelector("dt")?.textContent,
        f.querySelector(".fx-value")?.textContent,
      ]);

    it("sits in the Overview, right after the charts, not under Financing", () => {
      render(<PropertyDetail />);
      const panel = outlook();
      expect(panel.closest(".pd-section")?.id).toBe("pd-overview");
      const charts = document.querySelector("#pd-overview .chart-grid")!;
      expect(
        charts.compareDocumentPosition(panel) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(document.querySelector("#pd-financing")?.contains(panel)).toBe(
        false,
      );
    });

    it("opens with the figures: next reset, debt at reset, payoff, remaining term", () => {
      act(() => useUiStore.setState({ asOf: assumptions.baseDate }));
      render(<PropertyDetail />);
      const reset = portfolioOutputs(
        portfolio,
        assumptions,
        assumptions.baseDate,
      ).financing.resets.find((r) => r.blockId === "m-javorova")!;
      expect(figures()).toEqual([
        [pd.outlookStatus.nextReset, "17.01.2031"],
        [pd.colBalanceAtReset, fmtCzk(reset.balance)],
        [pd.loanPayoff, "17.05.2051"],
        [pd.remainingTerm, "25 yrs"],
      ]);
      // The resets table stays below.
      expect(
        within(outlook()).getByRole("table", { name: pd.outlookResetsTitle }),
      ).toBeTruthy();
    });

    it("adds interest saved as a figure when a prepayment saves some", () => {
      withPrepayments([
        {
          date: isoDate("2031-01-17"),
          amount: money(500000),
          effect: "shortenTerm",
        },
      ]);
      render(<PropertyDetail />);
      expect(figures().map(([k]) => k)).toContain(pd.interestSaved);
    });

    it("with no reset ahead: None ahead, and no debt at reset", () => {
      act(() =>
        usePortfolioStore.setState({
          portfolio: {
            ...portfolio,
            mortgages: portfolio.mortgages.map((m) =>
              m.propertyId === "javorova" ? { ...m, fixationYears: 0 } : m,
            ),
          },
        }),
      );
      render(<PropertyDetail />);
      expect(figures().slice(0, 2)).toEqual([
        [pd.outlookStatus.nextReset, pd.outlookNextResetNone],
        [pd.colBalanceAtReset, "—"],
      ]);
    });

    it("the note is behind the info icon, not under the panel", () => {
      render(<PropertyDetail />);
      const info = within(outlook()).getByRole("button", {
        name: `${en.common.aboutThis}: ${pd.loanSummaryTitle}`,
      });
      expect(
        document.getElementById(info.getAttribute("aria-controls")!)
          ?.textContent,
      ).toBe(pd.loanSummaryNote);
      expect(outlook().querySelector(".panel-note")).toBeNull();
    });
  });
});
