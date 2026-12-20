// #130 R1-07: loan-event properties that need neither the engine's nor the reference
// model's rules to state. The reference copies the engine's event state machine, so
// engine = reference checks arithmetic, not rules; these check the rules from the ADR
// text and run on the same random loans (`reference/loanGen.ts`).
//
// baseDate shift (ADR 0021 D-21, ADR 0116 §1, ADR 0129): moving baseDate inside one
// payment period (the same payments due) changes no payment. Two things may move, by
// design: a tranche dated after baseDate lands on the baseDate grid (D-44), and an event
// dated between the two baseDates settles one payment earlier under the later one (it is
// in the late window there). The amount such an event applies may differ only by what
// that one payment repaid (ADR 0129 §1).
//
// End of the loan (ADR 0109 §4, D-40): the loan is repaid by the maturity in force,
// which only the contract term, a recast or a `shortenTerm` sets; the balance never goes
// negative and ends at zero. The last payment is no balloon (R1-01 was a 2.16 M Kč one)
// unless the inputs ask for it: a recast to a maturity one or two payments away, a capped
// or too-low agreed instalment, or a tranche in the last two payments. A development
// loan's first amortizing payment has no amortizing one before it to compare with, so
// when a prepayment on it repays the loan, its principal is bounded by the balance over
// the payments left instead.
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { D, type Decimal } from "../../lib/money";
import { NPER } from "./support/excelFinance";
import { addDays, edate, isoDate } from "../dates";
import { paymentOnOrAfter, paymentsDueBy } from "../loanTerm";
import { MAX_LOAN_TERM_MONTHS } from "../loanConstants";
import { openingBalance, propertySchedule } from "../schedule";
import { paymentOffset } from "../loan/calendar";
import type { AmortizationRow, Assumptions, LoanEventOutcome } from "../types";
import type { RefLoan } from "./reference/mortgageReference";
import { TIGHT, toBlock } from "./reference/eventHarness";
import { isValid, loanWithEvents, share, shockOf } from "./reference/loanGen";
import { fcRuns } from "./support/fcRuns";
import { assumptions as A0 } from "./support/seed";
import { isoOf } from "./support/dates";

// Fixed seed ⇒ reproducible in CI; nightly runs 2000 with a date seed (`fcRuns`).
const SEED = 20261005;
const { runs: RUNS, timeout: TIMEOUT } = fcRuns(SEED, 200);

/** A rate shock, if the loan has one (`shockOf`). */
type Extra = Partial<Assumptions>;
const at = (base: string, extra: Extra = {}): Assumptions => ({
  ...A0,
  baseDate: isoDate(base),
  ...extra,
});
const days = (a: string, b: string) =>
  (Date.parse(b) - Date.parse(a)) / 86_400_000;
const sum = (rows: AmortizationRow[], f: (r: AmortizationRow) => Decimal) =>
  rows.reduce((s, r) => s.plus(f(r)), D(0));
const dev = (a: Decimal, b: Decimal) => a.minus(b).abs().toNumber();

function run(loan: RefLoan, base: string, extra: Extra = {}) {
  const block = toBlock(loan);
  const s = propertySchedule([block], at(base, extra));
  return { ...s, opening: openingBalance(block, at(base, extra)) };
}

/** Grid month of the last row that pays anything. */
const lastPaying = (rows: AmortizationRow[]) =>
  rows.filter((r) => r.interest.plus(r.principal).plus(r.prepaid).gt(0)).at(-1)
    ?.month ?? 0;

/** Grid month a tranche dated `date` joins with baseDate `base`: month 1 when it is
 *  dated on/before baseDate (D-41), else the first grid date on/after it (D-44). */
function landing(base: string, date: string): number {
  if (date <= base) return 1;
  let m = 1;
  while (isoOf(edate(isoDate(base), m)) < date) m++;
  return m;
}

type Prepay = NonNullable<RefLoan["prepayments"]>[number];

/** `late` cases whose end of loan was compared are `lateTerm`. */
type Shift = "equal" | "late" | "lateTerm" | "skipped";

/**
 * Checks one loan at baseDates b1 < b2 with the same payments due, and says which case
 * it was. `equal`: no event dated in (b1, b2] and every tranche lands in the same grid
 * month, so every row and outcome is equal. `late`: prepayments dated in (b1, b2] settle
 * after payment o+1 under b1 and after payment o under b2; they apply the same amount
 * up to what payment o+1 repaid, and the loan ends within a few payments. `skipped`: a
 * recast in (b1, b2], a tranche landing differently, or a tranche that grid month 1
 * counts under b1 but a late event under b2 does not see (ADR 0129, "What stays as it
 * is").
 */
function checkShift(
  loan: RefLoan,
  b1: string,
  b2: string,
  extra: Extra = {},
): Shift {
  const block = toBlock(loan);
  const o = paymentsDueBy(block, isoDate(b1));
  expect(paymentsDueBy(block, isoDate(b2))).toBe(o);
  const draws = loan.draws ?? [];
  if (draws.some((x) => landing(b1, x.date) !== landing(b2, x.date)))
    return "skipped";
  const inWindow = (d: string) => d > b1 && d <= b2;
  const moved = (loan.prepayments ?? []).filter((p) => inWindow(p.date));
  if ((loan.recasts ?? []).some((r) => inWindow(r.date))) return "skipped";
  const first = moved[0]?.date;
  const nextGrid = isoOf(edate(isoDate(b1), 1));
  if (first && draws.some((x) => x.date > first && x.date <= nextGrid))
    return "skipped";
  // Under b2 the window's events follow payment o, under b1 payment o+1. Their term
  // answer is comparable only when o and o+1 are alike: not when o is the last
  // interest-only payment (a `shortenTerm` there acts like `lowerInstalment`, ADR 0109
  // §5); not when o is the last fixed-rate one (payment o+1 re-amortizes at the reset,
  // D-21, before the prepayment under b1 and after it under b2, so the instalment kept
  // differs, ADR 0179 §1); not when o+1 is the last fixed-rate one (NPER runs at the
  // rate of the payment after the prepayment's, ADR 0179 §1: o+1's fixed rate under b2,
  // o+2's reset rate under b1; #443); not when a rate shock prices o+1 but not o
  // (history is unshocked, ADR 0079 §3, so o+1 re-amortizes on one side of the
  // prepayment only, as at the reset); not when a tranche re-amortizes o+1 (D-41); nor
  // when another event also follows o or o+1 (the window's prepayment then shares a
  // period with it: the last effect wins, §5).
  const dueO = isoOf(edate(block.startDate, o));
  const fix = loan.fixationMonths;
  const shock = extra.rateShock;
  const termComparable =
    !(loan.completion && dueO <= loan.completion) &&
    o !== fix &&
    o + 1 !== fix &&
    !(shock && o + 1 > fix && o + 1 <= fix + shock.durationYears * 12) &&
    !draws.some((x) => x.date > dueO && x.date <= nextGrid) &&
    ![...(loan.prepayments ?? []), ...(loan.recasts ?? [])].some((e) => {
      const p = paymentOnOrAfter(block, isoDate(e.date));
      return !inWindow(e.date) && (p === o || p === o + 1);
    });

  const one = run(loan, b1, extra);
  const two = run(loan, b2, extra);
  expect(two.eventOutcomes.length).toBe(one.eventOutcomes.length);
  // The debt taken on: opening + new draws, plus what the late events under b2 took
  // off the opening balance (under b1 they are in the rows).
  /** The outcome of a prepayment: the n-th one dated `p.date` that requested its
   *  amount (two may share a date). */
  const outcome = (s: ReturnType<typeof run>, p: Prepay) => {
    const n = moved
      .filter((q) => q.date === p.date && Number(q.amount) === Number(p.amount))
      .indexOf(p);
    const e = s.eventOutcomes.filter(
      (x) =>
        x.kind === "prepayment" &&
        isoOf(x.date) === p.date &&
        x.requested.equals(String(p.amount)),
    )[n];
    if (!e) throw new Error(`no outcome for ${p.date}`);
    return e;
  };
  const lateApplied = moved.reduce(
    (t, p) => t.plus(outcome(two, p).applied),
    D(0),
  );
  const debt = (s: ReturnType<typeof run>) =>
    s.opening.plus(sum(s.rows, (r) => r.drawn));
  expect(dev(debt(one), debt(two).plus(lateApplied))).toBeLessThanOrEqual(
    TIGHT,
  );

  if (moved.length === 0) {
    expect(two.rows.length).toBe(one.rows.length);
    for (let i = 0; i < one.rows.length; i++) {
      const [x, y] = [one.rows[i], two.rows[i]];
      for (const c of [
        "ratePa",
        "instalment",
        "interest",
        "principal",
        "prepaid",
        "prepaymentFee",
        "refinanced",
        "endBalance",
      ] as const)
        expect(dev(x[c], y[c]), `row ${i + 1} ${c}`).toBeLessThanOrEqual(TIGHT);
      if (i > 0) expect(dev(x.drawn, y.drawn)).toBeLessThanOrEqual(TIGHT);
    }
    const key = (e: LoanEventOutcome) => [
      e.kind,
      isoOf(e.date),
      e.month,
      e.issue,
      e.applied.toFixed(6),
      e.fee.toFixed(6),
    ];
    expect(two.eventOutcomes.map(key)).toEqual(one.eventOutcomes.map(key));
    return "equal";
  }

  // Under b1 the window's events follow payment o+1 (grid month 1); under b2 they are
  // in the late window and follow payment o (month 0). Payment o+1 repaid at most
  // `slack` more under b2 than under b1. The loan's last payment moves by a few
  // payments only: each term answer rounds `ceil(NPER)`, a prepayment can clear the
  // loan one payment earlier, and under b2 the prepaid amount X saves one more month of
  // interest, X·r, which grows to X·r·(1+r)^N by the end: that many instalments more.
  // Not compared when a prepayment is clamped under one baseDate only (it then clears
  // the loan there).
  const issues = (s: ReturnType<typeof run>) =>
    s.eventOutcomes.map((e) => e.issue).join();
  const termChecked = termComparable && issues(one) === issues(two);
  // No paying row: the late events repaid the loan; nothing left to compare.
  const paying = one.rows.filter((x) => x.instalment.gt(0));
  if (termChecked && paying.length > 0) {
    const r = Math.max(...paying.map((x) => x.ratePa.toNumber())) / 12;
    const n = lastPaying(one.rows);
    const minA = Math.min(...paying.map((x) => x.instalment.toNumber()));
    const interest = lateApplied.toNumber() * r * (1 + r) ** n;
    expect(
      Math.abs(lastPaying(one.rows) - lastPaying(two.rows)),
      "last payment month",
    ).toBeLessThanOrEqual(3 + Math.ceil(interest / minA));
  }
  const slack = one.rows[0].principal.plus(TIGHT);
  for (const p of moved) {
    const [x, y] = [outcome(one, p), outcome(two, p)];
    expect(x.month).toBe(1);
    expect(y.month).toBe(0);
    expect(
      x.applied.minus(y.applied).abs().lessThanOrEqualTo(slack),
      `${p.date}: applied ${x.applied} at ${b1}, ${y.applied} at ${b2}`,
    ).toBe(true);
  }
  return termChecked && paying.length > 0 ? "lateTerm" : "late";
}

/** The contract term in payments: explicit, or ceil(NPER) of the entered instalment. */
function contractTerm(loan: RefLoan): number {
  if (loan.termMonths != null) return loan.termMonths;
  const r = D(String(loan.ratePa)).div(12);
  return NPER(r, D(String(loan.instalment)).negated(), String(loan.principal))
    .ceil()
    .toNumber();
}

/** A payment's interest + principal (the instalment actually paid). */
const paid = (r: AmortizationRow) => r.interest.plus(r.principal);

/** Checks how one loan ends with baseDate `base` (see the header). */
function checkEnd(loan: RefLoan, base: string, extra: Extra = {}): void {
  const block = toBlock(loan);
  const s = run(loan, base, extra);
  const offset = paymentOffset(block, isoDate(base));
  for (const r of s.rows)
    expect(r.endBalance.isNegative(), `row ${r.month} balance`).toBe(false);
  const paying = s.rows.filter((r) => paid(r).plus(r.prepaid).gt(0));
  const last = paying.at(-1);
  if (!last) {
    // Repaid before baseDate (or by a late prepayment): nothing is owed.
    expect(s.opening.isZero()).toBe(true);
    return;
  }
  expect(last.endBalance.toNumber(), "balance after the last payment").toBe(0);
  for (const r of s.rows.slice(last.month))
    expect(r.endBalance.isZero() && r.drawn.isZero()).toBe(true);

  // No payment after the latest maturity anything may set. An instalment recast may
  // reach the cap (ADR 0109 §6), so with one this bounds little.
  const contract = contractTerm(loan);
  const recasts = loan.recasts ?? [];
  const bound = Math.max(
    contract,
    ...recasts.map((r) =>
      "maturity" in r
        ? paymentsDueBy(block, isoDate(r.maturity))
        : Math.max(MAX_LOAN_TERM_MONTHS, contract),
    ),
  );
  const lastPayment = offset + last.month;
  expect(lastPayment, "last payment number").toBeLessThanOrEqual(bound);
  const clamped = s.eventOutcomes.some((e) => e.issue !== null);
  const shortens = (loan.prepayments ?? []).some(
    (p) => p.effect === "shortenTerm",
  );
  // Nothing moved the maturity: the loan runs exactly to the contract term.
  if (recasts.length === 0 && !shortens && !clamped)
    expect(lastPayment, "contract term").toBe(contract);

  // No balloon unless the inputs ask for one.
  const prev = paying.at(-2);
  if (!prev || prev.month !== last.month - 1) return;
  // A development loan's first amortizing payment after interest-only ones (ADR 0031,
  // ADR 0273 §3.9) has no amortizing predecessor to compare with when a prepayment on it
  // repaid the rest. Its annuity is bounded instead: the principal of the first annuity
  // payment is at most the balance over the payments left to maturity. Only a recast can
  // move that maturity before the first amortizing payment (ADR 0273 §3.9).
  if (
    loan.completion !== undefined &&
    prev.principal.isZero() &&
    last.prepaid.gt(0)
  ) {
    if (recasts.length === 0)
      expect(
        last.principal
          .times(contract - lastPayment + 1)
          .lte(last.principal.plus(last.prepaid).plus(0.01)),
        "first amortizing principal",
      ).toBe(true);
    return;
  }
  const due = (p: number) => isoOf(edate(block.startDate, p));
  const asked =
    s.eventOutcomes.some(
      (e) =>
        e.issue === "RECAST_TERM_CAPPED" ||
        e.issue === "RECAST_INSTALMENT_BELOW_INTEREST",
    ) ||
    recasts.some((r) => {
      const q = paymentOnOrAfter(block, isoDate(r.date));
      // A maturity one or two payments away, or a recast that re-sets the payment
      // within the loan's last two (an agreed instalment that clears it, or a new
      // annuity the loan then ends on).
      return (
        lastPayment - q <= 2 ||
        ("maturity" in r && paymentsDueBy(block, isoDate(r.maturity)) - q <= 2)
      );
    }) ||
    (loan.draws ?? []).some((x) => x.date > due(lastPayment - 2));
  if (!asked)
    expect(
      paid(last).lessThanOrEqualTo(paid(prev).times(3)),
      `last payment ${paid(last).toFixed(2)} after ${paid(prev).toFixed(2)}`,
    ).toBe(true);
}

/** A loan and two baseDates in one payment period: b2 is the generated baseDate, b1
 *  an earlier day on or after the last payment due by b2. */
const shifted = fc
  .tuple(loanWithEvents, share)
  .filter(([g]) => isValid(g))
  .map(([g, x]) => {
    const { loan, base } = g;
    const block = toBlock(loan);
    const lastDue = isoOf(
      edate(block.startDate, paymentsDueBy(block, isoDate(base))),
    );
    const room = days(lastDue, base);
    const b1 = isoOf(addDays(isoDate(lastDue), Math.floor(x * room)));
    return { loan, b1, b2: base, extra: shockOf(g).extra };
  })
  .filter(({ loan, b1, b2 }) => loan.start <= b1 && b1 < b2);

describe("#130 R1-07: a baseDate shift inside a payment period", () => {
  it(
    "moves no payment, and a late event's amount only by one payment",
    () => {
      const seen: Record<Shift, number> = {
        equal: 0,
        late: 0,
        lateTerm: 0,
        skipped: 0,
      };
      fc.assert(
        fc.property(shifted, ({ loan, b1, b2, extra }) => {
          seen[checkShift(loan, b1, b2, extra)]++;
        }),
        RUNS,
      );
      // Not vacuous: both kinds of case occur. Measured over 4 seeds × 5000 runs: equal
      // ~80 %, late or lateTerm ~11.6 %, lateTerm ~6 %. Checked on the fixed seed
      // (deterministic) and on runs of 1000 or more, as below (#237). A small FC_RUNS
      // with another seed may draw no lateTerm case by chance (at 20 runs P(0) ≈ 0.94^20
      // ≈ 29 %; at 200 runs ≈ e^-12), so a replay of a failure with few runs does not
      // fail here.
      if (RUNS.seed === SEED || RUNS.numRuns >= 1000) {
        expect(seen.equal).toBeGreaterThan(RUNS.numRuns / 4);
        expect(seen.late + seen.lateTerm).toBeGreaterThan(0);
        expect(seen.lateTerm).toBeGreaterThan(0);
      }
    },
    TIMEOUT,
  );

  // The shapes the review found (#135): they must hold on fixed inputs too.
  it("R1-03: a late prepayment after a late tranche (#135 probe)", () => {
    const loan: RefLoan = {
      start: "2026-01-15",
      principal: 100000,
      ratePa: 0.05,
      instalment: 600,
      fixationMonths: 60,
      termMonths: 300,
      draws: [{ date: "2026-04-20", amount: 1000000 }],
      prepayments: [
        { date: "2026-04-25", amount: 300000, effect: "lowerInstalment" },
      ],
    };
    expect(checkShift(loan, "2026-04-22", "2026-04-28")).toBe("late");
    expect(checkShift(loan, "2026-04-28", "2026-05-14")).toBe("equal");
  });

  // #228 (ADR 0136): under 06-06 the late window pulls the prepayment back to the
  // payment the recast follows. It sizes the term on the agreed 1,600 Kč the next
  // payment pays, not on the 2,000 Kč before the recast (that ended in a 125,586 Kč
  // balloon). (The shift check does not compare the end here: the recast follows
  // payment o.)
  const loan228: RefLoan = {
    start: "2025-06-07",
    principal: 300000,
    ratePa: 0.045,
    instalment: 2000,
    fixationMonths: 120,
    prepayments: [{ date: "2026-06-06", amount: 3000, effect: "shortenTerm" }],
    recasts: [{ date: "2026-05-07", instalment: 1600 }],
  };
  /** The loan's last payment: its number and what it pays. */
  const lastPaid = (loan: RefLoan, base: string) => {
    const rows = run(loan, base).rows;
    const last = rows.find((r) => r.month === lastPaying(rows));
    const offset = paymentOffset(toBlock(loan), isoDate(base));
    return last ? `${offset + last.month}: ${paid(last).toFixed(2)}` : "none";
  };
  // The loan ends on the same payment under all three baseDates. Under 06-06 the
  // 3,000 Kč is repaid one payment earlier, so the last payment is a little lower.
  it("#228: a late shortenTerm prepayment after an instalment recast", () => {
    for (const [base, last] of [
      ["2026-05-07", "310: 1194.91"],
      ["2026-06-06", "310: 1160.59"],
      ["2026-06-07", "310: 1194.91"],
    ]) {
      checkEnd(loan228, base);
      expect(lastPaid(loan228, base), base).toBe(last);
    }
  });
  it("#228: the same on a development loan (222,632 Kč balloon before)", () => {
    const loan: RefLoan = {
      start: "2025-06-07",
      principal: 300000,
      ratePa: 0.005,
      instalment: 2565,
      termMonths: 120,
      fixationMonths: 120,
      draws: [{ date: "2026-04-07", amount: 15000 }],
      completion: "2026-04-07",
      prepayments: [
        { date: "2026-06-06", amount: 3000, effect: "shortenTerm" },
      ],
      recasts: [{ date: "2026-05-07", instalment: 921 }],
    };
    for (const base of ["2026-05-07", "2026-06-06"]) checkEnd(loan, base);
    expect(lastPaid(loan, "2026-05-07")).toBe("373: 1353.26");
    expect(lastPaid(loan, "2026-06-06")).toBe("373: 1353.25");
  });
  // #235 (ADR 0179): a maturity recast leaves only an owed re-amortization. The late
  // shortenTerm under 09-06 keeps the annuity payment 31 would pay without it, as the
  // forward path under 08-07 keeps the one payment 31 re-amortized to. Both repay the
  // loan with payment 131 (due 2034-01-07); under 08-07 ceil(NPER) rounds 100.000… up,
  // so payment 132 clears a 0.0039 Kč residue. Before ADR 0179 the late prepayment
  // sized the term on the instalment before the recast and 09-06 ended 12 payments
  // earlier (grid month 90). No balloon either way.
  it("#235: a late shortenTerm after a maturity recast ends on the same payment", () => {
    const loan: RefLoan = {
      start: "2023-02-07",
      principal: 300000,
      ratePa: 0.005,
      instalment: 2565,
      termMonths: 120,
      fixationMonths: 12,
      draws: [
        { date: "2023-03-01", amount: 43442 },
        { date: "2025-07-01", amount: 33985 },
      ],
      completion: "2025-07-01",
      prepayments: [
        { date: "2025-09-06", amount: 3000, effect: "shortenTerm" },
      ],
      recasts: [{ date: "2025-08-07", maturity: "2034-02-07" }],
    };
    for (const base of ["2025-08-07", "2025-09-06"]) checkEnd(loan, base);
    expect(lastPaying(run(loan, "2025-08-07").rows)).toBe(102);
    expect(lastPaying(run(loan, "2025-09-06").rows)).toBe(101);
    expect(lastPaid(loan, "2025-08-07")).toBe("132: 0.00");
    expect(lastPaid(loan, "2025-09-06")).toBe("131: 4378.14");
  });

  // #443 (ADR 0179 §1): a `shortenTerm` sizes its term at the rate of the payment after
  // the one it follows. When payment o+1 is the last fixed-rate one, that is o+1's fixed
  // rate under b2 (late window, after payment o) and o+2's reset rate under b1 (after
  // payment o+1), so the two terms differ by far more than the shift bound. Both follow
  // the ADR. Under the pre-0179 rule (payment p's rate) both read the fixed rate and
  // ended on the same grid month.
  /** Grid months a `shortenTerm` sets: `lead` rows before it, then ceil(NPER) at `ratePa`
   *  of the kept instalment on the balance after the prepayment. */
  const term = (
    ratePa: string | Decimal,
    instalment: Decimal,
    balance: Decimal,
    lead: number,
  ) =>
    lead +
    NPER(D(ratePa).div(12), instalment.negated(), balance).ceil().toNumber();
  /** The term check for a late `shortenTerm` when o+1 is the last fixed payment. */
  function checkRefixShift(
    loan: RefLoan,
    b1: string,
    b2: string,
    ends: [number, number],
    pre0179: number,
  ) {
    expect(checkShift(loan, b1, b2)).toBe("late");
    for (const base of [b1, b2]) checkEnd(loan, base);
    const fixed = String(loan.ratePa);
    const reset = A0.postFixationResetRatePa;
    // b1: the prepayment follows payment o+1 (grid month 1); NPER at o+2's reset rate.
    const one = run(loan, b1).rows;
    const kept1 = one[0].instalment;
    expect(one[0].ratePa.toString()).toBe(fixed);
    expect(one[1].ratePa.equals(reset)).toBe(true);
    expect(lastPaying(one)).toBe(ends[0]);
    expect(term(reset, kept1, one[0].endBalance, 1)).toBe(ends[0]);
    expect(term(fixed, kept1, one[0].endBalance, 1)).toBe(pre0179);
    // b2: the prepayment follows payment o (late window); NPER at o+1's fixed rate,
    // on the opening balance (the late prepayment already taken off).
    const two = run(loan, b2);
    expect(two.rows[0].ratePa.toString()).toBe(fixed);
    expect(lastPaying(two.rows)).toBe(ends[1]);
    expect(term(fixed, two.rows[0].instalment, two.opening, 0)).toBe(ends[1]);
    expect(pre0179).not.toBe(ends[0]);
  }
  it("#443: a late shortenTerm the day before the last fixed payment's period ends", () => {
    // Shrunk counterexample of the 2026-11-12 nightly (FC_SEED=20261112): an agreed
    // 1,692 Kč instalment from payment 1, 72-month fixation; o = 71.
    const loan443: RefLoan = {
      start: "2019-10-30",
      principal: "300000",
      ratePa: "0.005",
      instalment: "4231",
      fixationMonths: 72,
      prepayments: [
        { date: "2025-10-29", amount: "29483", effect: "shortenTerm" },
      ],
      recasts: [{ date: "2019-11-30", instalment: "1692" }],
    };
    // 1 + ceil(110.998) at 4.5 % under b1; ceil(93.426) at 0.5 % under b2; before
    // ADR 0179, b1 gave 1 + ceil(92.433) at 0.5 %.
    checkRefixShift(loan443, "2025-09-30", "2025-10-29", [112, 94], 94);
    expect(lastPaid(loan443, "2025-09-30")).toBe("183: 1691.97");
    expect(lastPaid(loan443, "2025-10-29")).toBe("165: 1956.58");
  });
  it("#443: the same on a plain loan (the 2026-11-03 nightly)", () => {
    // Shrunk counterexample of FC_SEED=20261103: no recast, 12-month fixation; o = 11.
    const loan: RefLoan = {
      start: "2026-06-07",
      principal: "300000",
      ratePa: "0.0187",
      instalment: "3992",
      fixationMonths: 12,
      prepayments: [
        { date: "2027-05-08", amount: "18129", effect: "shortenTerm" },
      ],
    };
    // 1 + ceil(67.999) at 4.5 % under b1; ceil(63.949) at 1.87 % under b2; before
    // ADR 0179, b1 gave 1 + ceil(62.957) at 1.87 %.
    checkRefixShift(loan, "2027-05-07", "2027-05-08", [69, 64], 64);
    expect(lastPaid(loan, "2027-05-07")).toBe("80: 3991.95");
    expect(lastPaid(loan, "2027-05-08")).toBe("75: 4269.77");
  });

  it("R1-04: a payment due just before completion (#135 probe)", () => {
    const loan: RefLoan = {
      start: "2026-01-08",
      principal: 3000000,
      ratePa: 0.05,
      instalment: 16000,
      fixationMonths: 60,
      termMonths: 360,
      completion: "2027-03-10",
    };
    for (const [b1, b2] of [
      ["2026-06-08", "2026-06-09"],
      ["2027-02-08", "2027-03-07"],
    ])
      expect(checkShift(loan, b1, b2)).toBe("equal");
  });
});

/** The R1-01 shape: a development loan with no completion date and an instalment
 *  recast after baseDate that a later tranche follows. */
const hasR101Shape = (loan: RefLoan, base: string) =>
  !loan.completion &&
  (loan.recasts ?? []).some(
    (r) =>
      "instalment" in r &&
      r.date > base &&
      (loan.draws ?? []).some((x) => x.date > r.date),
  );

/** The #228 shape (ADR 0136, #237): a `shortenTerm` prepayment in the late window
 *  (after payment o is due, on or before baseDate) and a recast on payment o. */
const has228Shape = (loan: RefLoan, base: string) => {
  const block = toBlock(loan);
  const o = paymentsDueBy(block, isoDate(base));
  const dueO = isoOf(edate(block.startDate, o));
  return (
    o >= 1 &&
    (loan.prepayments ?? []).some(
      (p) => p.effect === "shortenTerm" && p.date > dueO && p.date <= base,
    ) &&
    (loan.recasts ?? []).some(
      (r) => paymentOnOrAfter(block, isoDate(r.date)) === o,
    )
  );
};

describe("#130 R1-07: random loans end at the maturity in force", () => {
  it(
    "with a zero balance, no later payment and no balloon",
    () => {
      let r101 = 0;
      let s228 = 0;
      fc.assert(
        fc.property(loanWithEvents, (g) => {
          fc.pre(isValid(g));
          const { loan, base } = g;
          checkEnd(loan, base, shockOf(g).extra);
          if (hasR101Shape(loan, base)) r101++;
          if (has228Shape(loan, base)) s228++;
        }),
        RUNS,
      );
      // Not vacuous: the generator draws the R1-01 shape (~3 % of loans, #232) and the
      // #228 one (~1.8 %, #237). Checked on the fixed seed (deterministic) and on runs
      // of 1000 or more. A small FC_RUNS with another seed may draw neither by chance
      // (#228 at 200 runs: P(0) ≈ e^-3.6 ≈ 3 %; at 1000 runs ≈ e^-18), so a replay of
      // a failure with few runs does not fail here.
      if (RUNS.seed === SEED || RUNS.numRuns >= 1000) {
        expect(r101).toBeGreaterThan(0);
        expect(s228).toBeGreaterThan(0);
      }
    },
    TIMEOUT,
  );

  // The 2026-12-04 nightly (seed 20261204): a development loan, interest-only until its
  // completion, is repaid by a prepayment on its first amortizing payment. That payment
  // (103.92 Kč) is the new annuity, not a balloon over the 9.61 Kč interest before it.
  it("a prepayment repays a development loan on its first amortizing payment", () => {
    const loan: RefLoan = {
      start: "2026-06-07",
      principal: 300000,
      ratePa: 0.005,
      instalment: 5064,
      fixationMonths: 36,
      termMonths: 264,
      draws: [{ date: "2028-12-01", amount: 15000 }],
      completion: "2029-02-01",
      prepayments: [
        { date: "2026-07-07", amount: 123826, effect: "lowerInstalment" },
        { date: "2026-07-07", amount: 168103, effect: "lowerInstalment" },
        { date: "2029-02-07", amount: 22996, effect: "lowerInstalment" },
      ],
    };
    const rows = run(loan, "2026-06-07").rows;
    expect(rows[30]?.principal.isZero()).toBe(true);
    const p32 = rows[31];
    expect(p32 && paid(p32).toFixed(2)).toBe("103.92");
    expect(p32?.prepaid.toFixed(2)).toBe("22976.69");
    expect(lastPaying(rows)).toBe(32);
    checkEnd(loan, "2026-06-07");
  });

  // R1-01 (#109): a tranche on the payment after an instalment recast was never
  // re-amortized, and the last payment repaid ~2.16 M Kč (ADR 0120).
  it("R1-01: a tranche after an instalment recast (#109 probe)", () => {
    const loan: RefLoan = {
      start: "2026-03-01",
      principal: 2000000,
      ratePa: 0.049,
      instalment: 11000,
      fixationMonths: 360,
      termMonths: 360,
      draws: [{ date: "2027-01-15", amount: 1000000 }],
      recasts: [{ date: "2027-01-01", instalment: 15000 }],
    };
    checkEnd(loan, "2026-06-07");
  });
});
