// CSV import preview and report shaping (ADR 0096): the plan's items grouped per file,
// record labels, and each changed column as display text. Replaces the per-table
// "N added or updated" rows.
import type { Dictionary } from "../../i18n";
import type {
  CsvFile,
  CsvImportProblemCode,
  FieldChange,
  ImportItem,
} from "../../state/csv";
import { isoDate } from "../../engine";
import { fmtCzk, fmtDate, fmtPct, EMPTY } from "../../lib/format";
import { inputRuleText } from "./inputRule";

export interface FileGroup {
  file: CsvFile;
  /** The file panel's translated title. */
  title: string;
  added: ImportItem[];
  updated: ImportItem[];
  unchanged: number;
}

const FILES: CsvFile[] = ["properties", "valuations", "rents", "mortgages"];

function fileTitle(t: Pick<Dictionary, "importPage">, file: CsvFile): string {
  const p = t.importPage;
  switch (file) {
    case "properties":
      return p.propertiesTitle;
    case "valuations":
      return p.valuationsTitle;
    case "rents":
      return p.rentsTitle;
    case "mortgages":
      return p.mortgagesTitle;
  }
}

/** One group per file that has items, in the Import page's panel order. */
export function groupByFile(t: Dictionary, items: ImportItem[]): FileGroup[] {
  return FILES.flatMap((file) => {
    const mine = items.filter((i) => i.file === file);
    if (mine.length === 0) return [];
    return [
      {
        file,
        title: fileTitle(t, file),
        added: mine.filter((i) => i.kind === "add"),
        updated: mine.filter((i) => i.kind === "update"),
        unchanged: mine.filter((i) => i.kind === "unchanged").length,
      },
    ];
  });
}

/** Records the import adds and updates; unchanged ones are not counted. `replacing`
 *  counts the added loan blocks that stop saved loan events (ADR 0160). */
export function importCounts(items: ImportItem[]): {
  added: number;
  updated: number;
  replacing: number;
} {
  return {
    added: items.filter((i) => i.kind === "add").length,
    updated: items.filter((i) => i.kind === "update").length,
    replacing: items.filter((i) => (i.replaces?.length ?? 0) > 0).length,
  };
}

const showDate = (iso: string) => fmtDate(isoDate(iso));

/** An added loan block's notes (ADR 0160): the previous block's events it stops, in
 *  the property page's wording, or that it has no effect. */
export function itemNotes(
  t: Pick<Dictionary, "importPage" | "propertyDetail">,
  item: ImportItem,
): string[] {
  const p = t.importPage;
  const issue = t.propertyDetail.eventIssue;
  const notes = (item.replaces ?? []).map((e) =>
    p.replacedEvent(
      e.kind === "prepayment"
        ? issue.PREPAYMENT_REPLACED(showDate(e.date))
        : issue.RECAST_REPLACED(showDate(e.date)),
    ),
  );
  return item.noEffect ? [...notes, p.noEffectNote] : notes;
}

/** A stored loan event a CSV change breaks, as the refused-rows table says it. */
export function storedEventText(
  t: Dictionary,
  problem: Extract<CsvImportProblemCode, { code: "storedEvent" }>,
): string {
  const p = t.importPage;
  return p.errStoredEvent(
    p.storedEventKind[problem.list],
    showDate(problem.date),
    inputRuleText(t, problem.rule),
  );
}

/** `Byt Javorova`, or `Byt Javorova · 01.06.2026` for a child row. */
export function itemLabel(item: ImportItem): string {
  return item.date === null
    ? item.propertyName
    : `${item.propertyName} · ${showDate(item.date)}`;
}

const MONEY = new Set([
  "purchase_price",
  "market_value",
  "monthly_rent",
  "initial_principal",
  "monthly_instalment",
  "own_cash",
  "transaction_costs",
  "initial_works",
]);
const RATES = new Set([
  "interest_rate_pa",
  "appreciation_override_pa",
  "rent_index_override_pa",
]);
const DATES = new Set([
  "purchase_date",
  "valid_to",
  "end_date",
  "contract_maturity_date",
]);

/** A stored cell as the app shows it; empty ⇒ "—"; a flag as yes / no (ADR 0250). */
function showValue(
  t: Pick<Dictionary, "common">,
  field: string,
  v: string | null,
): string {
  if (v === null) return EMPTY;
  if (MONEY.has(field)) return fmtCzk(v);
  if (RATES.has(field)) return fmtPct(v, 2);
  if (DATES.has(field)) return showDate(v);
  if (field === "garage") return v === "1" ? t.common.yes : t.common.no;
  return v;
}

/** A stored cell at full precision: money to the haléř, rates to four decimals. */
function showExact(field: string, v: string | null): string {
  if (v === null) return EMPTY;
  if (MONEY.has(field)) return fmtCzk(v, { decimals: 2 });
  if (RATES.has(field)) return fmtPct(v, 4);
  return v;
}

/** A changed cell's Current and New text, each formatted for its column. When both sides
 *  would read the same, both at full precision, and as stored when even that reads the
 *  same (ADR 0185 §4). */
export function changeValues(
  t: Dictionary,
  change: FieldChange,
): { before: string; after: string } {
  const { field, before, after } = change;
  const shown = (f: string, v: string | null) => showValue(t, f, v);
  const show =
    [shown, showExact, (_: string, v: string | null) => v ?? EMPTY].find(
      (f) => f(field, before) !== f(field, after),
    ) ?? shown;
  return { before: show(field, before), after: show(field, after) };
}

type LabelDict = Pick<Dictionary, "propertyForm" | "propertyDetail">;

/** Each CSV column's label in the record forms (ADR 0290 §1). */
const LABELS = new Map<string, (t: LabelDict) => string>(
  Object.entries({
    name: (t) => t.propertyForm.name,
    address: (t) => t.propertyForm.address,
    type: (t) => t.propertyForm.type,
    size_m2: (t) => t.propertyForm.size,
    garage: (t) => t.propertyForm.garage,
    purchase_date: (t) => t.propertyForm.purchaseDate,
    purchase_price: (t) => t.propertyForm.purchasePrice,
    appreciation_override_pa: (t) => t.propertyForm.appreciationOverride,
    rent_index_override_pa: (t) => t.propertyForm.rentIndexOverride,
    own_cash: (t) => t.propertyForm.ownCash,
    transaction_costs: (t) => t.propertyForm.transactionCosts,
    initial_works: (t) => t.propertyForm.initialWorks,
    valid_from: (t) => t.propertyDetail.fieldValidFrom,
    valid_to: (t) => t.propertyDetail.fieldValidTo,
    market_value: (t) => t.propertyDetail.fieldMarketValue,
    start_date: (t) => t.propertyDetail.fieldStartDate,
    end_date: (t) => t.propertyDetail.fieldEndDate,
    monthly_rent: (t) => t.propertyDetail.fieldMonthlyRent,
    initial_principal: (t) => t.propertyDetail.fieldInitialPrincipal,
    fixation_years: (t) => t.propertyDetail.fieldFixationYears,
    interest_rate_pa: (t) => t.propertyDetail.fieldInterestRate,
    monthly_instalment: (t) => t.propertyDetail.fieldMonthlyInstalment,
    loan_term_years: (t) => t.propertyDetail.fieldLoanTermYears,
    contract_maturity_date: (t: LabelDict) =>
      t.propertyDetail.fieldContractMaturity,
  } satisfies Record<string, (t: LabelDict) => string>),
);

/** A CSV column named as its record form names it; the column itself when no form does. */
export function fieldLabel(t: LabelDict, field: string): string {
  return LABELS.get(field)?.(t) ?? field;
}
