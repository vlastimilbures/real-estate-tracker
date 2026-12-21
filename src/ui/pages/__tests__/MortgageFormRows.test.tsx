// @vitest-environment jsdom
//
// The mortgage form's loan type switch and its row editors: the drawdown schedule and
// the prepayment and recast rows.
// Each outer `describe` is the file the tests came from; the decision behind each is in
// its comment.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MortgagesPanel } from "../PropertyEntityPanels";
import { usePortfolioStore } from "../../../state/portfolioStore";
import { hasUnsavedChanges, useUiStore } from "../../../state/uiStore";
import { getDict } from "../../../i18n";
import {
  type MortgageBlock,
  isoDate,
  money,
  validatePortfolio,
  mortgageBlock,
} from "../../../engine";
import { portfolio } from "../../../engine/__tests__/support/seed";
import { dubovaDevLoan } from "../../../engine/__tests__/support/loan";
import { fmtCzk } from "../../../lib/format";
import type { Sql } from "../../../data/sql";
import { openMemorySql } from "../../../data/__tests__/betterSqlite";
import { migrate } from "../../../data/migrations";
import { seedIfEmpty } from "../../../data/seed";

const en = getDict("en");
const d = en.propertyDetail;
const plain = portfolio.mortgages.find((m) => m.propertyId === "dubova")!;
const saveButton = () =>
  screen.getByRole("button", { name: en.common.saveChanges });

// ADR 0098: the mortgage form starts with a Standard | Development switch. Standard
// hides the drawdown schedule (ADR 0167) and the completion date; the type comes from the block's data; going
// back to Standard with development data asks first and clears it; a note says a new
// block replaces the current one.
describe("MortgageLoanType", () => {
  const dev = dubovaDevLoan({ id: "m-dev" });
  const add = vi.fn(async () => ({ ok: true as const }));
  const save = vi.fn(async () => ({ ok: true as const }));

  beforeEach(() => {
    add.mockClear();
    save.mockClear();
    act(() => {
      useUiStore.setState({
        route: "property",
      });
      usePortfolioStore.setState({
        addMortgageBlock: add,
        saveMortgageBlock: save,
      });
    });
  });

  const startsWith = (label: string) =>
    new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
  const typeGroup = () => screen.getByRole("radiogroup", { name: d.loanType });
  const typeButton = (label: string) =>
    within(typeGroup()).getByRole("radio", { name: label });
  const drawsField = () => screen.queryByRole("group", { name: d.fieldDraws });
  /** The first tranche's amount, or "" when the schedule has no tranche row (ADR 0167). */
  const firstTrancheAmount = () => {
    const row = within(drawsField()!).queryByRole("group", {
      name: d.trancheRow(1),
    });
    return row
      ? (within(row).getByLabelText(d.eventAmount) as HTMLInputElement).value
      : "";
  };
  const completionField = () =>
    screen.queryByLabelText(startsWith(d.fieldCompletionDate));

  async function openAdd(rows: MortgageBlock[]) {
    render(<MortgagesPanel propertyId="dubova" rows={rows} />);
    await userEvent.click(
      screen.getByRole("button", { name: new RegExp(d.addMortgage) }),
    );
  }

  async function openEdit(rows: MortgageBlock[], index: number) {
    render(<MortgagesPanel propertyId="dubova" rows={rows} />);
    await userEvent.click(
      screen.getAllByRole("button", { name: en.common.edit })[index]!,
    );
  }

  describe("mortgage loan type (ADR 0098)", () => {
    it("a new block starts as Standard, without draws or completion date", async () => {
      await openAdd([]);
      expect(typeButton(d.loanTypeStandard).getAttribute("aria-checked")).toBe(
        "true",
      );
      expect(drawsField()).toBeNull();
      expect(completionField()).toBeNull();
      // Contract maturity stays in Standard.
      expect(
        screen.getByLabelText(startsWith(d.fieldContractMaturity)),
      ).toBeTruthy();
    });

    it("Development shows the draws and the completion date", async () => {
      await openAdd([]);
      await userEvent.click(typeButton(d.loanTypeDevelopment));
      expect(drawsField()).toBeTruthy();
      expect(completionField()).toBeTruthy();
    });

    it("an existing development block opens as Development with its data", async () => {
      await openEdit([plain, dev], 1);
      expect(
        typeButton(d.loanTypeDevelopment).getAttribute("aria-checked"),
      ).toBe("true");
      expect(firstTrancheAmount()).toBe("500 000");
      expect((completionField() as HTMLInputElement).value).toBe("31.03.2025");
    });

    it("an existing plain block opens as Standard", async () => {
      await openEdit([plain], 0);
      expect(typeButton(d.loanTypeStandard).getAttribute("aria-checked")).toBe(
        "true",
      );
      expect(drawsField()).toBeNull();
    });

    it("saving a development block round-trips it unchanged", async () => {
      await openEdit([plain, dev], 1);
      await userEvent.click(
        screen.getByRole("button", { name: en.common.saveChanges }),
      );
      expect(save).toHaveBeenCalledTimes(1);
      const saved = (save.mock.calls[0] as unknown as [MortgageBlock])[0];
      expect(saved.draws?.map((x) => x.amount.toString())).toEqual(["500000"]);
      expect(saved.completionDate?.getTime()).toBe(
        dev.completionDate!.getTime(),
      );
    });

    it("switching to Standard with development data asks, Keep development keeps it", async () => {
      await openEdit([plain, dev], 1);
      await userEvent.click(typeButton(d.loanTypeStandard));
      expect(screen.getByText(d.loanTypeClearWarning)).toBeTruthy();
      await userEvent.click(
        screen.getByRole("button", { name: d.loanTypeKeepDevelopment }),
      );
      expect(screen.queryByText(d.loanTypeClearWarning)).toBeNull();
      expect(drawsField()).toBeTruthy();
      expect(firstTrancheAmount()).toBe("500 000");
    });

    // ADR 0291: an arrow key asks the same question; the refused switch leaves focus and
    // the group's one Tab stop on Development, still checked.
    it("an arrow key to Standard with development data asks, and keeps Development focused", async () => {
      await openEdit([plain, dev], 1);
      const development = typeButton(d.loanTypeDevelopment);
      development.focus();
      await userEvent.keyboard("{ArrowLeft}");
      expect(screen.getByText(d.loanTypeClearWarning)).toBeTruthy();
      expect(document.activeElement).toBe(development);
      expect(development.getAttribute("aria-checked")).toBe("true");
      expect(
        within(typeGroup())
          .getAllByRole("radio")
          .map((r) => r.tabIndex),
      ).toEqual([-1, 0]);
      expect(drawsField()).toBeTruthy();
    });

    it("Clear and switch empties the development fields and hides them", async () => {
      await openEdit([plain, dev], 1);
      await userEvent.click(typeButton(d.loanTypeStandard));
      await userEvent.click(
        screen.getByRole("button", { name: d.loanTypeClearAndSwitch }),
      );
      expect(drawsField()).toBeNull();
      expect(completionField()).toBeNull();
      await userEvent.click(typeButton(d.loanTypeDevelopment));
      expect(firstTrancheAmount()).toBe("");
      expect((completionField() as HTMLInputElement).value).toBe("");
    });

    it("a blank tranche row left behind by going back to Standard is dropped, so nothing is unsaved", async () => {
      await openEdit([plain], 0);
      await userEvent.click(typeButton(d.loanTypeDevelopment));
      await userEvent.click(screen.getByRole("button", { name: d.addTranche }));
      await userEvent.click(typeButton(d.loanTypeStandard));
      expect(screen.queryByText(d.loanTypeClearWarning)).toBeNull();
      expect(hasUnsavedChanges(useUiStore.getState())).toBe(false);
    });

    it("switching an empty Development form back to Standard needs no confirm", async () => {
      await openAdd([]);
      await userEvent.click(typeButton(d.loanTypeDevelopment));
      await userEvent.click(typeButton(d.loanTypeStandard));
      expect(screen.queryByText(d.loanTypeClearWarning)).toBeNull();
      expect(drawsField()).toBeNull();
    });
  });

  describe("successor-block note (ADR 0098)", () => {
    it("shows on Add when the property already has a block, with a Guide link", async () => {
      await openAdd([plain]);
      expect(screen.getByText(d.successorNote)).toBeTruthy();
      const learnMore = screen.getByRole("button", {
        name: d.successorLearnMore,
      });
      // The always-underlined text button (ADR 0266).
      expect(learnMore.className).toBe("link-button underlined");
      await userEvent.click(learnMore);
      expect(useUiStore.getState().route).toBe("guide");
      expect(useUiStore.getState().request).toMatchObject({ term: "fixation" });
    });

    it("does not show for the first block", async () => {
      await openAdd([]);
      expect(screen.queryByText(d.successorNote)).toBeNull();
    });

    it("does not show when editing", async () => {
      await openEdit([plain, dev], 0);
      expect(screen.queryByText(d.successorNote)).toBeNull();
    });
  });
});

// ADR 0167: a development loan's drawdown schedule. The start draw (the initial principal)
// is the fixed first row, the tranches are rows with add/remove, a footer totals the loan,
// an engine error shows on its own row, and soft warnings never block the save.
describe("MortgageDrawdown", () => {
  const dev = dubovaDevLoan();
  /** Saves like the store: the edit is checked against the engine rules first. */
  const save = vi.fn(async (m: MortgageBlock) => {
    const errors = validatePortfolio({
      ...portfolio,
      mortgages: portfolio.mortgages.map((x) => (x.id === m.id ? m : x)),
    }).filter((e) => e.id === m.id);
    return errors.length
      ? { ok: false as const, error: { kind: "input" as const, errors } }
      : { ok: true as const };
  });

  beforeEach(() => {
    save.mockClear();
    act(() => {
      useUiStore.setState({
        route: "property",
      });
      usePortfolioStore.setState({ saveMortgageBlock: save });
    });
  });

  async function openEdit(block: MortgageBlock) {
    render(<MortgagesPanel propertyId="dubova" rows={[block]} />);
    await userEvent.click(screen.getByRole("button", { name: en.common.edit }));
  }

  const schedule = () => screen.getByRole("group", { name: d.fieldDraws });
  /** The start draw's amount, labelled "Drawn at start" on screen (review of PR #301). */
  const startAmount = () =>
    within(schedule()).getByLabelText(
      new RegExp(`^${d.drawnAtStart}`),
    ) as HTMLInputElement;
  const startRow = () => startAmount().closest<HTMLElement>(".event-row")!;
  const tranche = (n: number) =>
    within(schedule()).getByRole("group", { name: d.trancheRow(n) });
  const addTranche = () =>
    within(schedule()).getByRole("button", { name: d.addTranche });
  const removeTranche = (n: number) =>
    within(tranche(n)).getByRole("button", {
      name: d.eventRemove(d.trancheRow(n)),
    });
  const cell = (row: HTMLElement, label: string) =>
    within(row).getByLabelText(new RegExp(`^${label}`)) as HTMLInputElement;
  const saved = () => save.mock.calls.at(-1)![0];

  describe("drawdown schedule (ADR 0167)", () => {
    it("opens a development block with the start draw first and the tranches below", async () => {
      await openEdit(dev);
      expect(startRow().textContent).toContain("12.03.2024");
      expect(startAmount().value).toBe("3 034 500");
      // The initial principal moved into the schedule: no second copy in the grid.
      expect(
        screen.queryByLabelText(new RegExp(`^${d.fieldInitialPrincipal}`)),
      ).toBeNull();
      expect(cell(tranche(1), d.eventDate).value).toBe("01.09.2024");
      expect(cell(tranche(1), d.eventAmount).value).toBe("500 000");
      expect(schedule().textContent).toContain(
        d.drawdownTotal(fmtCzk(money("3534500")), 1),
      );
    });

    it("saves the block unchanged when nothing is edited", async () => {
      await openEdit(dev);
      await userEvent.click(saveButton());
      expect(saved().initialPrincipal).toEqual(dev.initialPrincipal);
      expect(saved().draws).toEqual(dev.draws);
      expect(saved().completionDate).toEqual(dev.completionDate);
    });

    it("adds a tranche, focuses its date, updates the total and saves in row order", async () => {
      await openEdit(dev);
      await userEvent.click(addTranche());
      expect(document.activeElement).toBe(cell(tranche(2), d.eventDate));
      await userEvent.type(cell(tranche(2), d.eventDate), "01.02.2025");
      await userEvent.type(cell(tranche(2), d.eventAmount), "250000");
      expect(schedule().textContent).toContain(
        d.drawdownTotal(fmtCzk(money("3784500")), 2),
      );
      await userEvent.click(saveButton());
      expect(saved().draws).toEqual([
        { date: isoDate("2024-09-01"), amount: money("500000") },
        { date: isoDate("2025-02-01"), amount: money("250000") },
      ]);
    });

    it("editing the start draw changes the saved initial principal", async () => {
      await openEdit(dev);
      await userEvent.clear(startAmount());
      await userEvent.type(startAmount(), "3000000");
      await userEvent.click(saveButton());
      expect(saved().initialPrincipal).toEqual(money("3000000"));
    });

    it("remove moves focus to the next row, or to Add when none is left", async () => {
      await openEdit(
        mortgageBlock({
          ...dev,
          draws: [
            { date: isoDate("2024-09-01"), amount: money("500000") },
            { date: isoDate("2025-01-01"), amount: money("100000") },
          ],
        }),
      );
      await userEvent.click(removeTranche(1));
      expect(document.activeElement).toBe(cell(tranche(1), d.eventDate));
      expect(cell(tranche(1), d.eventDate).value).toBe("01.01.2025");
      await userEvent.click(removeTranche(1));
      expect(document.activeElement).toBe(addTranche());
      await userEvent.click(saveButton());
      expect(saved().draws).toBeUndefined();
      // The completion date alone keeps it a development loan.
      expect(saved().completionDate).toEqual(dev.completionDate);
    });

    it("shows an engine error on the tranche it is about", async () => {
      await openEdit(
        mortgageBlock({
          ...dev,
          draws: [
            { date: isoDate("2024-09-01"), amount: money("500000") },
            { date: isoDate("2024-12-01"), amount: money("100000") },
          ],
        }),
      );
      const date = cell(tranche(2), d.eventDate);
      await userEvent.clear(date);
      await userEvent.type(date, "01.01.2024");
      await userEvent.click(saveButton());
      expect(save).toHaveBeenCalledTimes(1);
      expect(tranche(2).textContent).toContain(en.inputRules.DRAW_BEFORE_START);
      expect(tranche(2).getAttribute("aria-describedby")).toBeTruthy();
      expect(tranche(1).textContent).not.toContain(
        en.inputRules.DRAW_BEFORE_START,
      );
    });

    it("marks a tranche that does not parse and does not save", async () => {
      await openEdit(dev);
      await userEvent.click(addTranche());
      await userEvent.type(cell(tranche(2), d.eventDate), "01.02.2025");
      await userEvent.type(cell(tranche(2), d.eventAmount), "0");
      await userEvent.click(saveButton());
      expect(save).not.toHaveBeenCalled();
      expect(
        within(schedule()).getByText(en.forms.invalidHint.draws),
      ).toBeTruthy();
      expect(cell(tranche(2), d.eventAmount).getAttribute("aria-invalid")).toBe(
        "true",
      );
    });

    it("warns about a tranche after the interest-only end and a shared date, and still saves", async () => {
      await openEdit(dev);
      await userEvent.click(addTranche());
      await userEvent.type(cell(tranche(2), d.eventDate), "01.06.2025");
      await userEvent.type(cell(tranche(2), d.eventAmount), "100000");
      await userEvent.click(addTranche());
      await userEvent.type(cell(tranche(3), d.eventDate), "01.09.2024");
      await userEvent.type(cell(tranche(3), d.eventAmount), "100000");
      expect(tranche(2).textContent).toContain(d.warnAfterCompletion);
      expect(tranche(1).textContent).toContain(d.warnSameDate);
      expect(tranche(3).textContent).toContain(d.warnSameDate);
      const warning = within(tranche(2)).getByText(d.warnAfterCompletion);
      expect(warning.getAttribute("role")).toBeNull();
      expect(tranche(2).getAttribute("aria-describedby")).toContain(warning.id);
      await userEvent.click(saveButton());
      expect(save).toHaveBeenCalledTimes(1);
      expect(saved().draws).toHaveLength(3);
    });

    it("a Standard block keeps the initial principal in the grid and has no schedule", async () => {
      await openEdit(plain);
      expect(screen.queryByRole("group", { name: d.fieldDraws })).toBeNull();
      expect(
        screen.getByLabelText(new RegExp(`^${d.fieldInitialPrincipal}`)),
      ).toBeTruthy();
    });

    it("labels the total loan in the mortgage table", () => {
      render(<MortgagesPanel propertyId="dubova" rows={[dev]} />);
      expect(
        screen.getByText(
          `${d.tranches(1)} · ${d.totalLoan(fmtCzk(money("3534500")))} · ${d.ioUntil("31.03.2025")}`,
        ),
      ).toBeTruthy();
    });
  });

  describe("row editor focus (ADR 0167 §4)", () => {
    it("adding a prepayment focuses its date", async () => {
      await openEdit(plain);
      await userEvent.click(
        screen.getByRole("button", { name: d.eventAddPrepayment }),
      );
      const row = screen.getByRole("group", { name: d.eventPrepaymentRow(1) });
      expect(document.activeElement).toBe(cell(row, d.eventDate));
    });
  });
});

// ADR 0116 §11: the mortgage form edits a block's prepayments and recasts in a row
// editor. Saving replaces the stored events; a stored event an edit made invalid shows
// on its row and can be removed there (review of PR #91, item 8). Saves go through the
// store's own check (#174).
describe("MortgageEventRows", () => {
  async function openSeeded(): Promise<Sql> {
    const sql = openMemorySql();
    await migrate(sql);
    await seedIfEmpty(sql);
    return sql;
  }

  // The store's own save on a seeded in-memory DB, so a refusal is the store's real check.
  const storeSave = usePortfolioStore.getState().saveMortgageBlock;
  let save: ReturnType<
    typeof vi.fn<
      ReturnType<typeof usePortfolioStore.getState>["saveMortgageBlock"]
    >
  >;
  let seed: MortgageBlock;

  beforeEach(async () => {
    await act(() => usePortfolioStore.getState().init(openSeeded));
    const state = usePortfolioStore.getState();
    seed = state.portfolio!.mortgages.find((m) => m.propertyId === "javorova")!;
    save = vi.fn(storeSave);
    act(() => {
      useUiStore.setState({
        route: "property",
      });
      usePortfolioStore.setState({ saveMortgageBlock: save });
    });
  });

  async function openEdit(block: MortgageBlock) {
    render(<MortgagesPanel propertyId="javorova" rows={[block]} />);
    await userEvent.click(screen.getByRole("button", { name: en.common.edit }));
  }

  const prepayments = () =>
    screen.getByRole("group", { name: d.fieldPrepayments });
  const row = (n: number) =>
    within(prepayments()).getByRole("group", { name: d.eventPrepaymentRow(n) });
  const saved = () => save.mock.calls.at(-1)![0];

  describe("prepayment and recast rows (ADR 0116)", () => {
    it("adds a prepayment row with labelled cells, marks the form unsaved, and saves it", async () => {
      await openEdit(seed);
      await userEvent.click(
        screen.getByRole("button", { name: d.eventAddPrepayment }),
      );
      expect(hasUnsavedChanges(useUiStore.getState())).toBe(true);
      const r = row(1);
      await userEvent.type(within(r).getByLabelText(d.eventDate), "17.01.2031");
      await userEvent.type(within(r).getByLabelText(d.eventAmount), "500000");
      await userEvent.selectOptions(
        within(r).getByLabelText(d.eventEffect),
        "shortenTerm",
      );
      await userEvent.click(saveButton());
      expect(saved().prepayments).toEqual([
        {
          date: isoDate("2031-01-17"),
          amount: money(500000),
          effect: "shortenTerm",
        },
      ]);
      expect(saved().recasts).toBeUndefined();
    });

    it("shows the stored events; removing every row clears them", async () => {
      await openEdit({
        ...seed,
        prepayments: [
          {
            date: isoDate("2031-01-17"),
            amount: money(1000),
            effect: "shortenTerm",
          },
        ],
        recasts: [{ date: isoDate("2032-01-17"), instalment: money(9000) }],
      });
      const recast = screen.getByRole("group", { name: d.eventRecastRow(1) });
      expect(
        (within(recast).getByLabelText(d.eventInstalment) as HTMLInputElement)
          .value,
      ).toBe("9 000");
      // An icon-only row action named by its tooltip (ADR 0199).
      const remove = within(row(1)).getByRole("button", {
        name: d.eventRemove(d.eventPrepaymentRow(1)),
      });
      expect(remove.classList.contains("row-action")).toBe(true);
      await userEvent.click(remove);
      await userEvent.click(
        within(recast).getByRole("button", {
          name: d.eventRemove(d.eventRecastRow(1)),
        }),
      );
      await userEvent.click(saveButton());
      expect(saved().prepayments).toBeUndefined();
      expect(saved().recasts).toBeUndefined();
    });

    it("marks a cell that does not parse and does not save", async () => {
      await openEdit(seed);
      await userEvent.click(
        screen.getByRole("button", { name: d.eventAddPrepayment }),
      );
      await userEvent.type(
        within(row(1)).getByLabelText(d.eventDate),
        "17.01.2031",
      );
      await userEvent.type(within(row(1)).getByLabelText(d.eventAmount), "0");
      await userEvent.click(saveButton());
      expect(save).not.toHaveBeenCalled();
      const listError = within(prepayments()).getByText(
        en.forms.invalidHint.prepayments,
      );
      expect(listError.id).not.toBe("");
      expect(prepayments().getAttribute("aria-describedby")).toContain(
        listError.id,
      );
      expect(
        within(row(1))
          .getByLabelText(d.eventAmount)
          .getAttribute("aria-invalid"),
      ).toBe("true");
      // A zero amount is refused, so its hint asks for an amount above 0.
      expect(within(row(1)).getByText(en.forms.positiveAmount)).toBeTruthy();
      expect(
        within(row(1)).getByLabelText(d.eventDate).getAttribute("aria-invalid"),
      ).not.toBe("true");
    });

    it("a stored event a start-date edit made invalid shows on its row, and saves once removed", async () => {
      await openEdit({
        ...seed,
        prepayments: [
          {
            date: isoDate("2021-03-01"),
            amount: money(1000),
            effect: "shortenTerm",
          },
          {
            date: isoDate("2031-01-17"),
            amount: money(1000),
            effect: "shortenTerm",
          },
        ],
      });
      const start = screen.getByLabelText(new RegExp(`^${d.fieldStartDate}`));
      await userEvent.clear(start);
      await userEvent.type(start, "17.04.2021");
      await userEvent.click(saveButton());
      expect(save).toHaveBeenCalledTimes(1);
      expect(row(1).textContent).toContain(en.inputRules.EVENT_BEFORE_START);
      expect(row(1).getAttribute("aria-describedby")).toBeTruthy();
      expect(row(2).textContent).not.toContain(
        en.inputRules.EVENT_BEFORE_START,
      );
      // The whole row is marked: every control in it is invalid (ADR 0189).
      const controls = (r: HTMLElement) =>
        Array.from(r.querySelectorAll("input, select"));
      expect(controls(row(1)).length).toBeGreaterThan(0);
      for (const c of controls(row(1)))
        expect(c.getAttribute("aria-invalid")).toBe("true");
      for (const c of controls(row(2)))
        expect(c.getAttribute("aria-invalid")).toBeNull();
      await userEvent.click(
        within(row(1)).getByRole("button", {
          name: d.eventRemove(d.eventPrepaymentRow(1)),
        }),
      );
      // The valid row moved up: the old row's error must not follow its position.
      expect(row(1).textContent).not.toContain(
        en.inputRules.EVENT_BEFORE_START,
      );
      expect(row(1).getAttribute("aria-describedby")).toBeNull();
      await userEvent.click(saveButton());
      expect(save).toHaveBeenCalledTimes(2);
      expect(saved().prepayments).toHaveLength(1);
    });

    it("maps the store's errors past a blank row to the rows they belong to", async () => {
      await openEdit(seed);
      const addPrepayment = screen.getByRole("button", {
        name: d.eventAddPrepayment,
      });
      for (let i = 0; i < 3; i++) await userEvent.click(addPrepayment);
      // Rows: [blank, dated before the loan start, valid].
      await userEvent.type(
        within(row(2)).getByLabelText(d.eventDate),
        "01.03.2020",
      );
      await userEvent.type(
        within(row(2)).getByLabelText(d.eventAmount),
        "1000",
      );
      await userEvent.type(
        within(row(3)).getByLabelText(d.eventDate),
        "17.01.2031",
      );
      await userEvent.type(
        within(row(3)).getByLabelText(d.eventAmount),
        "1000",
      );
      const addRecast = screen.getByRole("button", { name: d.eventAddRecast });
      await userEvent.click(addRecast);
      await userEvent.click(addRecast);
      // Recast rows: [blank, a maturity past the longest term].
      const recast = () =>
        screen.getByRole("group", { name: d.eventRecastRow(2) });
      await userEvent.type(
        within(recast()).getByLabelText(d.eventDate),
        "17.01.2032",
      );
      await userEvent.type(
        within(recast()).getByLabelText(d.eventMaturity),
        "17.01.2121",
      );
      await userEvent.click(saveButton());
      expect(save).toHaveBeenCalledTimes(1);
      expect(row(1).textContent).not.toContain(
        en.inputRules.EVENT_BEFORE_START,
      );
      expect(row(2).textContent).toContain(en.inputRules.EVENT_BEFORE_START);
      expect(row(3).textContent).not.toContain(
        en.inputRules.EVENT_BEFORE_START,
      );
      expect(recast().textContent).toContain(
        en.inputRules.INVALID_RECAST_MATURITY("50", 50),
      );
      expect(
        screen.getByRole("group", { name: d.eventRecastRow(1) }).textContent,
      ).not.toContain(en.inputRules.INVALID_RECAST_MATURITY("50", 50));
    });

    // ADR 0281 item 6: one label row per list. Rows after the first are `follow` rows,
    // whose labels the wide list hides visually (forms.css); every control keeps its
    // label for assistive technology.
    it("labels only the first row visibly; every control keeps its label", async () => {
      await openEdit(seed);
      const add = screen.getByRole("button", { name: d.eventAddPrepayment });
      await userEvent.click(add);
      await userEvent.click(add);
      // The list is a form group: the scenario form's hairline heading.
      expect(prepayments().classList.contains("form-group")).toBe(true);
      expect(row(1).classList.contains("follow")).toBe(false);
      expect(row(2).classList.contains("follow")).toBe(true);
      for (const n of [1, 2])
        for (const label of [
          d.eventDate,
          d.eventAmount,
          d.eventEffect,
          d.eventFee,
        ])
          expect(within(row(n)).getByLabelText(label)).toBeTruthy();
      // The follow row's labels are still <label for> its controls, not removed.
      expect(row(2).querySelectorAll(".field > label")).toHaveLength(4);
    });

    it("keeps a recast row's own value label when its change differs from the first row's", async () => {
      await openEdit({
        ...seed,
        recasts: [
          { date: isoDate("2032-01-17"), instalment: money(9000) },
          { date: isoDate("2033-01-17"), instalment: money(8000) },
          { date: isoDate("2034-01-17"), maturity: isoDate("2045-01-17") },
        ],
      });
      const recast = (n: number) =>
        screen.getByRole("group", { name: d.eventRecastRow(n) });
      const own = (n: number) =>
        recast(n).querySelectorAll(".field.own-label").length;
      expect(recast(2).classList.contains("follow")).toBe(true);
      expect(own(2)).toBe(0);
      expect(own(3)).toBe(1);
      expect(within(recast(3)).getByLabelText(d.eventMaturity)).toBeTruthy();
    });

    it("switching the loan type keeps the events", async () => {
      await openEdit({
        ...seed,
        prepayments: [
          {
            date: isoDate("2031-01-17"),
            amount: money(1000),
            effect: "shortenTerm",
          },
        ],
      });
      const type = screen.getByRole("radiogroup", { name: d.loanType });
      await userEvent.click(
        within(type).getByRole("radio", { name: d.loanTypeDevelopment }),
      );
      await userEvent.click(
        within(type).getByRole("radio", { name: d.loanTypeStandard }),
      );
      expect(row(1)).toBeTruthy();
      await userEvent.click(saveButton());
      expect(saved().prepayments).toHaveLength(1);
    });
  });
});
