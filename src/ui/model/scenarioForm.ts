// Pure draft-parsing for the scenario create/edit form. Kept out of ScenarioForm.tsx
// so it's unit-testable without mounting the component (mirrors ./mortgageForm.ts).
import {
  collectValues,
  formRules,
  percentDraft,
  type FieldSpec,
} from "./formParse";
import { CRASH_YEAR, SHOCK_YEARS } from "../../lib/rules";
import { fieldsIn, formWriteErrors, type FormWriteError } from "./writeError";
import type {
  EngineValidationError,
  Rate,
  Scenario,
  ScenarioOverrides,
  ShockBand,
} from "../../engine";
import type { Dictionary } from "../../i18n";
import type { WriteError } from "../../state/writeError";
import { DEFAULT_SHOCK_YEARS } from "./scenarios";

// The five permanent level overrides (Decimal-valued keys of ScenarioOverrides).
export type LevelKey =
  | "appreciationPa"
  | "rentIndexationPa"
  | "vacancyAllowance"
  | "postFixationResetRatePa"
  | "inflationPa";

export const OVERRIDE_KEYS: LevelKey[] = [
  "appreciationPa",
  "rentIndexationPa",
  "vacancyAllowance",
  "postFixationResetRatePa",
  "inflationPa",
];

export interface ScenarioDraftFields {
  name: string;
  appreciationPa: string;
  rentIndexationPa: string;
  vacancyAllowance: string;
  postFixationResetRatePa: string;
  inflationPa: string;
  inflationShockDelta: string;
  inflationShockYears: string;
  rateShockDelta: string;
  rateShockYears: string;
  valueShockPct: string;
  valueShockYear: string;
}

export function overrideLabel(
  t: Pick<Dictionary, "scenarios">,
  key: LevelKey,
): string {
  switch (key) {
    case "appreciationPa":
      return t.scenarios.fieldAppreciation;
    case "rentIndexationPa":
      return t.scenarios.fieldRentIndexation;
    case "vacancyAllowance":
      return t.scenarios.fieldVacancy;
    case "postFixationResetRatePa":
      return t.scenarios.fieldPostFixationReset;
    case "inflationPa":
      return t.scenarios.fieldInflation;
  }
}

/** The draft's parsed fields; all optional, a blank one inherits (or means no shock). */
function scenarioSpecs(t: Dictionary) {
  const s = t.scenarios;
  return [
    ...OVERRIDE_KEYS.map(
      (key) =>
        ({
          name: key,
          label: overrideLabel(t, key),
          kind: "pct",
          optional: true,
        }) as const,
    ),
    {
      name: "inflationShockDelta",
      label: s.fieldInflation,
      kind: "pct",
      optional: true,
    },
    {
      name: "inflationShockYears",
      label: s.fieldInflation,
      kind: "int",
      optional: true,
      range: SHOCK_YEARS,
    },
    {
      name: "rateShockDelta",
      label: s.fieldPostFixationReset,
      kind: "pct",
      optional: true,
    },
    {
      name: "rateShockYears",
      label: s.fieldPostFixationReset,
      kind: "int",
      optional: true,
      range: SHOCK_YEARS,
    },
    { name: "valueShockPct", label: s.groupCrash, kind: "pct", optional: true },
    {
      name: "valueShockYear",
      label: s.groupCrash,
      kind: "int",
      optional: true,
      range: CRASH_YEAR,
    },
  ] as const satisfies readonly FieldSpec[];
}

/** Each timed field and the field it times: its years count only once that one is set. */
const TIMED = [
  ["inflationShockYears", "inflationShockDelta"],
  ["rateShockYears", "rateShockDelta"],
  ["valueShockYear", "valueShockPct"],
] as const;

export interface ScenarioDraftResult {
  errors: Record<string, string>;
  name: string;
  overrides: ScenarioOverrides;
}

/** A count as draft text; blank when absent. */
const countDraft = (n: number | undefined) =>
  n === undefined ? "" : String(n);

/** The form's starting draft: the scenario's name and overrides as text, every field
 *  blank for a new scenario. */
export function scenarioDraft(scenario: Scenario | null): ScenarioDraftFields {
  const o = scenario?.overrides ?? {};
  return {
    name: scenario?.name ?? "",
    appreciationPa: percentDraft(o.appreciationPa),
    rentIndexationPa: percentDraft(o.rentIndexationPa),
    vacancyAllowance: percentDraft(o.vacancyAllowance),
    postFixationResetRatePa: percentDraft(o.postFixationResetRatePa),
    inflationPa: percentDraft(o.inflationPa),
    inflationShockDelta: percentDraft(o.inflationShock?.deltaPa),
    inflationShockYears: countDraft(o.inflationShock?.durationYears),
    rateShockDelta: percentDraft(o.rateShock?.deltaPa),
    rateShockYears: countDraft(o.rateShock?.durationYears),
    valueShockPct: percentDraft(o.valueShock?.pct),
    valueShockYear: countDraft(o.valueShock?.atYear),
  };
}

/** The draft's fields parsed and checked; a timed field's error is dropped while the
 *  field it times is blank or invalid. */
function draftValues(draft: ScenarioDraftFields, t: Dictionary) {
  const parsed = collectValues(scenarioSpecs(t), { ...draft }, formRules(t));
  const { values: v, errors: errs } = parsed;
  // A blank or invalid delta (or crash) ignores its years.
  for (const [years, of] of TIMED) {
    if (v[of] === null || errs[of] !== undefined) delete errs[years];
  }
  if (draft.name.trim() === "") errs.name = t.forms.required;
  return parsed;
}

type DraftValues = ReturnType<typeof draftValues>["values"];

/** Level overrides: blank = inherit Base. */
function levelOverrides(
  v: DraftValues,
  errs: Record<string, string>,
  overrides: ScenarioOverrides,
): void {
  for (const key of OVERRIDE_KEYS) {
    const level = v[key];
    if (!errs[key] && level !== null) overrides[key] = level;
  }
}

/** A temporary shock: a delta (%) held for N years (default DEFAULT_SHOCK_YEARS). */
function band(delta: Rate | null, years: number | null): ShockBand | undefined {
  return delta === null
    ? undefined
    : { deltaPa: delta, durationYears: years ?? DEFAULT_SHOCK_YEARS };
}

/** The inflation and rate shocks, each only when its delta and years both parsed. */
function timedShocks(
  v: DraftValues,
  errs: Record<string, string>,
  overrides: ScenarioOverrides,
): void {
  if (!errs.inflationShockDelta && !errs.inflationShockYears) {
    const inflationShock = band(v.inflationShockDelta, v.inflationShockYears);
    if (inflationShock) overrides.inflationShock = inflationShock;
  }
  if (!errs.rateShockDelta && !errs.rateShockYears) {
    const rateShock = band(v.rateShockDelta, v.rateShockYears);
    if (rateShock) overrides.rateShock = rateShock;
  }
}

/** A permanent value crash landing at year `atYear` (default 0 = today). */
function valueShock(
  v: DraftValues,
  errs: Record<string, string>,
  overrides: ScenarioOverrides,
): void {
  if (!errs.valueShockPct && !errs.valueShockYear && v.valueShockPct !== null) {
    overrides.valueShock = {
      pct: v.valueShockPct,
      atYear: v.valueShockYear ?? 0,
    };
  }
}

/** Parse+validate an in-progress scenario draft into ScenarioOverrides. `errors` is
 *  empty when the draft is valid — the caller should still check before submitting. */
export function parseScenarioDraft(
  draft: ScenarioDraftFields,
  t: Dictionary,
): ScenarioDraftResult {
  const { values: v, errors: errs } = draftValues(draft, t);
  const overrides: ScenarioOverrides = {};
  levelOverrides(v, errs, overrides);
  timedShocks(v, errs, overrides);
  valueShock(v, errs, overrides);
  return { errors: errs, name: draft.name.trim(), overrides };
}

/** The form field of a rule on a shock: the crash's percentage, or the delta of a shock
 *  that takes its level out of range (ADR 0128 §3). Other shock rules (the years) stay on
 *  the shock, shown above the buttons: the parser already bounds them. */
function shockField(x: EngineValidationError): string | undefined {
  if (x.field === "valueShock") return "valueShockPct";
  if (x.code === "SHOCKED_RATE_OUT_OF_RANGE") return "rateShockDelta";
  if (x.code === "SHOCKED_INFLATION_OUT_OF_RANGE") return "inflationShockDelta";
  return x.field;
}

/** The fields a scenario's save error shows on. */
const SCENARIO_ERROR_FIELD = fieldsIn([
  ...OVERRIDE_KEYS,
  "valueShockPct",
  "rateShockDelta",
  "inflationShockDelta",
  // A year the store refuses as out of range (ADR 0257 §1).
  "inflationShockYears",
  "rateShockYears",
  "valueShockYear",
]);

/** A refused save, split for the form (ADR 0123, ADR 0128): the store checks a scenario
 *  with the engine's assumption rules, which name the override. A rule on a level, the
 *  value crash or a shocked level shows on that field in the engine's words, and an
 *  out-of-range year on its years field in the form's range message (ADR 0257 §1);
 *  anything else shows above the buttons. */
export function scenarioWriteErrors(
  t: Dictionary,
  e: WriteError,
): { fieldErrors: Record<string, string>; formError: string | null } {
  const onForm: FormWriteError =
    e.kind === "input"
      ? { ...e, errors: e.errors.map((x) => ({ ...x, field: shockField(x) })) }
      : e;
  return formWriteErrors(t, onForm, SCENARIO_ERROR_FIELD);
}
