// @vitest-environment jsdom
//
// The mortgage form's refused saves, each shown on the field it belongs to.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MortgagesPanel } from "../PropertyEntityPanels";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { useUiStore } from "../../../state/uiStore";
import { checkEdit, withRow } from "../../../state/portfolio/rules";
import { getDict } from "../../../i18n";
import {
  EngineInputError,
  money,
  type MortgageBlock,
  isoDate,
  validatePortfolio,
} from "../../../engine";
import { portfolio } from "../../../engine/__tests__/support/seed";
import { shownErrors } from "../../../__tests__/support/shownErrors";
import { dubovaDevLoan } from "../../../engine/__tests__/support/loan";

const en = getDict("en");
const d = en.propertyDetail;

// ADR 0264: a loan with a term whose instalment is at or below its first month's interest
// is refused on save, and the mortgage form shows the existing
// `inputRules.INSTALMENT_BELOW_INTEREST` text on the instalment field and stays open
// (ADR 0141). The save runs the store's own pre-write check.
describe("MortgageInstalmentBelowInterest", () => {
  // Dubova: 3,034,500 Kč at 4.49 %; first month's interest 11,354.09 Kč.
  const dubova = portfolio.mortgages.find((m) => m.propertyId === "dubova")!;
  const withTerm: MortgageBlock = { ...dubova, loanTermYears: 30 };

  /** Saves like the store: its pre-write check runs first. */
  const save = vi.fn(async (m: MortgageBlock) => {
    try {
      checkEdit(
        portfolio,
        (p) => ({ ...p, mortgages: withRow(p.mortgages, m) }),
        [m.id],
      );
      return { ok: true as const };
    } catch (e) {
      if (!(e instanceof EngineInputError)) throw e;
      return {
        ok: false as const,
        error: { kind: "input" as const, errors: e.errors },
      };
    }
  });

  beforeEach(() => {
    save.mockClear();
    act(() => {
      useUiStore.setState({ route: "property" });
      usePortfolioStore.setState({ saveMortgageBlock: save });
    });
  });

  const instalment = () =>
    screen.getByRole("textbox", {
      name: new RegExp(`^${d.fieldMonthlyInstalment}`),
    }) as HTMLInputElement;

  describe("the mortgage form refuses a loan with a term below its interest (ADR 0264)", () => {
    it("shows the rule on the instalment field and keeps the dialog open", async () => {
      render(<MortgagesPanel propertyId="dubova" rows={[withTerm]} />);
      await userEvent.click(
        screen.getByRole("button", { name: en.common.edit }),
      );
      await userEvent.clear(instalment());
      await userEvent.type(instalment(), "11354");
      await userEvent.click(
        screen.getByRole("button", { name: en.common.saveChanges }),
      );
      expect(save).toHaveBeenCalledTimes(1);
      expect(save.mock.calls[0]![0].monthlyInstalment.toFixed()).toBe(
        money("11354").toFixed(),
      );
      expect(instalment().getAttribute("aria-invalid")).toBe("true");
      expect(shownErrors()).toEqual({
        [d.fieldMonthlyInstalment]: en.inputRules.INSTALMENT_BELOW_INTEREST,
      });
      // Still open: its Save button is there.
      expect(
        screen.getByRole("button", { name: en.common.saveChanges }),
      ).toBeTruthy();
    });
  });
});

// ADR 0226: the mortgage form shows the two new refusals where they belong: a tranche in
// the loan's last two payment months on its tranche row, a mortgage starting within a
// month of another under Start date. The save is checked like the store does it.
describe("MortgageLoanEdgeRefusals", () => {
  const plain = portfolio.mortgages.find((m) => m.propertyId === "dubova")!;
  // From 2024-03-12 over 30 years: payment 358 is due 2054-01-12, 359 2054-02-12.
  const dev = dubovaDevLoan();

  /** A later Dubova block, stored next to the edited one. */
  const later: MortgageBlock = {
    ...plain,
    id: "m-later",
    startDate: isoDate("2031-03-12"),
  };
  const stored = { ...portfolio, mortgages: [...portfolio.mortgages, later] };

  /** Saves like the store: the edit is checked against the engine rules first. */
  const save = vi.fn(async (m: MortgageBlock) => {
    const errors = validatePortfolio({
      ...stored,
      mortgages: stored.mortgages.map((x) => (x.id === m.id ? m : x)),
    }).filter((e) => e.id === m.id);
    return errors.length
      ? { ok: false as const, error: { kind: "input" as const, errors } }
      : { ok: true as const };
  });

  beforeEach(() => {
    save.mockClear();
    act(() => {
      useUiStore.setState({ route: "property" });
      usePortfolioStore.setState({ saveMortgageBlock: save });
    });
  });

  async function openEdit(block: MortgageBlock) {
    render(<MortgagesPanel propertyId="dubova" rows={[block]} />);
    await userEvent.click(screen.getByRole("button", { name: en.common.edit }));
  }

  const schedule = () => screen.getByRole("group", { name: d.fieldDraws });
  const tranche = (n: number) =>
    within(schedule()).getByRole("group", { name: d.trancheRow(n) });
  const addTranche = () =>
    within(schedule()).getByRole("button", { name: d.addTranche });
  const cell = (row: HTMLElement, label: string) =>
    within(row).getByLabelText(new RegExp(`^${label}`)) as HTMLInputElement;
  const saveButton = () =>
    screen.getByRole("button", { name: en.common.saveChanges });

  describe("the mortgage form shows the ADR 0226 refusals", () => {
    it("a tranche in the last two payment months, on its row", async () => {
      await openEdit(dev);
      await userEvent.click(addTranche());
      await userEvent.type(cell(tranche(2), d.eventDate), "01.02.2054");
      await userEvent.type(cell(tranche(2), d.eventAmount), "100000");
      await userEvent.click(saveButton());
      expect(save).toHaveBeenCalledTimes(1);
      expect(tranche(2).textContent).toContain(
        en.inputRules.DRAW_IN_LAST_TWO_PAYMENTS,
      );
      expect(tranche(1).textContent).not.toContain(
        en.inputRules.DRAW_IN_LAST_TWO_PAYMENTS,
      );
    });

    it("a start within a month of another mortgage, under Start date", async () => {
      await openEdit(plain);
      const start = screen.getByLabelText(
        new RegExp(`^${d.fieldStartDate}`),
      ) as HTMLInputElement;
      await userEvent.clear(start);
      await userEvent.type(start, "20.02.2031");
      await userEvent.click(saveButton());
      expect(save).toHaveBeenCalledTimes(1);
      expect(start.getAttribute("aria-invalid")).toBe("true");
      const described = (start.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" ");
      expect(described).toContain(en.inputRules.REFINANCE_WITHIN_A_MONTH);
    });
  });
});
