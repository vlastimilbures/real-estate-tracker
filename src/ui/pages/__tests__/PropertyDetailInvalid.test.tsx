// @vitest-environment jsdom
//
// Property detail with stored data the engine refuses: the records stay on the page
// with the message, and a leftover mortgage block points to Financing.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import { PropertyDetail } from "../PropertyDetail";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { useUiStore } from "../../../state/uiStore";
import { portfolio, assumptions } from "../../../engine/__tests__/support/seed";
import { en } from "../../../i18n/en";
import { isoDate, money, mortgageBlock } from "../../../engine";
import userEvent from "@testing-library/user-event";
import { sectionId } from "../../model/sectionNav";

// UX-056 (DR-146): when stored data breaks an engine rule, Property detail still shows
// the property's records — so the bad one can be fixed here — with the UX-049 message,
// instead of falling back to the app-wide error screen.
describe("PropertyDetailInvalid", () => {
  const loan = portfolio.mortgages[0];
  const owner = portfolio.properties.find((p) => p.id === loan.propertyId)!;
  // An instalment below the monthly interest breaks D-17: the engine refuses the inputs.
  const broken = {
    ...portfolio,
    mortgages: portfolio.mortgages.map((m) =>
      m.id === loan.id ? { ...m, monthlyInstalment: money(1) } : m,
    ),
  };

  beforeEach(() =>
    act(() => {
      usePortfolioStore.setState({
        portfolio: broken,
        assumptions,
        status: { kind: "ready" },
      });
      useUiStore.setState({
        route: "property",
        selectedPropertyId: owner.id,
      });
    }),
  );

  describe("Property detail with invalid stored data (UX-056)", () => {
    it("names the rule and keeps the records editable", () => {
      render(<PropertyDetail />);
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toContain(en.errorBoundary.invalidDataTitle);
      expect(alert.textContent).toContain(
        en.inputRules.INSTALMENT_BELOW_INTEREST,
      );
      expect(screen.getByText(en.propertyDetail.mortgagesTitle)).toBeTruthy();
      expect(screen.getByText(en.propertyDetail.valuationsTitle)).toBeTruthy();
      // No figures from the engine.
      expect(
        screen.queryByText(en.propertyDetail.projectionTitle(30)),
      ).toBeNull();
    });
  });

  describe("Property detail with a loan shape ADR 0226 refuses", () => {
    // Javorova's loan from 2021-01-17 over 30 years: payment 358 is due 2050-11-17.
    const lateDraw = {
      ...portfolio,
      mortgages: portfolio.mortgages.map((m) =>
        m.id === loan.id
          ? mortgageBlock({
              ...m,
              loanTermYears: 30,
              draws: [{ date: isoDate("2050-12-01"), amount: money(100000) }],
            })
          : m,
      ),
    };
    const quickRefinance = {
      ...portfolio,
      mortgages: [
        ...portfolio.mortgages,
        { ...loan, id: "m-next", startDate: isoDate("2021-02-10") },
      ],
    };
    it.each([
      [
        "a draw in the last two payment months",
        lateDraw,
        "DRAW_IN_LAST_TWO_PAYMENTS",
      ],
      [
        "a refinance within a month",
        quickRefinance,
        "REFINANCE_WITHIN_A_MONTH",
      ],
    ] as const)("%s: shows the rule and no figures", (_, stored, code) => {
      act(() => {
        usePortfolioStore.setState({ portfolio: stored });
      });
      render(<PropertyDetail />);
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toContain(en.errorBoundary.invalidDataTitle);
      expect(alert.textContent).toContain(en.inputRules[code]);
      expect(screen.getByText(en.propertyDetail.mortgagesTitle)).toBeTruthy();
      expect(
        screen.queryByText(en.propertyDetail.projectionTitle(30)),
      ).toBeNull();
    });
  });

  // ADR 0265: with no figures, the Nominal/Real switch would change nothing on this page,
  // so it is hidden, as on every other page with nothing to switch. The lens is kept.
  describe("the Nominal/Real switch on Property detail (ADR 0265)", () => {
    const lens = () =>
      screen.queryByRole("radiogroup", { name: en.shell.nominalOrReal });

    it("is hidden while the property's data is invalid", () => {
      render(<PropertyDetail />);
      expect(screen.getByRole("alert")).toBeTruthy();
      expect(lens()).toBeNull();
    });

    it("is shown with valid data", () => {
      act(() => {
        usePortfolioStore.setState({ portfolio });
      });
      render(<PropertyDetail />);
      expect(lens()).not.toBeNull();
    });

    it("comes back with the same lens once the data is valid again", () => {
      act(() => {
        useUiStore.setState({ mode: "real" });
      });
      render(<PropertyDetail />);
      expect(lens()).toBeNull();
      expect(useUiStore.getState().mode).toBe("real");
      act(() => {
        usePortfolioStore.setState({ portfolio });
      });
      const group = lens();
      expect(group).not.toBeNull();
      // Selected, Real names the seed's price base year (ADR 0285).
      const real = within(group!).getByRole("radio", {
        name: `${en.common.real} ${en.common.realPriceBase(2026)}`,
      });
      expect(real.getAttribute("aria-checked")).toBe("true");
      expect(useUiStore.getState().mode).toBe("real");
    });
  });
});

// ADR 0258: Property detail with a leftover mortgage block. The invalid-data notice names
// both start dates and offers "Go to Financing", which puts focus on the Financing
// section's heading (ADR 0248, ADR 0107). "Open property" from the Dashboard lands there.
describe("PropertyDetailLeftoverHint", () => {
  const dubova = portfolio.mortgages.find((m) => m.propertyId === "dubova")!;
  const leftover = {
    ...portfolio,
    mortgages: [
      ...portfolio.mortgages,
      { ...dubova, id: "m-left", startDate: isoDate("2024-03-01") },
    ],
  };
  const hint = en.errorBoundary.leftoverBlock(
    "Byt Dubova",
    "01.03.2024",
    "12.03.2024",
  );
  const goToFinancing = en.dataCheck.goTo(en.propertyDetail.sectionFinancing);

  /** The heading focusSection lands on: the first one in the Financing section. */
  const financingHeading = () =>
    document
      .getElementById(sectionId("financing"))!
      .querySelector<HTMLElement>("h2, h3")!;

  beforeEach(() =>
    act(() => {
      usePortfolioStore.setState({
        portfolio: leftover,
        assumptions,
        status: { kind: "ready" },
      });
      useUiStore.setState({
        route: "property",
        selectedPropertyId: "dubova",
      });
    }),
  );

  describe("Property detail with a leftover mortgage block (ADR 0258)", () => {
    it("names both start dates in the notice", () => {
      render(<PropertyDetail />);
      expect(screen.getByRole("alert").textContent).toContain(hint);
    });

    it("Go to Financing focuses the Financing section heading", async () => {
      render(<PropertyDetail />);
      await userEvent.click(
        screen.getByRole("button", { name: goToFinancing }),
      );
      const heading = financingHeading();
      expect(heading.textContent).toBe(en.propertyDetail.mortgagesTitle);
      expect(document.activeElement).toBe(heading);
    });

    it("Open property's Financing target lands on the same heading", () => {
      act(() => useUiStore.getState().openProperty("dubova", "financing"));
      render(<PropertyDetail />);
      expect(document.activeElement).toBe(financingHeading());
    });
  });
});
